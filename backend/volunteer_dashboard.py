from contextlib import closing
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel
from auth import require_role
from rbac import require_permission


def turin_today():
    # EU clocks change at 01:00 UTC on the last Sunday in March and October.
    now = datetime.now(timezone.utc)
    def transition(month):
        last = datetime(now.year, month, 31, 1, tzinfo=timezone.utc)
        return last - timedelta(days=(last.weekday()+1)%7)
    return (now+timedelta(hours=2 if transition(3)<=now<transition(10) else 1)).date()


def install(db):
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=3").fetchone(): return
    db.execute("""CREATE TABLE volunteer_attendance(shift_id TEXT PRIMARY KEY NOT NULL REFERENCES turni(id_turno),
        hours REAL NOT NULL CHECK(hours>0 AND hours<=24), verified_by TEXT NOT NULL REFERENCES accounts(id),
        verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""")
    db.execute("""CREATE TABLE volunteer_events(id TEXT PRIMARY KEY NOT NULL, volunteer_id TEXT NOT NULL REFERENCES volontari(id_volontario),
        shift_id TEXT NOT NULL REFERENCES turni(id_turno), kind TEXT NOT NULL CHECK(kind IN ('confirmed','completed','cancelled')),
        occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""")
    db.execute("CREATE INDEX volunteer_events_owner ON volunteer_events(volunteer_id,occurred_at DESC)")
    db.execute("CREATE INDEX turni_dashboard ON turni(stato,id_volontario,data_turno)")
    db.execute("INSERT INTO permissions VALUES('volunteer.dashboard.read')")
    db.execute("INSERT INTO role_permissions VALUES('volunteer','volunteer.dashboard.read')")
    db.execute("INSERT INTO auth_migrations VALUES(3)")


class Shift(BaseModel):
    id:int
    title:str
    point:str
    district:str
    day:str
    slot:str
    duration:float


class Activity(BaseModel):
    title:str
    point:str
    kind:str
    occurred_at:str


class Dashboard(BaseModel):
    completed:int
    verified_hours:float
    upcoming:int
    bookings:list[Shift]
    available:list[Shift]
    activity:list[Activity]


def routes(connect,current):
    router=APIRouter()
    @router.get("/api/v1/volunteer/dashboard",response_model=Dashboard)
    def dashboard(response:Response,account=Depends(current)):
        require_role(account,"volunteer")
        require_permission(account,"volunteer.dashboard.read")
        response.headers["Cache-Control"]="private, no-store"
        uid=account["id"]
        today=turin_today().isoformat()
        with closing(connect()) as db:
            db.execute("BEGIN")
            done,hours=db.execute("""SELECT count(*),coalesce(sum(a.hours),0) FROM turni t
                LEFT JOIN volunteer_attendance a ON a.shift_id=t.id_turno
                WHERE t.stato='COMPLETATO' AND t.id_volontario=?""",(uid,)).fetchone()
            booked="t.stato='COPERTO' AND t.id_volontario=? AND t.data_turno>=?"
            count=db.execute("SELECT count(*) FROM turni t WHERE "+booked,(uid,today)).fetchone()[0]
            select="""SELECT t.id_turno id,t.mansione title,p.nome point,p.quartiere district,t.data_turno day,
                t.fascia_oraria slot,t.ore_durata duration FROM turni t JOIN punti_ritiro p USING(id_punto) WHERE """
            def shifts(where,params):
                return [dict(r) for r in db.execute(select+where+" ORDER BY t.data_turno,t.fascia_oraria,t.id_turno LIMIT 12",params)]
            events=db.execute("""SELECT t.mansione title,p.nome point,e.kind,e.occurred_at FROM volunteer_events e
                JOIN turni t ON t.id_turno=e.shift_id JOIN punti_ritiro p USING(id_punto)
                WHERE e.volunteer_id=? ORDER BY e.occurred_at DESC,e.id DESC LIMIT 12""",(uid,))
            return Dashboard(completed=done,verified_hours=hours,upcoming=count,bookings=shifts(booked,(uid,today)),
                available=shifts("t.stato='SCOPERTO' AND t.id_volontario IS NULL AND t.data_turno>=?",(today,)),
                activity=[dict(r) for r in events])
    return router
