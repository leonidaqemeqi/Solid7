"""Espace démo (checklist task 07): one-click sign-in to a seeded demo account of each role.

Off unless SOLID7_DEMO=1 (set by start-dev.bat). Only accounts on the @bubby.test demo domain are
used, never the administrator, and no password ever reaches the browser."""
from contextlib import closing

from fastapi import APIRouter, HTTPException, Request, Response

from app.core import config
from app.security import auth
from app.accounts.photos import photo_sql

DOMAIN = "%@bubby.test"
ROLES = {
    "donor": ("Donateur", "SELECT count(*) FROM donazioni WHERE id_donatore=a.id"),
    "volunteer": ("Bénévole", "SELECT count(*) FROM turni WHERE id_volontario=a.id"),
    "coordinator": ("Coordinateur", "SELECT count(*) FROM coordinator_points WHERE account_id=a.id"),
}


def enabled():
    return config.demo_enabled()


def pick(db, role):
    """The demo account of a role with the most activity, so every panel has something to show."""
    _, activity = ROLES[role]
    return db.execute(f"""SELECT a.*, f.display_name AS name, {photo_sql('a.id', 'f.avatar')} AS photo
        FROM accounts a JOIN profiles f ON f.account_id=a.id
        WHERE a.role=? AND a.active=1 AND a.email LIKE ?
        ORDER BY ({activity}) DESC, a.id LIMIT 1""", (role, DOMAIN)).fetchone()


def routes(connect):
    router = APIRouter(prefix="/api/v1/demo")

    @router.get("")
    def roles(response: Response):
        response.headers["Cache-Control"] = "no-store"
        if not enabled():
            return {"enabled": False, "roles": []}
        with closing(connect()) as db:
            found = [(role, pick(db, role)) for role in ROLES]
        return {"enabled": True, "roles": [
            {"role": role, "label": ROLES[role][0], "name": row["name"], "photo": row["photo"]}
            for role, row in found if row]}

    @router.post("/{role}")
    def enter(role: str, request: Request, response: Response):
        if not enabled():
            raise HTTPException(404, "Espace démo désactivé.")
        if role not in ROLES:
            raise HTTPException(404, "Rôle de démonstration inconnu.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = pick(db, role)
            if not row:
                raise HTTPException(409, "Aucun compte de démonstration pour ce rôle. Lancez scripts/seed_demo.py.")
            return auth.session(db, dict(row), request, response)

    return router
