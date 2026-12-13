"""Account security for every role: change the password, see and close other sessions."""
from contextlib import closing
import hmac
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from app.security.auth import COOKIE, digest, password_hash, session


class PasswordChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    attuale: str = Field(min_length=1, max_length=128)
    nuova: str = Field(min_length=12, max_length=128)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/auth")

    def token(request):
        return digest(request.cookies.get(COOKIE, ""))

    @router.get("/sessions")
    def sessions(request: Request, response: Response, account=Depends(current)):
        response.headers["Cache-Control"] = "no-store"
        with closing(connect()) as db:
            count = db.execute("SELECT COUNT(*) FROM sessions WHERE account=? AND expires>?",
                               (account["id"], int(time.time()))).fetchone()[0]
        return {"sessioni_attive": count, "altre_sessioni": max(0, count - 1)}

    @router.post("/sessions/close-others")
    def close_others(request: Request, account=Depends(current)):
        with closing(connect()) as db, db:
            closed = db.execute("DELETE FROM sessions WHERE account=? AND token!=?", (account["id"], token(request))).rowcount
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'account.sessions_closed',?)", (account["id"], account["id"]))
        return {"chiuse": closed}

    @router.post("/password")
    def change_password(body: PasswordChange, request: Request, response: Response, account=Depends(current)):
        """Checks the current password, stores the new one and closes every other session."""
        if body.nuova == body.attuale:
            raise HTTPException(422, "Le nouveau mot de passe doit être différent de l’actuel.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT salt, password_hash FROM accounts WHERE id=?", (account["id"],)).fetchone()
            if not hmac.compare_digest(password_hash(body.attuale, row["salt"]), row["password_hash"]):
                raise HTTPException(403, "Mot de passe actuel incorrect.")
            salt = secrets.token_bytes(16)
            db.execute("UPDATE accounts SET salt=?, password_hash=? WHERE id=?", (salt, password_hash(body.nuova, salt), account["id"]))
            db.execute("DELETE FROM sessions WHERE account=?", (account["id"],))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'account.password_changed',?)", (account["id"], account["id"]))
            # A fresh session for this browser only; every other device must sign in again.
            session(db, account, request, response)
        return {"ok": True}

    return router
