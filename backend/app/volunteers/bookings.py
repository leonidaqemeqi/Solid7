"""Personal booking history and atomic cancellation of a confirmed shift."""
from app.shared import notifications
from contextlib import closing
from datetime import datetime, timedelta, timezone
import re
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from app.security.auth import require_role
from app.security.rbac import require_permission
from app.core.clock import turin_today
from app.volunteers.dashboard import Shift


def can_cancel(day, slot, now):
    match = re.match(r"^(\d{1,2}):(\d{2})", slot.strip())
    if not match:
        return False
    start = datetime.fromisoformat(day).replace(hour=int(match[1]),minute=int(match[2]))
    # Turin local time; choose the earlier instant during the autumn overlap.
    def transition(month,hour):
        end=datetime(start.year,month,31,hour)
        return end-timedelta(days=(end.weekday()+1)%7)
    offset=2 if transition(3,2)<=start<transition(10,3) else 1
    return start.replace(tzinfo=timezone(timedelta(hours=offset)))-now >= timedelta(hours=24)


class Booking(Shift):
    status:Literal["upcoming","completed","cancelled","past"]
    key:str
    verified_hours:float
    can_cancel:bool


def routes(connect,current):
    router=APIRouter(prefix="/api/v1/volunteer/bookings")
    @router.get("",response_model=list[Booking])
    def bookings(response:Response,account=Depends(current)):
        require_role(account,"volunteer")
        require_permission(account,"volunteer.dashboard.read")
        response.headers["Cache-Control"]="private, no-store"
        with closing(connect()) as db:
            select="""SELECT t.id_turno id,t.mansione title,p.nome point,p.quartiere district,
                       t.data_turno day,t.fascia_oraria slot,t.ore_durata duration,"""
            rows=db.execute(select+""" CASE WHEN t.stato='COMPLETATO' THEN 'completed'
                WHEN t.data_turno<? THEN 'past' ELSE 'upcoming' END status,
                's'||t.id_turno key,COALESCE(a.hours,0) verified_hours FROM turni t JOIN punti_ritiro p USING(id_punto)
                LEFT JOIN volunteer_attendance a ON a.shift_id=t.id_turno
                WHERE t.id_volontario=? AND t.stato IN ('COPERTO','COMPLETATO')
                UNION ALL """+select+""" 'cancelled','e'||e.id,0 FROM volunteer_events e
                JOIN turni t ON t.id_turno=e.shift_id JOIN punti_ritiro p USING(id_punto)
                WHERE e.volunteer_id=? AND e.kind='cancelled' ORDER BY day,slot,key""",
                (turin_today().isoformat(),account["id"],account["id"]))
            now=datetime.now(timezone.utc)
            return [Booking(**dict(row),can_cancel=row["status"]=="upcoming" and can_cancel(row["day"],row["slot"],now)) for row in rows]

    @router.post("/{shift_id}/cancel",status_code=204)
    def cancel(shift_id:int,account=Depends(current)):
        require_role(account,"volunteer")
        require_permission(account,"missions.book")
        with closing(connect()) as db,db:
            db.execute("BEGIN IMMEDIATE")
            row=db.execute("SELECT data_turno,fascia_oraria FROM turni WHERE id_turno=? AND id_volontario=? AND stato='COPERTO'",(shift_id,account["id"])).fetchone()
            if not row: raise HTTPException(404,"Réservation introuvable.")
            if not can_cancel(*row,datetime.now(timezone.utc)):
                raise HTTPException(409,"Annulation indisponible à moins de 24 heures du départ ou sans horaire précis.")
            db.execute("UPDATE turni SET stato='SCOPERTO',id_volontario=NULL WHERE id_turno=?",(shift_id,))
            db.execute("INSERT INTO volunteer_events(volunteer_id,shift_id,kind) VALUES(?,?,'cancelled')",(account["id"],shift_id))
            notifications.shift_dropped(db,shift_id,account["id"],account["id"])
    return router
