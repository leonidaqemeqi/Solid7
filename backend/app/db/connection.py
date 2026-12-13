"""One short-lived SQLite connection per unit of work, with foreign keys enforced."""
import sqlite3

from app.core.config import database_path


def connect():
    db = sqlite3.connect(database_path())
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db
