"""Build an app database from the data team's cleaned files (data-ai-engine/processed_data).

The rows are loaded by the data team's own loader (database/popola_db.py), then the app's
startup migrations run on them, exactly as on any database. Collected donations are recorded as
accepted on their reception day and completed shifts as verified hours. Finally one sign-in account is
attached to each historic donor and volunteer, plus one coordinator for every point, all on the
@bubby.test demo domain with the same password (SEED_PASSWORD, or asked on the terminal).

From backend/:
    python -m scripts.import_clean_data                   # writes backend/clean.sqlite
    python -m scripts.import_clean_data --db other.sqlite --replace
Then start the API on it:  SOLID7_DB=clean.sqlite python -m uvicorn app.main:app
"""
import argparse
from contextlib import closing
from getpass import getpass
import importlib.util
import os
from pathlib import Path
import re
import secrets
import sqlite3
import sys

from app.core.config import BACKEND_DIR, REPO_ROOT
from app.db import schema
from app.db.numeric_ids import allocate_account
from app.main import migrate
from app.security.auth import password_hash

DOMAIN = "bubby.test"
LOADER = REPO_ROOT / "database" / "popola_db.py"
INDIVIDUAL = {"", "Privato"}  # every other donor type (GDO, Forno, Farmacia...) is a business


def _loader():
    spec = importlib.util.spec_from_file_location("popola_db", LOADER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _slug(text):
    return re.sub(r"[^a-z0-9]+", ".", text.lower()).strip(".")


def _account(db, uid, email, name, role, password):
    salt = secrets.token_bytes(16)
    db.execute("INSERT INTO accounts(id,email,name,role,salt,password_hash) VALUES (?,?,?,?,?,?)",
               (uid, email, name, role, salt, password_hash(password, salt)))


def build(path, password):
    """Create `path` from the cleaned files. Returns the row counts of the main tables."""
    if len(password) < 12:
        raise ValueError("Use a demo password of at least 12 characters.")
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    with closing(db):
        db.execute("PRAGMA foreign_keys=ON")
        schema.create_if_empty(db)
        _loader().populate(db)
        db.commit()
        # Original codes (VOL_105, DON_06...), in the order the ID migration will number them.
        volunteer_codes = [r[0] for r in db.execute("SELECT id_volontario FROM volontari ORDER BY rowid")]
        donor_codes = [r[0] for r in db.execute("SELECT id_donatore FROM donatori ORDER BY rowid")]
        with db:
            migrate(db)
        with db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("INSERT INTO fixture_keys VALUES('seed','clean-data-v1',0)")
            donors = db.execute("SELECT id_donatore, nome_donatore, tipologia_donatore FROM donatori ORDER BY rowid").fetchall()
            for code, row in zip(donor_codes, donors):
                _account(db, row[0], f"{_slug(code)}@{DOMAIN}", row[1], "donor", password)
                corporate = (row[2] or "") not in INDIVIDUAL
                db.execute("INSERT INTO donor_details VALUES(?,?,?)",
                           (row[0], "corporate" if corporate else "individual", row[1] if corporate else ""))
            volunteers = [r[0] for r in db.execute("SELECT id_volontario FROM volontari ORDER BY rowid")]
            for code, uid in zip(volunteer_codes, volunteers):
                _account(db, uid, f"{_slug(code)}@{DOMAIN}", f"Bénévole {code}", "volunteer", password)
            coordinator = allocate_account(db)
            _account(db, coordinator, f"coordination@{DOMAIN}", "Coordination Buby", "coordinator", password)
            db.execute("INSERT INTO coordinator_points SELECT ?, id_punto FROM punti_ritiro", (coordinator,))
            # History in the app's terms: a collected donation was accepted on the day it was received,
            # and a completed shift counts its hours as verified by the coordination.
            db.execute("""INSERT INTO donazioni_accettate(id_donazione, accettata_il)
                SELECT id_donazione, data_ricezione FROM donazioni WHERE stato IN ('RITIRATA_STOCCATA','DISTRIBUITA')""")
            db.execute("""INSERT INTO volunteer_attendance(shift_id, hours, verified_by, verified_at)
                SELECT id_turno, ore_durata, ?, data_turno FROM turni
                WHERE stato='COMPLETATO' AND id_volontario IS NOT NULL""", (coordinator,))
        if list(db.execute("PRAGMA foreign_key_check")):
            raise RuntimeError("Invalid references after import")
        tables = ("punti_ritiro", "donatori", "volontari", "beneficiari", "giacenze", "donazioni",
                  "distribuzioni", "turni", "email_donatori", "messaggi_volontari", "note_operatori", "accounts")
        return {t: db.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in tables}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--db", default=str(BACKEND_DIR / "clean.sqlite"), help="database file to create")
    parser.add_argument("--replace", action="store_true", help="overwrite the file if it exists")
    args = parser.parse_args(argv)
    target = Path(args.db).resolve()
    if target.exists() and not args.replace:
        sys.exit(f"{target} already exists. Add --replace to rebuild it.")
    password = os.environ.get("SEED_PASSWORD") or getpass("Demo password for every imported account: ")
    partial = target.with_name(target.name + ".partial")
    partial.unlink(missing_ok=True)
    try:
        counts = build(partial, password)
    except BaseException:
        partial.unlink(missing_ok=True)
        raise
    partial.replace(target)
    print(f"Created {target}")
    for table, count in counts.items():
        print(f"  {table:<20} {count}")


if __name__ == "__main__":
    main()
