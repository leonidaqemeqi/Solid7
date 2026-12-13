"""Administrator back office: overview, users, invitations, roles, audit log and a data explorer.

The explorer reaches every business table through the TABLES allow-list below: secrets (password hashes,
session and invitation tokens, volunteer access codes) are never sent, the audit trail stays read-only, and
each table says whether rows can be created, edited or deleted. Every write runs in one BEGIN IMMEDIATE
transaction and is recorded in `admin_changes` (before and after values) and in `audit_logs`.
"""
import json
import secrets
import sqlite3
import time
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field

from app.security.auth import digest
from app.security.rbac import require_permission
from app.accounts.photos import cover_sql, photo_sql

ROLES = {"administrator": "Administrateur", "coordinator": "Coordinateur", "donor": "Donateur", "volunteer": "Bénévole"}
# Permissions the administrator role keeps, so nobody can lock the back office.
LOCKED = {"administrator": {"users.read", "users.update", "users.status", "users.assign_role", "roles.read",
                            "roles.permissions.update", "permissions.read", "audit.read", "admin.data.read", "admin.data.write"}}
INVITE_DAYS = 7

# table: (label, group, create, update, delete, hidden columns)
TABLES = {
    "accounts": ("Comptes", "Comptes et accès", False, False, False, {"salt", "password_hash"}),
    "profiles": ("Profils", "Comptes et accès", False, True, False, set()),
    "donor_details": ("Détails des donateurs", "Comptes et accès", False, True, False, set()),
    "user_roles": ("Rôle de chaque compte", "Comptes et accès", False, False, False, set()),
    "roles": ("Rôles", "Comptes et accès", False, False, False, set()),
    "permissions": ("Permissions", "Comptes et accès", False, False, False, set()),
    "role_permissions": ("Permissions par rôle", "Comptes et accès", False, False, False, set()),
    "sessions": ("Sessions ouvertes", "Comptes et accès", False, False, True, {"token"}),
    "coordinator_invites": ("Invitations coordinateur", "Comptes et accès", False, False, True, {"token"}),
    "coordinator_points": ("Points suivis par les coordinateurs", "Comptes et accès", True, False, True, set()),
    "donatori": ("Donateurs", "Dons", False, True, True, set()),
    "donazioni": ("Dons", "Dons", True, True, True, set()),
    "donazioni_accettate": ("Dons acceptés", "Dons", False, True, True, set()),
    "donazioni_rifiutate": ("Dons refusés", "Dons", False, True, True, set()),
    "donation_batches": ("Envois groupés", "Dons", False, False, False, set()),
    "donation_batch_items": ("Lignes des envois groupés", "Dons", False, False, False, set()),
    "punti_ritiro": ("Points de retrait", "Stocks et distributions", True, True, True, set()),
    "giacenze": ("Stocks", "Stocks et distributions", True, True, True, set()),
    "rettifiche_giacenze": ("Corrections de stock", "Stocks et distributions", False, False, False, set()),
    "beneficiari": ("Foyers bénéficiaires", "Stocks et distributions", True, True, True, set()),
    "distribuzioni": ("Distributions", "Stocks et distributions", True, True, True, set()),
    "volontari": ("Bénévoles", "Bénévolat", False, True, False, {"codice_accesso"}),
    "turni": ("Créneaux", "Bénévolat", True, True, True, set()),
    "volunteer_days": ("Disponibilités", "Bénévolat", True, False, True, set()),
    "volunteer_attendance": ("Présences validées", "Bénévolat", False, True, True, set()),
    "volunteer_events": ("Historique des réservations", "Bénévolat", False, False, False, set()),
    "mission_favorites": ("Missions favorites", "Bénévolat", False, False, True, set()),
    "notifications": ("Notifications", "Messages", False, False, True, set()),
    "email_donatori": ("E-mails des donateurs", "Messages", False, True, True, set()),
    "messaggi_volontari": ("Messages des bénévoles", "Messages", False, True, True, set()),
    "note_operatori": ("Notes des opérateurs", "Messages", False, True, True, set()),
    "audit_logs": ("Journal d’audit", "Traçabilité", False, False, False, set()),
    "admin_changes": ("Modifications du back-office", "Traçabilité", False, False, False, set()),
}


