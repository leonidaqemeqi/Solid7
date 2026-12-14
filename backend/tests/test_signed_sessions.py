"""Signed sessions: on Vercel each server instance has its own database copy, so a session opened on one
instance must still be accepted by another. Simulated by emptying the sessions table. Synthetic data only."""
from contextlib import closing
from unittest.mock import patch
import os
import unittest

from app.db.connection import connect
from tests import test_notifications as base

SECRET = {"SOLID7_SESSION_SECRET": "test-only-secret"}


class SignedSessionTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    @staticmethod
    def other_instance():
        with closing(connect()) as db, db:
            db.execute("DELETE FROM sessions")

    def test_another_instance_accepts_the_signed_session(self):
        with patch.dict(os.environ, SECRET):
            identifier, client = self.member("sami", "donor")
            self.other_instance()
            status, me = self.call("GET", "/api/v1/auth/me", client=client)
            self.assertEqual((status, me["id"]), (200, identifier))

    def test_without_secret_the_session_stays_local(self):
        with patch.dict(os.environ, {"SOLID7_SESSION_SECRET": ""}):
            _, client = self.member("lina", "donor")
            self.other_instance()
            self.assertEqual(self.call("GET", "/api/v1/auth/me", client=client)[0], 401)

    def test_new_password_or_wrong_secret_ends_the_session(self):
        with patch.dict(os.environ, SECRET):
            identifier, client = self.member("pia", "donor")
            with closing(connect()) as db, db:
                db.execute("UPDATE accounts SET password_hash=X'00' WHERE id=?", (identifier,))
            self.other_instance()
            self.assertEqual(self.call("GET", "/api/v1/auth/me", client=client)[0], 401)
            _, client = self.member("rio", "donor")
        self.other_instance()
        with patch.dict(os.environ, {"SOLID7_SESSION_SECRET": "another-secret"}):
            self.assertEqual(self.call("GET", "/api/v1/auth/me", client=client)[0], 401)

    def test_logout_still_works(self):
        with patch.dict(os.environ, SECRET):
            _, client = self.member("ugo", "donor")
            self.assertEqual(self.call("POST", "/api/v1/auth/logout", client=client)[0], 200)
            self.assertEqual(self.call("GET", "/api/v1/auth/me", client=client)[0], 401)


if __name__ == "__main__":
    unittest.main()
