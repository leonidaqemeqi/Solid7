"""Creates the base schema (database/buby_solidale.sql) on an empty database."""
from app.core.config import SCHEMA_FILE


def create_if_empty(db):
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table'").fetchone():
        return
    schema = SCHEMA_FILE.read_text(encoding="utf-8-sig")
    db.executescript("BEGIN;\n" + schema + "\nCOMMIT;")