def install(db):
    """Migration 14: change history of the back office and the data permissions."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=14").fetchone():
        return
    db.execute("""CREATE TABLE admin_changes(
        id INTEGER PRIMARY KEY, occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actor_id INTEGER REFERENCES accounts(id), table_name TEXT NOT NULL, row_id INTEGER,
        operation TEXT NOT NULL CHECK (operation IN ('create','update','delete')),
        before_json TEXT, after_json TEXT)""")
    for event in ("UPDATE", "DELETE"):
        db.execute(f"""CREATE TRIGGER immutable_admin_changes_{event} BEFORE {event} ON admin_changes
                       BEGIN SELECT RAISE(ABORT,'Immutable change record'); END""")
    for code in ("admin.data.read", "admin.data.write"):
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='administrator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(14)")


# ---------- helpers ----------

def _columns(db, table):
    hidden = TABLES[table][5]
    fks = {r["from"]: dict(table=r["table"], column=r["to"]) for r in db.execute(f'PRAGMA foreign_key_list("{table}")')}
    cols = []
    for c in db.execute(f'PRAGMA table_info("{table}")'):
        if c["name"] in hidden:
            continue
        kind = (c["type"] or "TEXT").upper()
        kind = "integer" if "INT" in kind else "real" if any(k in kind for k in ("REAL", "FLOA", "DOUB", "NUM")) else "text"
        cols.append(dict(name=c["name"], type=kind, required=bool(c["notnull"]) and c["dflt_value"] is None and not c["pk"],
                         nullable=not c["notnull"], pk=bool(c["pk"]), default=c["dflt_value"], fk=fks.get(c["name"])))
    pks = [c for c in cols if c["pk"]]
    auto = len(pks) == 1 and pks[0]["type"] == "integer"  # INTEGER PRIMARY KEY: SQLite assigns it
    for c in cols:
        c["auto"] = c["pk"] and auto
    return cols


def _table(name):
    if name not in TABLES:
        raise HTTPException(404, "Table inconnue.")
    return TABLES[name]


def _coerce(column, value):
    if value is None or (isinstance(value, str) and value.strip() == "" and column["type"] != "text"):
        if not column["nullable"]:
            raise HTTPException(422, f"« {column['name']} » est obligatoire.")
        return None
    try:
        if column["type"] == "integer":
            if isinstance(value, bool):
                return int(value)
            number = float(str(value).replace(",", "."))
            if number != int(number):
                raise ValueError
            return int(number)
        if column["type"] == "real":
            return float(str(value).replace(",", "."))
    except ValueError:
        raise HTTPException(422, f"« {column['name']} » doit être un nombre.")
    return str(value)


def _visible(row, cols):
    return {c["name"]: row[c["name"]] for c in cols} | {"_rowid": row["_rowid"]}


def _fail(error):
    text = str(error)
    if "FOREIGN KEY" in text:
        raise HTTPException(409, "Impossible : d’autres données font référence à cette ligne, ou la référence n’existe pas.")
    if "UNIQUE" in text:
        raise HTTPException(409, "Une ligne avec cette valeur existe déjà.")
    if "CHECK" in text:
        raise HTTPException(422, "Valeur refusée par les règles de la base.")
    if "NOT NULL" in text:
        raise HTTPException(422, "Un champ obligatoire est vide.")
    if "final active administrator" in text:
        raise HTTPException(409, "Il doit rester au moins un administrateur actif.")
    raise HTTPException(409, f"Modification refusée par la base : {text}")


def _record(db, actor, table, row_id, operation, before, after):
    db.execute("""INSERT INTO admin_changes(actor_id,table_name,row_id,operation,before_json,after_json)
                  VALUES (?,?,?,?,?,?)""", (actor, table, row_id, operation,
                                            json.dumps(before, ensure_ascii=False, default=str) if before else None,
                                            json.dumps(after, ensure_ascii=False, default=str) if after else None))
    db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)", (actor, f"admin.{operation}.{table}", row_id or 0))


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid")
    values: dict[str, str | int | float | bool | None] = Field(max_length=40)


class UserChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["administrator", "coordinator", "donor", "volunteer"] | None = None
    active: bool | None = None
    display_name: str | None = Field(default=None, min_length=1, max_length=80)


class PointsChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    points: list[int] = Field(max_length=50)


class Grant(BaseModel):
    model_config = ConfigDict(extra="forbid")
    granted: bool


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/admin")

    # ---------- overview ----------
    @router.get("/overview")
    def overview(account=Depends(current)):
        require_permission(account, "users.read")
        with closing(connect()) as db:
            one = lambda sql, *a: db.execute(sql, a).fetchone()[0]
            roles = {r["role"]: dict(total=r["n"], suspended=r["off"]) for r in db.execute(
                "SELECT role, COUNT(*) n, SUM(active=0) off FROM accounts GROUP BY role")}
            states = {r[0]: r[1] for r in db.execute("""SELECT CASE WHEN r.id_donazione IS NOT NULL THEN 'RIFIUTATA'
                         WHEN a.id_donazione IS NOT NULL AND d.stato='IN_ATTESA' THEN 'ACCETTATA' ELSE d.stato END, COUNT(*)
                     FROM donazioni d LEFT JOIN donazioni_accettate a USING(id_donazione)
                     LEFT JOIN donazioni_rifiutate r USING(id_donazione) GROUP BY 1""")}
            recent = db.execute("""SELECT l.id, l.occurred_at, l.action, l.target_id, COALESCE(p.display_name, a.name) AS actor
                FROM audit_logs l LEFT JOIN accounts a ON a.id=l.actor_id LEFT JOIN profiles p ON p.account_id=l.actor_id
                ORDER BY l.id DESC LIMIT 8""").fetchall()
            return dict(
                users=dict(total=sum(r["total"] for r in roles.values()), suspended=sum(r["suspended"] or 0 for r in roles.values()),
                           by_role={k: dict(label=v, total=roles.get(k, {}).get("total", 0),
                                            suspended=roles.get(k, {}).get("suspended") or 0) for k, v in ROLES.items()},
                           new_30d=one("SELECT COUNT(*) FROM profiles WHERE joined_at >= datetime('now','-30 days')"),
                           sessions=one("SELECT COUNT(*) FROM sessions WHERE expires > ?", int(time.time()))),
                donations=dict(total=sum(states.values()), by_state=states,
                               kg=round(one("SELECT COALESCE(SUM(quantita_kg),0) FROM donazioni"), 1)),
                stock=dict(points=one("SELECT COUNT(*) FROM punti_ritiro"),
                           kg=round(one("SELECT COALESCE(SUM(quantita_disponibile_kg),0) FROM giacenze"), 1),
                           alerts=one("SELECT COUNT(*) FROM giacenze WHERE stato_scorte != 'OTTIMALE'")),
                distributions=dict(total=one("SELECT COUNT(*) FROM distribuzioni"),
                                   kg_30d=round(one("""SELECT COALESCE(SUM(kg_distribuiti),0) FROM distribuzioni
                                                       WHERE data_distribuzione >= date('now','-30 days')"""), 1),
                                   households=one("SELECT COUNT(*) FROM beneficiari")),
                shifts=dict(upcoming=one("SELECT COUNT(*) FROM turni WHERE data_turno >= date('now')"),
                            open=one("SELECT COUNT(*) FROM turni WHERE data_turno >= date('now') AND id_volontario IS NULL")),
                invitations=one("SELECT COUNT(*) FROM coordinator_invites WHERE expires > ?", int(time.time())),
                recent=[dict(r) for r in recent])

    # ---------- users ----------
    def user_row(db, identifier):
        row = db.execute("""SELECT a.id, a.email, a.role, a.active, p.display_name, p.first_name, p.last_name, p.phone, p.city,""" + photo_sql('a.id', 'p.avatar') + """ AS photo, """ + cover_sql('a.id') + """ AS cover, p.description,
                                   p.joined_at, d.kind, d.company_name
                            FROM accounts a JOIN profiles p ON p.account_id=a.id
                            LEFT JOIN donor_details d ON d.account_id=a.id WHERE a.id=?""", (identifier,)).fetchone()
        if row is None:
            raise HTTPException(404, "Utilisateur introuvable.")
        return row

    @router.get("/users")
    def users(account=Depends(current), q: str = Query("", max_length=80), role: str = "", statut: Literal["", "actif", "suspendu"] = "",
              page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100)):
        require_permission(account, "users.read")
        where, params = ["1=1"], []
        if q.strip():
            where.append("(a.email LIKE ? OR p.display_name LIKE ? OR CAST(a.id AS TEXT) = ?)")
            params += [f"%{q.strip()}%", f"%{q.strip()}%", q.strip()]
        if role:
            where.append("a.role = ?")
            params.append(role)
        if statut:
            where.append("a.active = ?")
            params.append(1 if statut == "actif" else 0)
        sql = " FROM accounts a JOIN profiles p ON p.account_id=a.id WHERE " + " AND ".join(where)
        with closing(connect()) as db:
            total = db.execute("SELECT COUNT(*)" + sql, params).fetchone()[0]
            rows = db.execute("""SELECT a.id, a.email, a.role, a.active, p.display_name, p.joined_at,""" + photo_sql('a.id', 'p.avatar') + """ AS photo,
                       (SELECT COUNT(*) FROM sessions s WHERE s.account=a.id AND s.expires > ?) AS sessions""" + sql +
                              " ORDER BY a.id DESC LIMIT ? OFFSET ?", [int(time.time()), *params, size, (page - 1) * size]).fetchall()
        return dict(total=total, items=[dict(r) for r in rows])

    @router.get("/users/{identifier}")
    def user(identifier: int, account=Depends(current)):
        require_permission(account, "users.read")
        with closing(connect()) as db:
            row = dict(user_row(db, identifier))
            row["sessions"] = db.execute("SELECT COUNT(*) FROM sessions WHERE account=? AND expires > ?", (identifier, int(time.time()))).fetchone()[0]
            row["points"] = [r[0] for r in db.execute("SELECT point_id FROM coordinator_points WHERE account_id=?", (identifier,))]
            row["activity"] = dict(
                donations=db.execute("SELECT COUNT(*) FROM donazioni WHERE id_donatore=?", (identifier,)).fetchone()[0],
                shifts=db.execute("SELECT COUNT(*) FROM turni WHERE id_volontario=?", (identifier,)).fetchone()[0],
                actions=db.execute("SELECT COUNT(*) FROM audit_logs WHERE actor_id=?", (identifier,)).fetchone()[0])
            row["recent"] = [dict(r) for r in db.execute(
                "SELECT id, occurred_at, action, target_id FROM audit_logs WHERE actor_id=? ORDER BY id DESC LIMIT 8", (identifier,))]
        return row

    @router.patch("/users/{identifier}")
    def change_user(identifier: int, body: UserChange, account=Depends(current)):
        require_permission(account, "users.update")
        if body.role is not None:
            require_permission(account, "users.assign_role")
        if body.active is not None:
            require_permission(account, "users.status")
        if identifier == account["id"] and (body.role not in (None, account["role"]) or body.active is False):
            raise HTTPException(409, "Vous ne pouvez pas retirer vos propres droits ni suspendre votre compte.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            before = dict(user_row(db, identifier))
            try:
                if body.role is not None and body.role != before["role"]:
                    db.execute("UPDATE user_roles SET role_id=(SELECT id FROM roles WHERE code=?) WHERE user_id=?", (body.role, identifier))
                    if body.role == "donor":
                        db.execute("INSERT OR IGNORE INTO donatori(id_donatore,nome_donatore) VALUES (?,?)", (identifier, before["display_name"]))
                    if body.role == "volunteer":
                        db.execute("INSERT OR IGNORE INTO volontari(id_volontario) VALUES (?)", (identifier,))
                    db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'user.role',?)", (account["id"], identifier))
                if body.active is not None and int(body.active) != before["active"]:
                    db.execute("UPDATE accounts SET active=? WHERE id=?", (int(body.active), identifier))
                    db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                               (account["id"], "user.activate" if body.active else "user.suspend", identifier))
                if body.display_name is not None and body.display_name.strip() != before["display_name"]:
                    db.execute("UPDATE profiles SET display_name=?, updated_at=CURRENT_TIMESTAMP, updated_by=? WHERE account_id=?",
                               (body.display_name.strip(), account["id"], identifier))
                    db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'user.rename',?)", (account["id"], identifier))
            except sqlite3.DatabaseError as error:
                _fail(error)
            after = dict(user_row(db, identifier))
            if after != before:
                _record(db, account["id"], "accounts", identifier, "update",
                        {k: before[k] for k in ("role", "active", "display_name")}, {k: after[k] for k in ("role", "active", "display_name")})
        return after

    @router.post("/users/{identifier}/sessions/revoke")
    def revoke(identifier: int, account=Depends(current)):
        require_permission(account, "users.status")
        if identifier == account["id"]:
            raise HTTPException(409, "Utilisez « Fermer les autres sessions » dans votre profil.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            user_row(db, identifier)
            closed = db.execute("DELETE FROM sessions WHERE account=?", (identifier,)).rowcount
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'user.sessions_revoked',?)", (account["id"], identifier))
        return dict(closed=closed)

    @router.put("/users/{identifier}/points")
    def set_points(identifier: int, body: PointsChange, account=Depends(current)):
        require_permission(account, "users.update")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if user_row(db, identifier)["role"] != "coordinator":
                raise HTTPException(409, "Seuls les coordinateurs suivent des points de retrait.")
            wanted = set(body.points)
            known = {r[0] for r in db.execute("SELECT id_punto FROM punti_ritiro")}
            if wanted - known:
                raise HTTPException(422, "Point de retrait inconnu.")
            before = sorted(r[0] for r in db.execute("SELECT point_id FROM coordinator_points WHERE account_id=?", (identifier,)))
            db.execute("DELETE FROM coordinator_points WHERE account_id=?", (identifier,))
            db.executemany("INSERT INTO coordinator_points(account_id,point_id) VALUES (?,?)", [(identifier, p) for p in sorted(wanted)])
            _record(db, account["id"], "coordinator_points", identifier, "update", {"points": before}, {"points": sorted(wanted)})
        return dict(points=sorted(wanted))

    # ---------- invitations ----------
    @router.get("/invitations")
    def invitations(account=Depends(current)):
        require_permission(account, "invitations.manage")
        with closing(connect()) as db:
            now = int(time.time())
            return [dict(id=r["id"], expires=r["expires"], expired=r["expires"] <= now)
                    for r in db.execute("SELECT id, expires FROM coordinator_invites ORDER BY id DESC")]

    @router.post("/invitations", status_code=201)
    def invite(response: Response, account=Depends(current)):
        """The token is shown once: only its digest is stored."""
        require_permission(account, "invitations.manage")
        token = secrets.token_urlsafe(32)
        expires = int(time.time()) + INVITE_DAYS * 86400
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            key = db.execute("INSERT INTO coordinator_invites(token,expires) VALUES (?,?)", (digest(token), expires)).lastrowid
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'invitation.issue',?)", (account["id"], key))
        response.headers["Cache-Control"] = "no-store"
        return dict(id=key, token=token, expires=expires)

    @router.delete("/invitations/{identifier}", status_code=204)
    def revoke_invite(identifier: int, account=Depends(current)):
        require_permission(account, "invitations.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if db.execute("DELETE FROM coordinator_invites WHERE id=?", (identifier,)).rowcount:
                db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'invitation.revoke',?)", (account["id"], identifier))
        return Response(status_code=204)

    # ---------- roles ----------
    @router.get("/roles")
    def roles(account=Depends(current)):
        require_permission(account, "roles.read")
        with closing(connect()) as db:
            grants = {}
            for r in db.execute("""SELECT r.code AS role, p.code AS permission FROM role_permissions rp
                                   JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id"""):
                grants.setdefault(r["role"], []).append(r["permission"])
            counts = dict(db.execute("SELECT role, COUNT(*) FROM accounts GROUP BY role").fetchall())
            return dict(roles=[dict(code=c, label=ROLES.get(c, c), accounts=counts.get(c, 0), permissions=sorted(grants.get(c, [])),
                                    locked=sorted(LOCKED.get(c, ()))) for (c,) in db.execute("SELECT code FROM roles ORDER BY id")],
                        permissions=[r[0] for r in db.execute("SELECT code FROM permissions ORDER BY code")])

    @router.put("/roles/{role}/permissions/{permission}")
    def grant(role: str, permission: str, body: Grant, account=Depends(current)):
        require_permission(account, "roles.permissions.update")
        if not body.granted and permission in LOCKED.get(role, ()):
            raise HTTPException(409, "Cette permission est indispensable au back-office.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            r = db.execute("SELECT id FROM roles WHERE code=?", (role,)).fetchone()
            p = db.execute("SELECT id FROM permissions WHERE code=?", (permission,)).fetchone()
            if r is None or p is None:
                raise HTTPException(404, "Rôle ou permission inconnu.")
            if body.granted:
                changed = db.execute("INSERT OR IGNORE INTO role_permissions(role_id,permission_id) VALUES (?,?)", (r[0], p[0])).rowcount
            else:
                changed = db.execute("DELETE FROM role_permissions WHERE role_id=? AND permission_id=?", (r[0], p[0])).rowcount
            if changed:
                _record(db, account["id"], "role_permissions", r[0], "create" if body.granted else "delete",
                        None if body.granted else {"role": role, "permission": permission},
                        {"role": role, "permission": permission} if body.granted else None)
        return dict(role=role, permission=permission, granted=body.granted)

    # ---------- audit ----------
    @router.get("/audit")
    def audit(account=Depends(current), action: str = Query("", max_length=80), actor: int | None = None,
              page: int = Query(1, ge=1), size: int = Query(30, ge=1, le=100)):
        require_permission(account, "audit.read")
        where, params = ["1=1"], []
        if action:
            where.append("l.action LIKE ?")
            params.append(action + "%")
        if actor is not None:
            where.append("l.actor_id = ?")
            params.append(actor)
        sql = " FROM audit_logs l WHERE " + " AND ".join(where)
        with closing(connect()) as db:
            total = db.execute("SELECT COUNT(*)" + sql, params).fetchone()[0]
            rows = db.execute("""SELECT l.id, l.occurred_at, l.action, l.target_id, l.actor_id,
                    (SELECT COALESCE(p.display_name, a.name) FROM accounts a LEFT JOIN profiles p ON p.account_id=a.id
                     WHERE a.id=l.actor_id) AS actor""" + sql + " ORDER BY l.id DESC LIMIT ? OFFSET ?",
                              [*params, size, (page - 1) * size]).fetchall()
            prefixes = sorted({r[0].split(".")[0] for r in db.execute("SELECT DISTINCT action FROM audit_logs")})
        return dict(total=total, items=[dict(r) for r in rows], families=prefixes)

    @router.get("/changes/{identifier}")
    def change(identifier: int, account=Depends(current)):
        require_permission(account, "audit.read")
        with closing(connect()) as db:
            row = db.execute("SELECT * FROM admin_changes WHERE id=?", (identifier,)).fetchone()
        if row is None:
            raise HTTPException(404, "Modification introuvable.")
        return dict(row) | dict(before=json.loads(row["before_json"] or "null"), after=json.loads(row["after_json"] or "null"))

    # ---------- data explorer ----------
    @router.get("/data")
    def tables(account=Depends(current)):
        require_permission(account, "admin.data.read")
        with closing(connect()) as db:
            present = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            return [dict(name=n, label=t[0], group=t[1], create=t[2], update=t[3], delete=t[4],
                         rows=db.execute(f'SELECT COUNT(*) FROM "{n}"').fetchone()[0])
                    for n, t in TABLES.items() if n in present]

    @router.get("/data/{table}")
    def rows(table: str, account=Depends(current), q: str = Query("", max_length=80), colonne: str = "", valeur: str = "",
             tri: str = "", ordre: Literal["asc", "desc"] = "desc", page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=100)):
        require_permission(account, "admin.data.read")
        label, group, create, update, delete, _ = _table(table)
        with closing(connect()) as db:
            cols = _columns(db, table)
            names = {c["name"] for c in cols}
            where, params = ["1=1"], []
            if colonne:
                if colonne not in names:
                    raise HTTPException(422, "Colonne inconnue.")
                where.append(f'CAST("{colonne}" AS TEXT) = ?')
                params.append(valeur)
            if q.strip():
                where.append("(" + " OR ".join(f'CAST("{c["name"]}" AS TEXT) LIKE ?' for c in cols) + ")")
                params += [f"%{q.strip()}%"] * len(cols)
            order = f'"{tri}"' if tri in names else "rowid"
            sql = f'FROM "{table}" WHERE ' + " AND ".join(where)
            total = db.execute("SELECT COUNT(*) " + sql, params).fetchone()[0]
            data = db.execute(f"SELECT rowid AS _rowid, * {sql} ORDER BY {order} {ordre.upper()}, rowid {ordre.upper()} LIMIT ? OFFSET ?",
                              [*params, size, (page - 1) * size]).fetchall()
        return dict(name=table, label=label, group=group, create=create, update=update, delete=delete,
                    columns=cols, total=total, items=[_visible(r, cols) for r in data])

    def editable(db, table, values, creating):
        cols = {c["name"]: c for c in _columns(db, table)}
        out = {}
        for name, value in values.items():
            column = cols.get(name)
            if column is None:
                raise HTTPException(422, f"Colonne inconnue ou protégée : {name}.")
            if column["auto"] or (column["pk"] and not creating):
                continue
            out[name] = _coerce(column, value)
        if creating:
            missing = [c["name"] for c in cols.values() if (c["required"] or (c["pk"] and not c["auto"])) and out.get(c["name"]) is None]
            if missing:
                raise HTTPException(422, "Champs obligatoires : " + ", ".join(missing) + ".")
        if not out:
            raise HTTPException(422, "Aucune valeur à enregistrer.")
        return out

    def fetch(db, table, rowid):
        row = db.execute(f'SELECT rowid AS _rowid, * FROM "{table}" WHERE rowid=?', (rowid,)).fetchone()
        if row is None:
            raise HTTPException(404, "Ligne introuvable.")
        return _visible(row, _columns(db, table))

    @router.post("/data/{table}", status_code=201)
    def create_row(table: str, body: Change, account=Depends(current)):
        require_permission(account, "admin.data.write")
        if not _table(table)[2]:
            raise HTTPException(403, "Cette table ne peut pas recevoir de nouvelles lignes ici.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            values = editable(db, table, body.values, True)
            try:
                rowid = db.execute(f'INSERT INTO "{table}"({",".join(f"{chr(34)}{k}{chr(34)}" for k in values)}) VALUES ({",".join("?" * len(values))})',
                                   list(values.values())).lastrowid
            except sqlite3.DatabaseError as error:
                _fail(error)
            after = fetch(db, table, rowid)
            _record(db, account["id"], table, rowid, "create", None, after)
        return after

    @router.patch("/data/{table}/{rowid}")
    def update_row(table: str, rowid: int, body: Change, account=Depends(current)):
        require_permission(account, "admin.data.write")
        if not _table(table)[3]:
            raise HTTPException(403, "Cette table est en lecture seule ici.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            before = fetch(db, table, rowid)
            values = {k: v for k, v in editable(db, table, body.values, False).items() if before.get(k) != v}
            if values:
                try:
                    db.execute(f'UPDATE "{table}" SET {", ".join(f"{chr(34)}{k}{chr(34)}=?" for k in values)} WHERE rowid=?',
                               [*values.values(), rowid])
                except sqlite3.DatabaseError as error:
                    _fail(error)
                after = fetch(db, table, rowid)
                _record(db, account["id"], table, rowid, "update", {k: before[k] for k in values}, {k: after[k] for k in values})
            else:
                after = before
        return after

    @router.delete("/data/{table}/{rowid}", status_code=204)
    def delete_row(table: str, rowid: int, account=Depends(current)):
        require_permission(account, "admin.data.write")
        if not _table(table)[4]:
            raise HTTPException(403, "Les lignes de cette table ne peuvent pas être supprimées ici.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            before = fetch(db, table, rowid)
            try:
                db.execute(f'DELETE FROM "{table}" WHERE rowid=?', (rowid,))
            except sqlite3.DatabaseError as error:
                _fail(error)
            _record(db, account["id"], table, rowid, "delete", before, None)
        return Response(status_code=204)

    return router
