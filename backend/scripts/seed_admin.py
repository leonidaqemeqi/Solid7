"""Add a demo administrator to a local database: admin@bubby.test, with SEED_PASSWORD (or a prompt).

Unlike scripts/provision_admin.py, this works when administrators already exist. For demo databases only.
"""
from contextlib import closing
from getpass import getpass
import os
import secrets

from app.security.auth import password_hash
from app.db.connection import connect
from app.db.numeric_ids import allocate_account

EMAIL = "admin@bubby.test"

if __name__ == "__main__":
    password = os.getenv("SEED_PASSWORD") or getpass("Mot de passe de démonstration : ")
    if len(password) < 12:
        raise SystemExit("Le mot de passe doit contenir au moins 12 caractères.")
    with closing(connect()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM accounts WHERE email=?", (EMAIL,)).fetchone():
            raise SystemExit(f"{EMAIL} existe déjà.")
        salt = secrets.token_bytes(16)
        identifier = allocate_account(db)
        db.execute("INSERT INTO accounts(id,email,name,role,salt,password_hash) VALUES (?,?,?,'administrator',?,?)",
                   (identifier, EMAIL, "Alessia Admin", salt, password_hash(password, salt)))
        db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(NULL,'admin.bootstrap',?)", (identifier,))
    print(f"{EMAIL} créé (nº {identifier}).")
