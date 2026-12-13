"""Migration and authorization regressions on isolated SQLite databases."""
from contextlib import closing
from http.cookiejar import CookieJar
from pathlib import Path
import os
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import build_opener, HTTPCookieProcessor

from app.security import auth
from app.db.connection import connect
from scripts.provision_admin import provision
from tests import test_donations as http_tests


class MigrationTests(unittest.TestCase):
    def test_existing_database(self):
        with closing(sqlite3.connect(":memory:")) as db:
            db.execute("PRAGMA foreign_keys=ON")
            db.executescript("""
                CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,role TEXT,salt BLOB,password_hash BLOB);
                CREATE TABLE sessions(token TEXT PRIMARY KEY,account TEXT REFERENCES accounts(id),expires INTEGER NOT NULL);
                CREATE TABLE coordinator_invites(token TEXT PRIMARY KEY,expires INTEGER NOT NULL);
                INSERT INTO accounts VALUES('one','d@example.test','Donor','donor',X'12',X'34');
                INSERT INTO sessions VALUES('session-digest','one',2000000000);
                INSERT INTO coordinator_invites VALUES('invite-digest',2000000000);
            """)
            with db:
                auth.install(db)
            self.assertEqual(db.execute("SELECT id,role,salt,password_hash,active FROM accounts").fetchone(),
                             ("one","donor",b"\x12",b"\x34",1))
            self.assertEqual(db.execute("SELECT * FROM user_roles").fetchone(), ("one","donor"))
            self.assertEqual(db.execute("SELECT * FROM sessions").fetchone(), ("session-digest","one",2000000000))
            self.assertEqual(db.execute("SELECT * FROM coordinator_invites").fetchone(), ("invite-digest",2000000000))
            with db:
                db.execute("DELETE FROM role_permissions WHERE role='donor'")
            with db:
                auth.install(db)
            self.assertFalse(db.execute("SELECT 1 FROM role_permissions WHERE role='donor'").fetchone())
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])


class SecurityTests(unittest.TestCase):
    request = http_tests.DonationApiTests.request

    def test_bootstrap_permissions_and_suspension(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "security.sqlite")}))
        self.url = self.enterContext(http_tests.local_api())
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        credentials = dict(email="operator@example.test", password="Local test phrase 2026")
        base = "/api/v1/auth/"
        self.assertEqual(self.request(base+"register", credentials | dict(name="Test", role="administrator"))[0],422)
        self.assertEqual(self.request("/api/v1/donazioni")[0],401)
        with closing(connect()) as db:
            provision(db,"Operator",**credentials)
            with self.assertRaises(ValueError):
                provision(db,"Second","second@example.test",credentials["password"])
            for sql in ("UPDATE accounts SET active=0", "DELETE FROM accounts",
                        "UPDATE user_roles SET role_id=(SELECT id FROM roles WHERE code='donor')", "DELETE FROM user_roles"):
                with self.assertRaises(sqlite3.IntegrityError), db:
                    db.execute(sql)
            self.assertEqual(db.execute("SELECT action FROM audit_logs").fetchone()[0],"admin.bootstrap")
            code, account = self.request(base+"login",credentials)
            self.assertEqual(code,200)
            self.assertEqual(account["role"],"administrator")
            self.assertEqual(set(account),{"id","name","email","role"})
            self.assertEqual(self.request("/api/v1/donazioni?vista=coordinatore")[0],403)
            donor = credentials | {"email":"donor@example.test"}
            code, account = self.request(base+"register", donor | dict(name="D",role="donor"))
            self.assertEqual(code,201)
            self.assertEqual(self.request("/api/v1/donazioni")[0],200)
            with db:
                db.execute("DELETE FROM role_permissions WHERE role_id=(SELECT id FROM roles WHERE code='donor') AND permission_id=(SELECT id FROM permissions WHERE code='donations.read_own')")
            self.assertEqual(self.request("/api/v1/donazioni")[0],403)
            with db:
                db.execute("UPDATE accounts SET active=0 WHERE id=?", (account["id"],))
            self.assertEqual(self.request(base+"me")[0],401)
            self.assertEqual(self.request(base+"login", donor)[0],401)
            with db:
                db.execute("UPDATE accounts SET active=1 WHERE id=?", (account["id"],))
            self.assertEqual(self.request(base+"me")[0],401)
