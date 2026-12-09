"""Available single-place shifts and authenticated volunteer reservations."""
import notifications
from contextlib import closing
from datetime import date, timedelta
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response
from rbac import require_permission
from auth import require_role
from volunteer_dashboard import Shift, turin_today


def install(db):
    db.execute("BEGIN IMMEDIATE")
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=5").fetchone():
        return
    for code in ("missions.read", "missions.book"):
        key=db.execute("INSERT INTO permissions(code) VALUES(?)",(code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='volunteer'",(key,))
    db.execute("CREATE TABLE mission_favorites(user_id INTEGER NOT NULL REFERENCES accounts(id), shift_id INTEGER NOT NULL REFERENCES turni(id_turno), PRIMARY KEY(user_id,shift_id))")
    db.execute("INSERT INTO auth_migrations VALUES(5)")


class Mission(Shift):
    favorite: bool


def routes(connect,current):
    router=APIRouter(prefix="/api/v1/volunteer/missions")

    def authorize(account,code):
        require_role(account,"volunteer")
        require_permission(account,code)

    @router.get("",response_model=list[Mission])
    def available(response:Response,account=Depends(current)):
        authorize(account,"missions.read")
        response.headers["Cache-Control"]="private, no-store"
        with closing(connect()) as db:
            return [dict(r) for r in db.execute("""SELECT t.id_turno id,t.mansione title,p.nome point,
                p.quartiere district,t.data_turno day,t.fascia_oraria slot,t.ore_durata duration,
                f.user_id IS NOT NULL favorite FROM turni t JOIN punti_ritiro p USING(id_punto)
                LEFT JOIN mission_favorites f ON f.shift_id=t.id_turno AND f.user_id=?
                WHERE t.stato='SCOPERTO' AND t.id_volontario IS NULL AND t.data_turno>=?
                ORDER BY t.data_turno,t.fascia_oraria,t.id_turno""",(account["id"],turin_today().isoformat()))]

    @router.put("/{shift_id}/favorite",status_code=204)
    def favorite(shift_id:int,enabled:bool,account=Depends(current)):
        authorize(account,"missions.read")
        with closing(connect()) as db,db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM turni WHERE id_turno=? AND stato='SCOPERTO' AND data_turno>=?",(shift_id,turin_today().isoformat())).fetchone():
                raise HTTPException(404,"Mission indisponible.")
            if enabled:
                db.execute("INSERT OR IGNORE INTO mission_favorites VALUES(?,?)",(account["id"],shift_id))
            else:
                db.execute("DELETE FROM mission_favorites WHERE user_id=? AND shift_id=?",(account["id"],shift_id))

    @router.post("/{shift_id}/booking",status_code=201)
    def reserve(shift_id:int,account=Depends(current)):
        authorize(account,"missions.book")
        with closing(connect()) as db,db:
            db.execute("BEGIN IMMEDIATE")
            row=db.execute("SELECT data_turno FROM turni WHERE id_turno=? AND stato='SCOPERTO' AND data_turno>=?",(shift_id,turin_today().isoformat())).fetchone()
            if not row: raise HTTPException(409,"Ce créneau n’est plus disponible.")
            day=date.fromisoformat(row[0])
            monday=day-timedelta(days=day.weekday())
            count=db.execute("""SELECT COUNT(*) FROM turni WHERE id_volontario=? AND stato IN ('COPERTO','COMPLETATO')
                AND data_turno>=? AND data_turno<?""",(account["id"],monday.isoformat(),(monday+timedelta(days=7)).isoformat())).fetchone()[0]
            if count>=3: raise HTTPException(409,"Vous avez déjà trois missions cette semaine.")
            try:
                db.execute("UPDATE turni SET stato='COPERTO',id_volontario=? WHERE id_turno=?",(account["id"],shift_id))
            except sqlite3.IntegrityError:
                raise HTTPException(409,"Vous avez déjà une réservation sur ce créneau.") from None
            db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'confirmed')",(account["id"],shift_id))
            notifications.shift_booked(db,shift_id,account["id"])
            return {"shift_id":shift_id}
    return router
