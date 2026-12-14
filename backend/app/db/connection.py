"""One short-lived database connection per unit of work, with foreign keys enforced.

Local SQLite file by default; the shared Turso database when SOLID7_TURSO_URL is set (Vercel)."""
import sqlite3

from app.core import config
from app.core.config import database_path


def connect():
    remote = config.turso()
    if remote:
        from app.db import turso
        db = turso.connect(*remote)
    else:
        db = sqlite3.connect(database_path())
        db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db
