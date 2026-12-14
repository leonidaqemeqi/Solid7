"""Vercel entry point: the FastAPI app of backend/, served as one Python function.

Vercel runs several instances of this function at once, and they share no disk. So the data lives in
one shared Turso database (SOLID7_TURSO_URL and SOLID7_TURSO_TOKEN, Vercel environment variables):
every instance reads and writes the same messages, donations and accounts.
The schema is put there by backend/scripts/turso_push.py, not here: running the migrations at every
start would cost hundreds of requests.

Without SOLID7_TURSO_URL (a preview without the variables) each instance falls back to its own copy of
backend/deploy/demo.sqlite in /tmp, which is wiped when the instance stops.
Sessions are signed with SOLID7_SESSION_SECRET, so a sign-in made on one instance is accepted by all.
"""
import os
import shutil
import sys
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

os.environ.setdefault("SOLID7_DEMO", "1")
os.environ.setdefault("SOLID7_SECURE_COOKIE", "1")
SHARED = bool(os.getenv("SOLID7_TURSO_URL") and os.getenv("SOLID7_TURSO_TOKEN"))
if SHARED:
    os.environ.setdefault("SOLID7_SKIP_MIGRATE", "1")
if not SHARED:
    DB = Path("/tmp/solid7.sqlite")
    if not DB.exists():
        shutil.copyfile(ROOT / "backend" / "deploy" / "demo.sqlite", DB)
    os.environ.setdefault("SOLID7_DB", str(DB))

from app.db.connection import connect  # noqa: E402  (needs the path and environment above)
from app.main import app, migrate  # noqa: E402

if not SHARED:
    with closing(connect()) as db, db:
        migrate(db)  # done here as well: the platform may not run the ASGI startup hook

__all__ = ["app"]
