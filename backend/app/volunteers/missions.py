"""Available single-place shifts and authenticated volunteer reservations."""
from app.shared import notifications
from contextlib import closing
from datetime import date, timedelta
import sqlite3

from fastapi import APIRouter, Depends, HTTPException, Response
from app.security.rbac import require_permission
from pydantic import BaseModel
from app.accounts.photos import photo_sql
from app.security.auth import require_role
from app.core.clock import turin_today
from app.volunteers.dashboard import Shift


def install(db):
    db.execute("BEGIN IMMEDIATE")
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=5").fetchone():
        return
    for code in ("missions.read", "missions.book"):
        key=db.execute("INSERT INTO permissions(code) VALUES(?)",(code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='volunteer'",(key,))
    db.execute("CREATE TABLE mission_favorites(user_id INTEGER NOT NULL REFERENCES accounts(id), shift_id INTEGER NOT NULL REFERENCES turni(id_turno), PRIMARY KEY(user_id,shift_id))")
    db.execute("INSERT INTO auth_migrations VALUES(5)")


class Teammate(BaseModel):
    id: int
    nome: str
    foto: str | None = None


class Mission(Shift):
    favorite: bool
    team: list[Teammate] = []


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
            today=turin_today().isoformat()
            missions=[dict(r) for r in db.execute("""SELECT t.id_turno id,t.id_punto,t.mansione title,p.nome point,
                p.quartiere district,t.data_turno day,t.fascia_oraria slot,t.ore_durata duration,
                f.user_id IS NOT NULL favorite FROM turni t JOIN punti_ritiro p USING(id_punto)
                LEFT JOIN mission_favorites f ON f.shift_id=t.id_turno AND f.user_id=?
                WHERE t.stato='SCOPERTO' AND t.id_volontario IS NULL AND t.data_turno>=?
                ORDER BY t.data_turno,t.fascia_oraria,t.id_turno""",(account["id"],today))]
            # Who is already coming to the same point that day: the mission's team.
            team={}
            for r in db.execute("""SELECT t.id_punto,t.data_turno,a.id,COALESCE(pr.display_name,a.name) nome,"""+photo_sql("a.id","pr.avatar")+""" foto
                    FROM turni t JOIN accounts a ON a.id=t.id_volontario LEFT JOIN profiles pr ON pr.account_id=a.id
                    WHERE t.stato='COPERTO' AND t.data_turno>=? AND a.active=1 GROUP BY t.id_punto,t.data_turno,a.id
                    ORDER BY t.id_punto,t.data_turno,nome""",(today,)):
                team.setdefault((r["id_punto"],r["data_turno"]),[]).append({"id":r["id"],"nome":r["nome"],"foto":r["foto"]})
            for m in missions:
                m["team"]=team.get((m.pop("id_punto"),m["day"]),[])
            return missions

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
