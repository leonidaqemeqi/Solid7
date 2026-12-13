"""Profile photos (migration 15) and cover images (migration 16): one of each per account, stored in the database.

The browser resizes and crops the picture before sending it, so the server only checks the format and the size.
Photos are served to signed-in people only; the URL carries a version so browsers can cache it.
"""
from contextlib import closing
import time

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from app.accounts.profiles import AVATARS
from app.security.rbac import require_permission

MAX_BYTES = 512 * 1024
COVER_MAX_BYTES = 1024 * 1024
SIGNATURES = {b"\xff\xd8\xff": "image/jpeg", b"\x89PNG\r\n\x1a\n": "image/png"}


def install(db):
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=15").fetchone():
        return
    db.execute("""CREATE TABLE profile_photos(
        account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
        data BLOB NOT NULL CHECK (length(data) <= 524288),
        version INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""")
    db.execute("INSERT INTO auth_migrations VALUES(15)")


def install_covers(db):
    """Migration 16: the wide image shown at the top of a profile card."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=16").fetchone():
        return
    db.execute("""CREATE TABLE profile_covers(
        account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        mime TEXT NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
        data BLOB NOT NULL CHECK (length(data) <= 1048576),
        version INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)""")
    db.execute("INSERT INTO auth_migrations VALUES(16)")


def cover_sql(account_col: str) -> str:
    return f"(SELECT '/api/v1/covers/'||c.account_id||'?v='||c.version FROM profile_covers c WHERE c.account_id={account_col})"


def new_version() -> int:
    """Picture URLs are cached for good, so a version is never reused, even after a picture is removed and replaced."""
    return time.time_ns() // 1000


def mime_of(data: bytes) -> str | None:
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return next((m for sig, m in SIGNATURES.items() if data.startswith(sig)), None)


def photo_sql(account_col: str, preset_col: str | None = None) -> str:
    """SQL giving the picture URL of an account: its photo, else its chosen illustration (when a column is given), else NULL."""
    photo = f"(SELECT '/api/v1/photos/'||ph.account_id||'?v='||ph.version FROM profile_photos ph WHERE ph.account_id={account_col})"
    if not preset_col:
        return photo
    presets = " ".join(f"WHEN '{k}' THEN '{v}'" for k, v in AVATARS.items())
    return f"COALESCE({photo}, CASE {preset_col} {presets} END)"


def avatar_url(db, account_id: int, preset: str | None) -> str | None:
    row = db.execute("SELECT version FROM profile_photos WHERE account_id=?", (account_id,)).fetchone()
    return f"/api/v1/photos/{account_id}?v={row[0]}" if row else AVATARS.get(preset)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    def store(table, limit, label):
        async def upload(request: Request, account=Depends(current)):
            require_permission(account, "profile.edit")
            data = await request.body()
            if not data:
                raise HTTPException(422, "Aucune image reçue.")
            if len(data) > limit:
                raise HTTPException(413, f"Image trop lourde : {limit // 1024} Ko au maximum.")
            mime = mime_of(data)
            if not mime:
                raise HTTPException(415, "Format non pris en charge : utilisez une image JPEG, PNG ou WebP.")
            with closing(connect()) as db, db:
                db.execute("BEGIN IMMEDIATE")
                db.execute(f"""INSERT INTO {table}(account_id,mime,data,version) VALUES(?,?,?,?)
                              ON CONFLICT(account_id) DO UPDATE SET mime=excluded.mime, data=excluded.data,
                              version=max(excluded.version, version+1), updated_at=CURRENT_TIMESTAMP""",
                           (account["id"], mime, data, new_version()))
                db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)", (account["id"], f"profile.{label}", account["id"]))
                version = db.execute(f"SELECT version FROM {table} WHERE account_id=?", (account["id"],)).fetchone()[0]
            return {"url": f"/api/v1/{'photos' if table == 'profile_photos' else 'covers'}/{account['id']}?v={version}"}

        def remove(account=Depends(current)):
            require_permission(account, "profile.edit")
            with closing(connect()) as db, db:
                db.execute("BEGIN IMMEDIATE")
                if db.execute(f"DELETE FROM {table} WHERE account_id=?", (account["id"],)).rowcount:
                    db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                               (account["id"], f"profile.{label}_removed", account["id"]))

        def serve(account_id: int, account=Depends(current)):
            with closing(connect()) as db:
                row = db.execute(f"SELECT mime,data FROM {table} WHERE account_id=?", (account_id,)).fetchone()
            if not row:
                raise HTTPException(404, "Pas d’image.")
            return Response(row["data"], media_type=row["mime"],
                            headers={"Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})
        return upload, remove, serve

    for table, limit, label, path, public in (("profile_photos", MAX_BYTES, "photo", "/profile/photo", "/photos/{account_id}"),
                                              ("profile_covers", COVER_MAX_BYTES, "cover", "/profile/cover", "/covers/{account_id}")):
        upload, remove, serve = store(table, limit, label)
        router.add_api_route(path, upload, methods=["PUT"])
        router.add_api_route(path, remove, methods=["DELETE"], status_code=204)
        router.add_api_route(public, serve, methods=["GET"])

    @router.get("/members/{account_id}")
    def member(account_id: int, account=Depends(current)):
        """The card any signed-in member may see: no e-mail, phone or address."""
        with closing(connect()) as db:
            row = db.execute(f"""SELECT a.id, a.role, COALESCE(p.display_name, a.name) AS nome, p.city, p.description,
                       p.joined_at, {photo_sql('a.id', 'p.avatar')} AS foto, {cover_sql('a.id')} AS cover,
                       d.kind, d.company_name
                FROM accounts a LEFT JOIN profiles p ON p.account_id=a.id LEFT JOIN donor_details d ON d.account_id=a.id
                WHERE a.id=? AND a.active=1""", (account_id,)).fetchone()
            if not row:
                raise HTTPException(404, "Membre introuvable.")
            card = {k: row[k] for k in ("id", "role", "nome", "city", "description", "joined_at", "foto", "cover")}
            card["entreprise"] = row["company_name"] if row["kind"] == "corporate" else None
            card["points"] = [r[0] for r in db.execute("""SELECT p.nome FROM coordinator_points c JOIN punti_ritiro p
                ON p.id_punto=c.point_id WHERE c.account_id=? ORDER BY p.nome""", (account_id,))]
            card["missions"] = db.execute("SELECT COUNT(*) FROM turni WHERE id_volontario=? AND stato='COMPLETATO'",
                                          (account_id,)).fetchone()[0]
            card["ore"] = round(db.execute("""SELECT COALESCE(SUM(v.hours),0) FROM volunteer_attendance v JOIN turni t
                ON t.id_turno=v.shift_id WHERE t.id_volontario=?""", (account_id,)).fetchone()[0], 1)
            return card

    return router
