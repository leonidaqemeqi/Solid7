"""Versioned SQLite access-control schema. The caller owns commit/rollback."""
import sqlite3

GRANTS = {
    "administrator": (
        "admin.statistics.read", "users.read", "users.update", "users.status",
        "users.assign_role", "roles.read", "roles.permissions.update", "permissions.read",
        "invitations.manage", "audit.read",
    ),
    "coordinator": ("donations.create", "donations.read_own", "donations.read_all", "donations.accept"),
    "donor": ("donations.create", "donations.read_own"),
    "volunteer": (),
}


def migrate(db, *, legacy_admin_id=None):
    # Acquire the writer lock before checking the version, including across worker processes.
    db.execute("BEGIN IMMEDIATE")
    db.execute("CREATE TABLE IF NOT EXISTS auth_migrations(version INTEGER PRIMARY KEY)")
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=1").fetchone():
        return
    db.execute("ALTER TABLE accounts ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))")
    db.execute("CREATE TABLE roles(code TEXT PRIMARY KEY NOT NULL)")
    db.execute("CREATE TABLE permissions(code TEXT PRIMARY KEY NOT NULL)")
    db.execute("""CREATE TABLE user_roles(
        user_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        role TEXT NOT NULL REFERENCES roles(code))""")
    db.execute("""CREATE TABLE role_permissions(
        role TEXT NOT NULL REFERENCES roles(code), permission TEXT NOT NULL REFERENCES permissions(code),
        PRIMARY KEY(role,permission))""")
    db.execute("""CREATE TABLE audit_logs(
        id INTEGER PRIMARY KEY, occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        actor_id TEXT, action TEXT NOT NULL, target_id TEXT NOT NULL)""")
    for role, grants in GRANTS.items():
        db.execute("INSERT INTO roles VALUES (?)", (role,))
        for permission in grants:
            db.execute("INSERT OR IGNORE INTO permissions VALUES (?)", (permission,))
            db.execute("INSERT INTO role_permissions VALUES (?,?)", (role, permission))
    if legacy_admin_id is not None:
        changed = db.execute("UPDATE accounts SET role='administrator' WHERE id=? AND role='admin'",(legacy_admin_id,))
        if changed.rowcount != 1:
            raise ValueError("Selected legacy account is not an admin alias.")
        db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(NULL,'migration.admin_alias',?)",(legacy_admin_id,))
    db.execute("INSERT INTO user_roles SELECT id,role FROM accounts")
    db.execute("""CREATE TRIGGER account_role_insert AFTER INSERT ON accounts BEGIN
        INSERT INTO user_roles VALUES(NEW.id,NEW.role); END""")
    db.execute("""CREATE TRIGGER mirror_role AFTER UPDATE OF role ON user_roles BEGIN
        UPDATE accounts SET role=NEW.role WHERE id=NEW.user_id; END""")
    db.execute("""CREATE TRIGGER protect_role_mirror BEFORE UPDATE OF role ON accounts
        WHEN NEW.role IS NOT (SELECT role FROM user_roles WHERE user_id=OLD.id)
        BEGIN SELECT RAISE(ABORT,'Update user_roles to assign a role'); END""")
    db.execute("""CREATE TRIGGER revoke_suspended_sessions AFTER UPDATE OF active ON accounts
        WHEN NEW.active=0 BEGIN DELETE FROM sessions WHERE account=NEW.id; END""")
    # Role assignment changes use UPDATE, keeping one membership per surviving account.
    db.execute("""CREATE TRIGGER keep_membership BEFORE DELETE ON user_roles
        WHEN EXISTS(SELECT 1 FROM accounts WHERE id=OLD.user_id)
        BEGIN SELECT RAISE(ABORT,'Account requires a role'); END""")
    db.execute("""CREATE TRIGGER fixed_membership_owner BEFORE UPDATE OF user_id ON user_roles
        WHEN NEW.user_id<>OLD.user_id BEGIN SELECT RAISE(ABORT,'Immutable membership owner'); END""")
    last = """OLD.role='administrator' AND OLD.active=1 AND NOT EXISTS
        (SELECT 1 FROM accounts WHERE id<>OLD.id AND active=1 AND role='administrator')"""
    for event, condition, name in [
        ("DELETE", last, "delete"),
        ("UPDATE OF active,role", last + " AND (NEW.active=0 OR NEW.role<>'administrator')", "update"),
    ]:
        db.execute(f"""CREATE TRIGGER keep_last_admin_{name} BEFORE {event} ON accounts WHEN {condition}
            BEGIN SELECT RAISE(ABORT,'Cannot remove the final active administrator'); END""")
    db.execute("INSERT INTO auth_migrations VALUES(1)")


def require_permission(account, permission):
    from fastapi import HTTPException
    if permission not in account["permissions"]:
        raise HTTPException(403, "Permission insuffisante.")
