"""Authenticated personal profiles; no client-supplied account IDs or remote image URLs."""
from contextlib import closing
from typing import Annotated, Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from app.security.rbac import require_permission

AVATARS = {"forest":"/images/forest.webp","seedling":"/images/seedling.jpg","harvest":"/images/harvest.jpg"}
Short = Annotated[str, Field(max_length=80)]
Day = Annotated[int, Field(strict=True, ge=1, le=7)]


class EditableProfile(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    display_name: Annotated[str, Field(min_length=1,max_length=80)]
    first_name: Short = ""
    last_name: Short = ""
    biography: str = Field(default="",max_length=1200)
    description: str = Field(default="",max_length=240)
    phone: str = Field(default="",max_length=32)
    city: Short = ""
    country: Short = ""
    avatar: Literal["forest","seedling","harvest"] | None = None
    reminder_emails: bool = Field(default=False,strict=True)
    donor_kind: Literal["individual","corporate"] | None = None
    company_name: str = Field(default="",max_length=160)
    weekdays: list[Day] = Field(default_factory=list,max_length=7)


class Profile(EditableProfile):
    joined_at: str | None
    status: Literal["active","suspended"]
    pickup_points: list[str]


FIELDS = ("display_name","first_name","last_name","biography","description","phone","city","country","avatar","reminder_emails")


def read(db, uid, role):
    p = db.execute("SELECT p.*,a.active FROM profiles p JOIN accounts a ON p.account_id=a.id WHERE a.id=?", (uid,)).fetchone()
    donor = db.execute("SELECT kind,company_name FROM donor_details WHERE account_id=?", (uid,)).fetchone() if role=="donor" else None
    return Profile(**{k:p[k] for k in FIELDS if k!="reminder_emails"}, reminder_emails=bool(p["reminder_emails"]),
                   joined_at=p["joined_at"],status="active" if p["active"] else "suspended",
                   donor_kind=donor["kind"] if donor else None,company_name=donor["company_name"] if donor else "",
                   weekdays=[r[0] for r in db.execute("SELECT weekday FROM volunteer_days WHERE account_id=? ORDER BY weekday",(uid,))] if role=="volunteer" else [],
                   pickup_points=[r[0] for r in db.execute("""SELECT p.nome FROM coordinator_points c JOIN punti_ritiro p
                       ON c.point_id=p.id_punto WHERE c.account_id=? ORDER BY p.nome""",(uid,))] if role=="coordinator" else [])


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/profile")

    @router.get("",response_model=Profile)
    def get_profile(response: Response, account=Depends(current)):
        require_permission(account,"profile.read")
        response.headers["Cache-Control"]="private, no-store"
        with closing(connect()) as db:
            return read(db,account["id"],account["role"])

    @router.put("",response_model=Profile)
    def save(data: EditableProfile, response: Response, account=Depends(current)):
        uid = account["id"]
        response.headers["Cache-Control"]="private, no-store"
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            role = db.execute("""SELECT roles.code FROM user_roles u JOIN roles ON roles.id=u.role_id JOIN accounts a ON a.id=u.user_id
                 JOIN role_permissions r ON u.role_id=r.role_id JOIN permissions p ON p.id=r.permission_id WHERE u.user_id=? AND a.active=1
                 AND p.code='profile.edit'""",(uid,)).fetchone()
            if not role:
                raise HTTPException(403,"Modification non autorisée.")
            role=role[0]
            if ((role!="donor" and data.donor_kind) or (data.donor_kind=="corporate")!=bool(data.company_name)
                    or (role!="volunteer" and data.weekdays) or len(set(data.weekdays))!=len(data.weekdays)):
                raise HTTPException(422,"Informations incompatibles avec votre profil.")
            db.execute("UPDATE profiles SET "+",".join(k+"=?" for k in FIELDS)+
                       ",updated_at=CURRENT_TIMESTAMP,updated_by=? WHERE account_id=?",
                       (*[getattr(data,k) for k in FIELDS],uid,uid))
            if role=="donor":
                if data.donor_kind:
                    db.execute("""INSERT INTO donor_details VALUES(?,?,?) ON CONFLICT(account_id)
                        DO UPDATE SET kind=excluded.kind,company_name=excluded.company_name""",(uid,data.donor_kind,data.company_name))
                else:
                    db.execute("DELETE FROM donor_details WHERE account_id=?",(uid,))
            if role=="volunteer":
                db.execute("DELETE FROM volunteer_days WHERE account_id=?",(uid,))
                db.executemany("INSERT INTO volunteer_days VALUES(?,?)",[(uid,d) for d in data.weekdays])
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'profile.update',?)",(uid,uid))
            return read(db,uid,role)
    return router
