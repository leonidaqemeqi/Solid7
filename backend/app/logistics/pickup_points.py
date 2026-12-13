"""Pickup points with stock by category, and assignment of accepted donations to a point."""
from app.shared import notifications
from app.accounts.photos import photo_sql
from contextlib import closing
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.security.rbac import require_permission

PERMISSIONS = ("points.read", "donations.assign")


def install(db):
    """Migration 6: coordinator permissions for this module. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=6").fetchone():
        return
    for code in PERMISSIONS:
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(6)")


def _incoming(db, point, exclude=None):
    """Kg already assigned to a point and not yet collected (they will need room on arrival)."""
    return db.execute(
        "SELECT COALESCE(SUM(quantita_kg),0) FROM donazioni WHERE id_punto=? AND stato='IN_ATTESA' AND id_donazione IS NOT ?",
        (point, exclude)).fetchone()[0]


def _activity(db, point):
    """Shifts of the next 7 days, distributions of the last 30 days and the point's coordinators."""
    today = date.today()
    shifts = [dict(r) for r in db.execute(
        """SELECT t.id_turno, t.data_turno, t.fascia_oraria, t.mansione, t.stato, a.name AS volontario
           FROM turni t LEFT JOIN accounts a ON a.id = t.id_volontario
           WHERE t.id_punto=? AND t.stato IN ('COPERTO','SCOPERTO') AND t.data_turno >= ? AND t.data_turno < ?
           ORDER BY t.data_turno, t.fascia_oraria""",
        (point, today.isoformat(), (today + timedelta(days=7)).isoformat()))]
    kg, people, meals = db.execute(
        """SELECT COALESCE(SUM(kg_distribuiti),0), COUNT(DISTINCT id_beneficiario_anonimo), COALESCE(SUM(pasti_equivalenti),0)
           FROM distribuzioni WHERE id_punto=? AND data_distribuzione >= ?""",
        (point, (today - timedelta(days=30)).isoformat())).fetchone()
    referents = [r[0] for r in db.execute(
        """SELECT p.display_name FROM coordinator_points c JOIN profiles p ON p.account_id = c.account_id
           WHERE c.point_id=? ORDER BY p.display_name""", (point,))]
    team = [dict(r) for r in db.execute(
        """SELECT a.id, COALESCE(p.display_name, a.name) AS nome, """ + photo_sql('a.id', 'p.avatar') + """ AS foto,
                  MIN(x.ruolo) AS ruolo
           FROM (SELECT account_id AS id, 'coordinateur' AS ruolo FROM coordinator_points WHERE point_id=?
                 UNION SELECT id_volontario, 'bénévole' FROM turni WHERE id_punto=? AND id_volontario IS NOT NULL
                       AND stato IN ('COPERTO','COMPLETATO') AND data_turno >= ? AND data_turno < ?) x
           JOIN accounts a ON a.id = x.id LEFT JOIN profiles p ON p.account_id = a.id
           WHERE a.active=1 GROUP BY a.id ORDER BY MIN(x.ruolo) DESC, nome""",
        (point, point, (today - timedelta(days=7)).isoformat(), (today + timedelta(days=7)).isoformat()))]
    return dict(turni_7g=shifts, equipe=team,
                turni_7g_coperti=sum(s["stato"] == "COPERTO" for s in shifts),
                turni_7g_scoperti=sum(s["stato"] == "SCOPERTO" for s in shifts),
                distribuito_30g_kg=round(kg, 3), beneficiari_30g=people, pasti_30g=meals,
                referenti=referents)


def _point(db, row):
    stock = [dict(categoria=g["categoria"], disponibile_kg=g["quantita_disponibile_kg"],
                  soglia_minima_kg=g["soglia_minima_kg"],
                  mancante_kg=round(max(0.0, g["soglia_minima_kg"] - g["quantita_disponibile_kg"]), 3),
                  in_scadenza_48h_kg=g["kg_in_scadenza_48h"], stato_scorte=g["stato_scorte"])
             for g in db.execute("""SELECT categoria,quantita_disponibile_kg,soglia_minima_kg,kg_in_scadenza_48h,stato_scorte
                                    FROM giacenze WHERE id_punto=? ORDER BY categoria""", (row["id_punto"],))]
    stock_kg = round(sum(g["disponibile_kg"] for g in stock), 3)
    incoming = round(_incoming(db, row["id_punto"]), 3)
    return dict(id_punto=row["id_punto"], nome=row["nome"], quartiere=row["quartiere"],
                capacita_max_kg=row["capacita_max_kg"], famiglie_assistite=row["famiglie_assistite"],
                stock_kg=stock_kg, in_arrivo_kg=incoming,
                capacita_libera_kg=round(max(0.0, row["capacita_max_kg"] - stock_kg - incoming), 3),
                giacenze=stock, **_activity(db, row["id_punto"]))


class Assignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id_punto_destinazione: int = Field(gt=0, strict=True)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    @router.get("/punti-ritiro")
    def points(account=Depends(current)):
        require_permission(account, "points.read")
        with closing(connect()) as db:
            rows = db.execute("SELECT * FROM punti_ritiro ORDER BY nome, id_punto").fetchall()
            return [_point(db, r) for r in rows]

    @router.patch("/donazioni/{identifier}/assegna")
    def assign(identifier: int, body: Assignment, account=Depends(current)):
        require_permission(account, "donations.assign")
        target = body.id_punto_destinazione
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT stato, quantita_kg, id_punto FROM donazioni WHERE id_donazione=?",
                             (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Don introuvable.")
            point = db.execute("SELECT capacita_max_kg FROM punti_ritiro WHERE id_punto=?", (target,)).fetchone()
            if point is None:
                raise HTTPException(422, "Point de retrait inconnu.")
            if row["id_punto"] == target:
                return {"id_donazione": identifier, "id_punto_destinazione": target}
            if row["stato"] != "IN_ATTESA":
                raise HTTPException(409, "Ce don a déjà été collecté ou n’est plus disponible.")
            if not db.execute("SELECT 1 FROM donazioni_accettate WHERE id_donazione=?", (identifier,)).fetchone():
                raise HTTPException(409, "Acceptez l’offre avant de l’affecter.")
            stock = db.execute("SELECT COALESCE(SUM(quantita_disponibile_kg),0) FROM giacenze WHERE id_punto=?",
                               (target,)).fetchone()[0]
            free = point["capacita_max_kg"] - stock - _incoming(db, target, exclude=identifier)
            if row["quantita_kg"] > free + 1e-9:
                raise HTTPException(409, f"Capacité insuffisante : {max(0, round(free, 1))} kg libres à ce point.")
            db.execute("UPDATE donazioni SET id_punto=? WHERE id_donazione=?", (target, identifier))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'donation.assign',?)",
                       (account["id"], identifier))
            notifications.donation_assigned(db, identifier, account["id"])
        return {"id_donazione": identifier, "id_punto_destinazione": target}

    return router
