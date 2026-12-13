"""Checklist task 07: Espace démo sign-in. Synthetic data only."""
from contextlib import closing
from unittest.mock import patch
import os
import unittest

from app.db.connection import connect
from tests import test_notifications as base


class DemoAccessTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    def demo_account(self, name, role, email):
        identifier, _ = self.member(name, role)
        with closing(connect()) as db, db:
            db.execute("UPDATE accounts SET email=? WHERE id=?", (email, identifier))
        return identifier

    def test_disabled_by_default(self):
        with patch.dict(os.environ, {"SOLID7_DEMO": "0"}):
            self.assertEqual(self.call("GET", "/api/v1/demo")[1], {"enabled": False, "roles": []})
            self.assertEqual(self.call("POST", "/api/v1/demo/donor")[0], 404)

    def test_each_role_opens_its_own_session(self):
        donor = self.demo_account("dina", "donor", "dina@bubby.test")
        volunteer = self.demo_account("vito", "volunteer", "vito@bubby.test")
        self.member("real", "donor")  # not on the demo domain: never offered
        with patch.dict(os.environ, {"SOLID7_DEMO": "1"}):
            listed = self.call("GET", "/api/v1/demo")[1]
            self.assertTrue(listed["enabled"])
            self.assertEqual({r["role"] for r in listed["roles"]}, {"donor", "volunteer"})
            self.assertNotIn("email", listed["roles"][0])
            for role, expected in (("donor", donor), ("volunteer", volunteer)):
                _, client = self.member(f"visitor-{role}", "donor")
                status, body = self.call("POST", f"/api/v1/demo/{role}", None, client)
                self.assertEqual(status, 200)
                me = self.call("GET", "/api/v1/auth/me", client=client)[1]
                self.assertEqual((me["id"], me["role"]), (expected, role))
            self.assertEqual(self.call("POST", "/api/v1/demo/administrator")[0], 404)
            self.assertEqual(self.call("POST", "/api/v1/demo/coordinator")[0], 409)


if __name__ == "__main__":
    unittest.main()
