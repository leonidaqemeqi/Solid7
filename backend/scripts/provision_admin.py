"""Provision the first administrator from a trusted backend terminal."""
from contextlib import closing
from getpass import getpass
import secrets
import sys
from app.db.numeric_ids import allocate_account

from pydantic import ValidationError

from app.security.auth import Login, password_hash
from app.db.connection import connect


def provision(db, name, email, password):
    name = name.strip()
    if not 1 <= len(name) <= 80 or not 12 <= len(password) <= 128:
        raise ValueError("Provide a name (1–80 characters) and a password (12–128 characters).")
    try:
        credentials = Login(email=email.strip().casefold(), password=password)
    except ValidationError:
        raise ValueError("Invalid email or password format.") from None
    salt = secrets.token_bytes(16)
    hashed = password_hash(password, salt)
    with db:
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='auth_migrations'").fetchone():
            raise ValueError("Start the updated API once to migrate this database first.")
        if db.execute("SELECT 1 FROM user_roles u JOIN roles r ON r.id=u.role_id WHERE r.code='administrator'").fetchone():
            raise ValueError("An administrator already exists.")
        if db.execute("SELECT 1 FROM accounts WHERE email=?", (credentials.email,)).fetchone():
            raise ValueError("Choose an unused email. Existing accounts cannot be promoted here.")
        identifier = allocate_account(db)
        db.execute("""INSERT INTO accounts(id,email,name,role,salt,password_hash)
            VALUES(?,?,?,'administrator',?,?)""", (identifier, credentials.email, name, salt, hashed))
        db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(NULL,'admin.bootstrap',?)",
                   (identifier,))


if __name__ == "__main__":
    if not sys.stdin.isatty():
        sys.exit("Run this command interactively in a trusted terminal.")
    name = input("Name: ")
    email = input("Email: ")
    password = getpass("Password: ")
    if password != getpass("Confirm password: "):
        sys.exit("Passwords do not match.")
    try:
        with closing(connect()) as db:
            provision(db, name, email, password)
    except ValueError as exc:
        sys.exit(str(exc))
    print("Administrator provisioned.")
