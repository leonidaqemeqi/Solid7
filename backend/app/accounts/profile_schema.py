"""Profile schema v2, executed inside the RBAC migration transaction."""
def migrate(db):
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=2").fetchone():
        return
    db.execute("""CREATE TABLE profiles(
        account_id TEXT PRIMARY KEY NOT NULL REFERENCES accounts(id),
        display_name TEXT NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 80),
        first_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '',
        biography TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '',
        avatar TEXT CHECK(avatar IN ('forest','seedling','harvest')),
        reminder_emails INTEGER NOT NULL DEFAULT 0 CHECK(reminder_emails IN (0,1)),
        joined_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT REFERENCES accounts(id), updated_by TEXT REFERENCES accounts(id))""")
    db.execute("INSERT INTO profiles(account_id,display_name) SELECT id,name FROM accounts")
    db.execute("""CREATE TRIGGER init_profile AFTER INSERT ON accounts BEGIN
        INSERT INTO profiles(account_id,display_name,joined_at,created_by,updated_by)
        VALUES(NEW.id,NEW.name,CURRENT_TIMESTAMP,NEW.id,NEW.id); END""")
    db.execute("""CREATE TABLE donor_details(account_id TEXT PRIMARY KEY NOT NULL REFERENCES profiles(account_id),
        kind TEXT NOT NULL CHECK(kind IN ('individual','corporate')), company_name TEXT NOT NULL DEFAULT '',
        CHECK((kind='individual' AND company_name='') OR (kind='corporate' AND length(trim(company_name))>0)))""")
    db.execute("""CREATE TABLE volunteer_days(account_id TEXT NOT NULL REFERENCES profiles(account_id),
        weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7), PRIMARY KEY(account_id,weekday))""")
    db.execute("""CREATE TABLE coordinator_points(account_id TEXT NOT NULL REFERENCES profiles(account_id),
        point_id TEXT NOT NULL REFERENCES punti_ritiro(id_punto), PRIMARY KEY(account_id,point_id))""")
    db.execute("CREATE INDEX coordinator_points_point ON coordinator_points(point_id)")
    for permission in ('profile.read','profile.edit'):
        db.execute("INSERT INTO permissions VALUES(?)",(permission,))
        db.execute("INSERT INTO role_permissions SELECT code,? FROM roles",(permission,))
    for op in ('DELETE','UPDATE'):
        db.execute(f"""CREATE TRIGGER immutable_audit_{op} BEFORE {op} ON audit_logs
                    BEGIN SELECT RAISE(ABORT,'Immutable audit event'); END""")
    db.execute("INSERT INTO auth_migrations VALUES(2)")
