"""Coordinator side of volunteering: the volunteer roster and shift planning, assignment and completion."""
from app.shared import notifications
from contextlib import closing
from datetime import date, timedelta
import re
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.security.rbac import require_permission
from app.accounts.photos import photo_sql
from app.core.clock import turin_today

PERMISSIONS = ("volunteers.read", "shifts.manage")
SLOT = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)[–-]([01]\d|2[0-3]):([0-5]\d)$")


def install(db):
    """Migration 8: coordinator permissions for volunteer planning. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=8").fetchone():
        return
    for code in PERMISSIONS:
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(8)")


def slot_hours(slot):
    """'09:00–12:30' → 3.5. The slot is stored with an en dash, like the existing shifts."""
    h1, m1, h2, m2 = map(int, SLOT.match(slot).groups())
    return round((h2 * 60 + m2 - h1 * 60 - m1) / 60, 2)


class NewShift(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id_punto: int = Field(gt=0, strict=True)
    data_turno: date
    fascia_oraria: str
    mansione: str = Field(min_length=2, max_length=80)
    id_volontario: int | None = Field(default=None, gt=0)

    @field_validator("fascia_oraria")
    @classmethod
    def slot(cls, v):
        v = v.strip()
        if not SLOT.match(v):
            raise ValueError("Format attendu : 09:00–12:00.")
        v = v.replace("-", "–")
        if slot_hours(v) <= 0:
            raise ValueError("L’heure de fin doit suivre l’heure de début.")
        return v

    @field_validator("mansione")
    @classmethod
    def task(cls, v):
        if not v.strip():
            raise ValueError("Indiquez la mission.")
        return v.strip()


class Assignment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id_volontario: int = Field(gt=0, strict=True)


class Completion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ore: float | None = Field(default=None, gt=0, le=24)


SHIFT_SELECT = """SELECT t.id_turno, t.id_punto, p.nome AS nome_punto, t.data_turno, t.fascia_oraria, t.ore_durata,
                         t.mansione, t.stato, t.id_volontario,
                         COALESCE(pr.display_name, a.name) AS volontario, v.hours AS ore_verificate,
                         """+photo_sql('t.id_volontario','pr.avatar')+""" AS volontario_foto
                  FROM turni t JOIN punti_ritiro p ON p.id_punto = t.id_punto
                  LEFT JOIN accounts a ON a.id = t.id_volontario
                  LEFT JOIN profiles pr ON pr.account_id = t.id_volontario
                  LEFT JOIN volunteer_attendance v ON v.shift_id = t.id_turno"""


def _shift(db, identifier):
    row = db.execute(SHIFT_SELECT + " WHERE t.id_turno=?", (identifier,)).fetchone()
    return dict(row) if row else None


def _volunteer(db, identifier):
    return db.execute("""SELECT 1 FROM accounts a JOIN user_roles u ON u.user_id = a.id JOIN roles r ON r.id = u.role_id
                         WHERE a.id=? AND r.code='volunteer' AND a.active=1""", (identifier,)).fetchone()


def _ensure_volunteer_row(db, identifier):
    db.execute("INSERT OR IGNORE INTO volontari(id_volontario) VALUES (?)", (identifier,))


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    @router.get("/coordinatore/volontari")
    def roster(account=Depends(current)):
        """Volunteers with their verified hours, completed and upcoming shifts, and the weekdays they offer."""
        require_permission(account, "volunteers.read")
        today = turin_today().isoformat()
        with closing(connect()) as db:
            rows = db.execute(
                """SELECT a.id AS id_volontario, COALESCE(pr.display_name, a.name) AS nome, pr.city AS citta,
                          pr.avatar, """+photo_sql('a.id','pr.avatar')+""" AS foto, COALESCE(pr.joined_at, vo.data_registrazione) AS iscritto_il,
                          (SELECT COUNT(*) FROM turni t WHERE t.id_volontario=a.id AND t.stato='COMPLETATO') AS turni_completati,
                          (SELECT COALESCE(SUM(v.hours),0) FROM volunteer_attendance v JOIN turni t ON t.id_turno=v.shift_id
                             WHERE t.id_volontario=a.id) AS ore_verificate,
                          (SELECT COUNT(*) FROM turni t WHERE t.id_volontario=a.id AND t.stato='COPERTO' AND t.data_turno>=?) AS turni_futuri,
                          (SELECT MIN(t.data_turno) FROM turni t WHERE t.id_volontario=a.id AND t.stato='COPERTO' AND t.data_turno>=?) AS prossimo_turno,
                          (SELECT GROUP_CONCAT(d.weekday) FROM (SELECT weekday FROM volunteer_days WHERE account_id=a.id ORDER BY weekday) d) AS giorni
                   FROM accounts a JOIN user_roles u ON u.user_id = a.id JOIN roles r ON r.id = u.role_id
                   LEFT JOIN profiles pr ON pr.account_id = a.id LEFT JOIN volontari vo ON vo.id_volontario = a.id
                   WHERE r.code='volunteer' AND a.active=1 ORDER BY nome COLLATE NOCASE, a.id""",
                (today, today)).fetchall()
            out = []
            for r in rows:
                item = dict(r)
                item["giorni"] = [int(d) for d in item["giorni"].split(",")] if item["giorni"] else []
                item["ore_verificate"] = round(item["ore_verificate"], 2)
                out.append(item)
            return out

    @router.get("/turni")
    def shifts(account=Depends(current), dal: date | None = None, al: date | None = None,
               id_punto: int | None = None, stato: str | None = Query(None, pattern="^(SCOPERTO|COPERTO|COMPLETATO|ANNULLATO)$")):
        require_permission(account, "volunteers.read")
        today = turin_today()
        start, end = dal or today - timedelta(days=7), al or today + timedelta(days=21)
        if end < start or (end - start).days > 120:
            raise HTTPException(422, "Période invalide (120 jours au plus).")
        with closing(connect()) as db:
            rows = db.execute(SHIFT_SELECT + """ WHERE t.data_turno BETWEEN ? AND ?
                              AND (? IS NULL OR t.id_punto=?) AND (? IS NULL OR t.stato=?)
                              ORDER BY t.data_turno, t.fascia_oraria, t.id_turno""",
                              (start.isoformat(), end.isoformat(), id_punto, id_punto, stato, stato)).fetchall()
            return [dict(r) for r in rows]

    @router.post("/turni", status_code=201)
    def create(body: NewShift, account=Depends(current)):
        require_permission(account, "shifts.manage")
        if body.data_turno < turin_today():
            raise HTTPException(422, "Un créneau ne peut pas être planifié dans le passé.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (body.id_punto,)).fetchone():
                raise HTTPException(422, "Point de retrait inconnu.")
            volunteer = body.id_volontario
            if volunteer is not None and not _volunteer(db, volunteer):
                raise HTTPException(422, "Bénévole inconnu.")
            if volunteer is not None:
                _ensure_volunteer_row(db, volunteer)
            try:
                identifier = db.execute(
                    """INSERT INTO turni(id_punto,id_volontario,data_turno,fascia_oraria,ore_durata,mansione,stato)
                       VALUES (?,?,?,?,?,?,?)""",
                    (body.id_punto, volunteer, body.data_turno.isoformat(), body.fascia_oraria,
                     slot_hours(body.fascia_oraria), body.mansione, "COPERTO" if volunteer else "SCOPERTO")).lastrowid
            except sqlite3.IntegrityError:
                raise HTTPException(409, "Ce bénévole a déjà un créneau à cette heure-là.")
            if volunteer is not None:
                db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'confirmed')", (volunteer, identifier))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'shift.create',?)", (account["id"], identifier))
            if volunteer is not None:
                notifications.shift_assigned(db, identifier, account["id"])
            else:
                notifications.shift_opened(db, identifier, account["id"])
            return _shift(db, identifier)

    @router.patch("/turni/{identifier}/assegna")
    def assign(identifier: int, body: Assignment, account=Depends(current)):
        require_permission(account, "shifts.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT stato, id_volontario, data_turno FROM turni WHERE id_turno=?", (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Créneau introuvable.")
            if row["stato"] == "COPERTO" and row["id_volontario"] == body.id_volontario:
                return _shift(db, identifier)
            if row["stato"] != "SCOPERTO" or row["data_turno"] < turin_today().isoformat():
                raise HTTPException(409, "Ce créneau n’est plus à pourvoir.")
            if not _volunteer(db, body.id_volontario):
                raise HTTPException(422, "Bénévole inconnu.")
            _ensure_volunteer_row(db, body.id_volontario)
            try:
                db.execute("UPDATE turni SET stato='COPERTO', id_volontario=? WHERE id_turno=?", (body.id_volontario, identifier))
            except sqlite3.IntegrityError:
                raise HTTPException(409, "Ce bénévole a déjà un créneau à cette heure-là.")
            db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'confirmed')", (body.id_volontario, identifier))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'shift.assign',?)", (account["id"], identifier))
            notifications.shift_assigned(db, identifier, account["id"])
            return _shift(db, identifier)

    @router.patch("/turni/{identifier}/completa")
    def complete(identifier: int, body: Completion, account=Depends(current)):
        """The coordinator confirms the volunteer came: the hours become verified hours."""
        require_permission(account, "shifts.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT stato, id_volontario, data_turno, ore_durata FROM turni WHERE id_turno=?", (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Créneau introuvable.")
            if row["stato"] == "COMPLETATO":
                return _shift(db, identifier)
            if row["stato"] != "COPERTO":
                raise HTTPException(409, "Seul un créneau pourvu peut être validé.")
            if row["data_turno"] > turin_today().isoformat():
                raise HTTPException(409, "Ce créneau n’a pas encore eu lieu.")
            db.execute("UPDATE turni SET stato='COMPLETATO' WHERE id_turno=?", (identifier,))
            db.execute("INSERT INTO volunteer_attendance(shift_id,hours,verified_by) VALUES(?,?,?)",
                       (identifier, body.ore or row["ore_durata"], account["id"]))
            db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'completed')", (row["id_volontario"], identifier))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'shift.complete',?)", (account["id"], identifier))
            notifications.shift_completed(db, identifier, body.ore or row["ore_durata"], account["id"])
            return _shift(db, identifier)

    @router.patch("/turni/{identifier}/annulla")
    def cancel(identifier: int, account=Depends(current)):
        require_permission(account, "shifts.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT stato, id_volontario FROM turni WHERE id_turno=?", (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Créneau introuvable.")
            if row["stato"] == "ANNULLATO":
                return _shift(db, identifier)
            if row["stato"] == "COMPLETATO":
                raise HTTPException(409, "Un créneau validé ne peut plus être annulé.")
            db.execute("UPDATE turni SET stato='ANNULLATO', id_volontario=NULL WHERE id_turno=?", (identifier,))
            if row["id_volontario"] is not None:
                db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'cancelled')", (row["id_volontario"], identifier))
            db.execute("DELETE FROM mission_favorites WHERE shift_id=?", (identifier,))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'shift.cancel',?)", (account["id"], identifier))
            notifications.shift_cancelled(db, identifier, row["id_volontario"], account["id"])
            return _shift(db, identifier)

    return router
