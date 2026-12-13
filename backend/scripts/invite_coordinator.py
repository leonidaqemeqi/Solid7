"""Run locally as an operator to issue one coordinator registration invitation."""
import secrets
import time
import sys
from contextlib import closing
from app.security.auth import digest
from app.db.connection import connect

if __name__ == "__main__":
    if not sys.stdout.isatty():
        sys.exit("Use an interactive terminal so the invitation cannot be redirected to a log.")
    token = secrets.token_urlsafe(32)
    with closing(connect()) as db, db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE name='auth_migrations'").fetchone():
            raise SystemExit("Start the API once to initialize accounts before issuing an invitation.")
        db.execute("INSERT INTO coordinator_invites(token,expires) VALUES (?,?)",(digest(token),int(time.time())+86400))
        db.execute("INSERT INTO audit_logs(actor_id,action,target_id) SELECT NULL,'invitation.issue',id FROM roles WHERE code='coordinator'")
    print(token)
