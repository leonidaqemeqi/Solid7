"""Vercel entry point: the FastAPI app of backend/, served as one Python function.

Vercel's file system is read-only except /tmp, and /tmp is wiped whenever a new instance starts.
So each instance copies the bundled database (backend/deploy/demo.sqlite, a copy of the local one)
to /tmp and runs the migrations there. Changes made on the live site stay on the instance that made
them and last until it stops: it is a demo, not a place to keep real data.
Sessions are signed with SOLID7_SESSION_SECRET (a Vercel environment variable), so a sign-in made on
one instance is accepted by all the others.
"""
import os
import shutil
import sys
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

DB = Path("/tmp/solid7.sqlite")
if not DB.exists():
    shutil.copyfile(ROOT / "backend" / "deploy" / "demo.sqlite", DB)
os.environ.setdefault("SOLID7_DB", str(DB))
os.environ.setdefault("SOLID7_DEMO", "1")
os.environ.setdefault("SOLID7_SECURE_COOKIE", "1")

from app.db.connection import connect  # noqa: E402  (needs the path and environment above)
from app.main import app, migrate  # noqa: E402

with closing(connect()) as db, db:
    migrate(db)  # done here as well: the platform may not run the ASGI startup hook

__all__ = ["app"]
