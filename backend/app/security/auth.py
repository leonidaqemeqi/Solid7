"""Account registration and server-side sessions (opaque tokens, or signed ones when instances share no database)."""
from contextlib import closing
from hashlib import scrypt, sha256
import hmac
import secrets
import sqlite3
import time
from typing import Literal
from app.core import config
from app.db.numeric_ids import allocate_account

from app.security import rbac
from app.accounts import profile_schema
from app.accounts.photos import cover_sql, photo_sql
from app.shared import notifications

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator

router = APIRouter(prefix="/api/v1/auth")
COOKIE = "solid7_session"
LIFETIME = 8 * 3600


def install(db, *, legacy_admin_id=None):
    db.execute("""CREATE TABLE IF NOT EXISTS accounts(
        id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
        salt BLOB NOT NULL, password_hash BLOB NOT NULL)""")
    db.execute("""CREATE TABLE IF NOT EXISTS sessions(
        token TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id), expires INTEGER NOT NULL)""")
    db.execute("""CREATE TABLE IF NOT EXISTS coordinator_invites(token TEXT PRIMARY KEY, expires INTEGER NOT NULL)""")
    rbac.migrate(db, legacy_admin_id=legacy_admin_id)
    profile_schema.migrate(db)


def digest(value):
    return sha256(value.encode()).hexdigest()


def password_hash(password, salt):
    return scrypt(password.encode(), salt=salt, n=32768, r=8, p=1, maxmem=67108864)


