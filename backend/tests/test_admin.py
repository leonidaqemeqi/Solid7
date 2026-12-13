"""HTTP tests for the administrator back office. Synthetic data only."""
from contextlib import closing
from http.cookiejar import CookieJar
import unittest
from urllib.request import HTTPCookieProcessor, build_opener

from app.db.connection import connect
from scripts.provision_admin import provision
from tests import test_notifications as base

ADMIN = "/api/v1/admin"
PASSWORD = "Local test phrase 2026"


class AdminTests(unittest.TestCase):
    request = base.NotificationTests.request
    add_points = base.NotificationTests.add_points
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    def setUp(self):
        base.NotificationTests.setUp(self)
        with closing(connect()) as db:
            provision(db, "Ada Admin", "ada@example.test", PASSWORD)
            self.admin_id = db.execute("SELECT id FROM accounts WHERE email='ada@example.test'").fetchone()[0]
        self.admin = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call("POST", "/api/v1/auth/login", dict(email="ada@example.test", password=PASSWORD), self.admin)[0], 200)

    def get(self, path):
        return self.call("GET", ADMIN + path, client=self.admin)

    def test_users_roles_and_invitations(self):
        donor_id, donor = self.member("dora", "donor")
        for path in ("/overview", "/users", "/audit", "/data", "/roles", "/invitations"):
            self.assertEqual(self.call("GET", ADMIN + path)[0], 403)  # a coordinator is not an administrator
            self.assertEqual(self.call("GET", ADMIN + path, client=donor)[0], 403)
            self.assertEqual(self.get(path)[0], 200, path)

        overview = self.get("/overview")[1]
        self.assertEqual(overview["users"]["total"], 3)
        self.assertEqual(overview["users"]["by_role"]["donor"]["total"], 1)

        status, page = self.get("/users?q=dora")
        self.assertEqual((status, page["total"], page["items"][0]["email"]), (200, 1, "dora@example.test"))
        self.assertEqual(self.get("/users?role=administrator")[1]["items"][0]["id"], self.admin_id)

        # Suspending closes the sessions at once; reactivating lets the person sign in again.
        status, body = self.call("PATCH", f"{ADMIN}/users/{donor_id}", dict(active=False), self.admin)
        self.assertEqual((status, body["active"]), (200, 0))
        self.assertEqual(self.call("GET", "/api/v1/auth/me", client=donor)[0], 401)
        self.assertEqual(self.call("POST", "/api/v1/auth/login", dict(email="dora@example.test", password=PASSWORD), donor)[0], 401)
        self.call("PATCH", f"{ADMIN}/users/{donor_id}", dict(active=True, role="volunteer", display_name="Dora V."), self.admin)
        detail = self.get(f"/users/{donor_id}")[1]
        self.assertEqual((detail["role"], detail["active"], detail["display_name"]), ("volunteer", 1, "Dora V."))
        with closing(connect()) as db:
            self.assertIsNotNone(db.execute("SELECT 1 FROM volontari WHERE id_volontario=?", (donor_id,)).fetchone())

        # An administrator cannot lock themself out.
        self.assertEqual(self.call("PATCH", f"{ADMIN}/users/{self.admin_id}", dict(active=False), self.admin)[0], 409)
        self.assertEqual(self.call("PATCH", f"{ADMIN}/users/{self.admin_id}", dict(role="donor"), self.admin)[0], 409)
        self.assertEqual(self.call("PUT", f"{ADMIN}/roles/administrator/permissions/users.read", dict(granted=False), self.admin)[0], 409)

        # Coordinators follow points.
        self.add_points()
        coord = self.get("/users?role=coordinator")[1]["items"][0]["id"]
        self.assertEqual(self.call("PUT", f"{ADMIN}/users/{coord}/points", dict(points=[801, 802]), self.admin)[1]["points"], [801, 802])
        self.assertEqual(self.call("PUT", f"{ADMIN}/users/{coord}/points", dict(points=[999]), self.admin)[0], 422)
        self.assertEqual(self.call("PUT", f"{ADMIN}/users/{donor_id}/points", dict(points=[801]), self.admin)[0], 409)

        # Roles: grant then remove a permission.
        self.assertEqual(self.call("PUT", f"{ADMIN}/roles/volunteer/permissions/reports.read", dict(granted=True), self.admin)[0], 200)
        volunteer = next(r for r in self.get("/roles")[1]["roles"] if r["code"] == "volunteer")
        self.assertIn("reports.read", volunteer["permissions"])
        self.call("PUT", f"{ADMIN}/roles/volunteer/permissions/reports.read", dict(granted=False), self.admin)

        # An invitation works once for a coordinator registration, and can be revoked.
        status, invite = self.call("POST", f"{ADMIN}/invitations", None, self.admin)
        self.assertEqual(status, 201)
        newcomer = build_opener(HTTPCookieProcessor(CookieJar()))
        account = dict(email="new@example.test", password=PASSWORD, name="Nina", role="coordinator", invitation=invite["token"])
        self.assertEqual(self.call("POST", "/api/v1/auth/register", account, newcomer)[0], 201)
        second = self.call("POST", f"{ADMIN}/invitations", None, self.admin)[1]
        self.assertEqual(self.call("DELETE", f"{ADMIN}/invitations/{second['id']}", None, self.admin)[0], 204)
        self.assertEqual(self.get("/invitations")[1], [])

        audit = self.get("/audit?action=user")[1]
        self.assertTrue({"user.suspend", "user.activate", "user.role", "user.rename"} <= {i["action"] for i in audit["items"]})
        self.assertEqual(audit["items"][0]["actor"], "Ada Admin")

    def test_data_explorer(self):
        self.add_points()
        tables = {t["name"]: t for t in self.get("/data")[1]}
        self.assertNotIn("auth_migrations", tables)
        self.assertFalse(tables["audit_logs"]["update"] or tables["audit_logs"]["delete"])

        accounts = self.get("/data/accounts")[1]
        self.assertNotIn("password_hash", {c["name"] for c in accounts["columns"]})
        self.assertNotIn("salt", accounts["items"][0])
        self.assertNotIn("token", {c["name"] for c in self.get("/data/sessions")[1]["columns"]})

        points = self.get("/data/punti_ritiro?tri=nome&ordre=asc")[1]
        self.assertEqual([p["nome"] for p in points["items"]], ["Torino Nord", "Torino Sud"])
        fk = next(c for c in self.get("/data/giacenze")[1]["columns"] if c["name"] == "id_punto")["fk"]
        self.assertEqual(fk["table"], "punti_ritiro")
        self.assertEqual(self.get("/data/giacenze?colonne=id_punto&valeur=801")[1]["total"], 2)
        self.assertEqual(self.get("/data/giacenze?q=Frutta")[1]["total"], 1)

        # Create, edit and delete a pickup point; every step is recorded.
        status, row = self.call("POST", f"{ADMIN}/data/punti_ritiro", dict(values=dict(nome="Aurora", quartiere="Aurora", capacita_max_kg="250")), self.admin)
        self.assertEqual((status, row["capacita_max_kg"]), (201, 250))
        self.assertEqual(self.call("POST", f"{ADMIN}/data/punti_ritiro", dict(values=dict(quartiere="X")), self.admin)[0], 422)
        status, row = self.call("PATCH", f"{ADMIN}/data/punti_ritiro/{row['_rowid']}", dict(values=dict(capacita_max_kg="300,5")), self.admin)
        self.assertEqual((status, row["capacita_max_kg"]), (200, 300.5))
        self.assertEqual(self.call("PATCH", f"{ADMIN}/data/punti_ritiro/{row['_rowid']}", dict(values=dict(capacita_max_kg="beaucoup")), self.admin)[0], 422)
        self.assertEqual(self.call("DELETE", f"{ADMIN}/data/punti_ritiro/{row['_rowid']}", None, self.admin)[0], 204)
        # A point with stock cannot be deleted; the database refuses and nothing changes.
        north = next(p for p in points["items"] if p["nome"] == "Torino Nord")
        self.assertEqual(self.call("DELETE", f"{ADMIN}/data/punti_ritiro/{north['_rowid']}", None, self.admin)[0], 409)

        # Protected tables and columns.
        self.assertEqual(self.call("PATCH", f"{ADMIN}/data/audit_logs/1", dict(values=dict(action="x")), self.admin)[0], 403)
        self.assertEqual(self.call("PATCH", f"{ADMIN}/data/accounts/{self.admin_id}", dict(values=dict(email="x@y.z")), self.admin)[0], 403)
        self.assertEqual(self.call("PATCH", f"{ADMIN}/data/volontari/1", dict(values=dict(codice_accesso="x")), self.admin)[0] in (404, 422), True)
        self.assertEqual(self.get("/data/nope")[0], 404)
        self.assertEqual(self.call("POST", f"{ADMIN}/data/punti_ritiro", dict(values=dict(nome="Z")), None)[0], 403)  # coordinator

        changes = self.get("/data/admin_changes")[1]["items"]
        self.assertEqual([c["operation"] for c in changes], ["delete", "update", "create"])
        detail = self.get(f"/changes/{changes[1]['id']}")[1]
        self.assertEqual((detail["before"], detail["after"]), ({"capacita_max_kg": 250}, {"capacita_max_kg": 300.5}))


if __name__ == "__main__":
    unittest.main()