class Login(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: str = Field(min_length=1, max_length=128)


class Registration(Login):
    password: str = Field(min_length=12, max_length=128)
    name: str = Field(min_length=1, max_length=80)
    role: Literal["donor", "volunteer", "coordinator"]
    invitation: str = Field(default="", max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value):
        if not value.strip():
            raise ValueError("Nom obligatoire")
        return value.strip()


def _signature(account, expires, nonce, password):
    # The password hash is part of the signature: changing the password ends every signed session.
    message = f"{account}.{expires}.{nonce}".encode() + password
    return hmac.new(config.session_secret(), message, sha256).hexdigest()


def signed_token(account, expires, nonce, password):
    """Token any server instance can check with the shared secret, even one that never saw the sign-in.

    Used where instances do not share a database (Vercel: one SQLite copy per instance in /tmp)."""
    return f"{account}.{expires}.{nonce}.{_signature(account, expires, nonce, password)}"


def adopt_signed(db, token):
    """Records a valid signed session in this instance's database. Returns True if it did."""
    parts = token.rsplit(".", 3)
    if not config.session_secret() or len(parts) != 4 or not parts[1].isdigit():
        return False
    account, expires, nonce, signature = parts
    row = db.execute("SELECT password_hash FROM accounts WHERE id=? AND active=1", (account,)).fetchone()
    if not row or int(expires) <= time.time() or not hmac.compare_digest(
            signature, _signature(account, expires, nonce, row["password_hash"])):
        return False
    db.execute("INSERT OR IGNORE INTO sessions(token,account,expires) VALUES (?,?,?)",
               (digest(token), account, int(expires)))
    return True


def session(db, account, request, response):
    old = request.cookies.get(COOKIE, "")
    expires = int(time.time()) + LIFETIME
    token = secrets.token_urlsafe(32)
    if config.session_secret():
        row = db.execute("SELECT password_hash FROM accounts WHERE id=?", (account["id"],)).fetchone()
        token = signed_token(account["id"], expires, token, row["password_hash"] if row else b"")
    db.execute("DELETE FROM sessions WHERE token=? OR expires<=?", (digest(old), int(time.time())))
    issued = db.execute("""INSERT INTO sessions(token,account,expires)
        SELECT ?,id,? FROM accounts WHERE id=? AND active=1""",
        (digest(token), expires, account["id"]))
    if issued.rowcount != 1:
        raise HTTPException(401, "Connexion requise.")
    response.set_cookie(COOKIE, token, max_age=LIFETIME, httponly=True, samesite="strict",
                        secure=request.url.scheme == "https" or config.secure_cookie(), path="/api")
    response.headers["Cache-Control"] = "no-store"
    return {key: account[key] for key in ("id","name","role","email")}


def configure(connect):
    @router.post("/register", status_code=201)
    def register(data: Registration, request: Request, response: Response):
        account = dict(id=None, email=data.email.casefold(), name=data.name, role=data.role)
        salt = secrets.token_bytes(16)
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            account["id"] = allocate_account(db)
            if data.role == "coordinator":
                used = db.execute("DELETE FROM coordinator_invites WHERE token=? AND expires>?",
                                  (digest(data.invitation), int(time.time())))
                if used.rowcount != 1:
                    raise HTTPException(403, "Invitation invalide ou expirée.")
            try:
                db.execute("INSERT INTO accounts(id,email,name,role,salt,password_hash) VALUES (?,?,?,?,?,?)",
                           (*account.values(), salt, password_hash(data.password,salt)))
            except sqlite3.IntegrityError:
                raise HTTPException(409, "Inscription impossible avec cette adresse.")
            if data.role == "donor":
                db.execute("INSERT INTO donatori(id_donatore,nome_donatore) VALUES (?,?)",(account["id"],data.name))
            elif data.role == "volunteer":
                db.execute("INSERT INTO volontari(id_volontario) VALUES (?)",(account["id"],))
            notifications.account_created(db, account["id"], data.role, data.name)
            return session(db, account, request, response)

    @router.post("/login")
    def login(data: Login, request: Request, response: Response):
        with closing(connect()) as db, db:
            row = db.execute("SELECT * FROM accounts WHERE email=?", (data.email.casefold(),)).fetchone()
            candidate = password_hash(data.password, row["salt"] if row else bytes(16))
            if not row or not hmac.compare_digest(candidate,row["password_hash"]) or not row["active"]:
                raise HTTPException(401, "Adresse ou mot de passe incorrect.")
            account = dict(row)
            account["name"] = db.execute("SELECT display_name FROM profiles WHERE account_id=?", (row["id"],)).fetchone()[0]
            return session(db,account,request,response)

    def current(request: Request):
        token = request.cookies.get(COOKIE, "")
        with closing(connect()) as db, db:
            if not db.execute("SELECT 1 FROM sessions WHERE token=?", (digest(token),)).fetchone():
                adopt_signed(db, token)
            row = db.execute("""SELECT a.id,a.email,f.display_name AS name,"""+photo_sql('a.id','f.avatar')+""" AS avatar_url,"""+cover_sql('a.id')+""" AS cover_url,r.code AS role,p.code AS permission FROM accounts a JOIN profiles f ON f.account_id=a.id JOIN sessions s ON a.id=s.account
                              JOIN user_roles u ON u.user_id=a.id
                              JOIN roles r ON r.id=u.role_id LEFT JOIN role_permissions rp ON rp.role_id=r.id
                              LEFT JOIN permissions p ON p.id=rp.permission_id
                              WHERE a.active=1 AND s.token=? AND s.expires>?""",(digest(token),int(time.time()))).fetchall()
        if not row:
            raise HTTPException(401, "Connexion requise.")
        return {**{k: row[0][k] for k in ("id","email","name","role")},
                "avatarUrl": row[0]["avatar_url"], "coverUrl": row[0]["cover_url"],
                "permissions": frozenset(r["permission"] for r in row if r["permission"])}

    @router.get("/me")
    def me(request: Request,response: Response):
        response.headers["Cache-Control"]="no-store"
        account = current(request)
        return {**account,"permissions":sorted(account["permissions"])}

    @router.post("/logout")
    def logout(request: Request,response: Response):
        with closing(connect()) as db, db:
            db.execute("DELETE FROM sessions WHERE token=?", (digest(request.cookies.get(COOKIE,"")),))
        response.delete_cookie(COOKIE,path="/api")
        return {"ok": True}

    return current


def require_role(account, *roles):
    if account["role"] not in roles:
        raise HTTPException(403,"Accès réservé à un autre rôle.")


