"""HTTP tests for the coordinator roster and shift planning. Synthetic data only."""
from contextlib import closing
from datetime import timedelta
from http.cookiejar import CookieJar
import json
import unittest
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

from app.db.connection import connect
from tests import test_pickup_points as base
from app.core.clock import turin_today

SHIFTS = "/api/v1/turni"


class VolunteerPlanningTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp
    add_points = base.PickupPointTests.add_points

    def call(self, method, path, payload=None, client=None):
        req = Request(self.url + path, method=method, data=json.dumps(payload if payload is not None else {}).encode(),
                      headers={"Content-Type": "application/json"})
        try:
            response = (client or self.client).open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, json.load(response)

    def volunteer(self, name):
        """Register a volunteer with its own session, keeping the coordinator signed in on self.client."""
        client = build_opener(HTTPCookieProcessor(CookieJar()))
        status, _ = self.call("POST", "/api/v1/auth/register", dict(name=name, role="volunteer", email=name + "@example.test",
                                                                     password="Local test phrase 2026"), client)
        self.assertEqual(status, 201)
        with closing(connect()) as db:
            return db.execute("SELECT id FROM accounts WHERE email=?", (name + "@example.test",)).fetchone()[0], client

    def test_plan_assign_complete_and_cancel(self):
        self.add_points()
        today, tomorrow = turin_today(), turin_today() + timedelta(days=1)
        anna, anna_client = self.volunteer("anna")
        self.assertEqual(self.call("GET", SHIFTS, client=anna_client)[0], 403)  # volunteers use their own missions API

        shift = dict(id_punto=801, data_turno=tomorrow.isoformat(), fascia_oraria="09:00-12:30", mansione=" Tri des produits ")
        status, open_shift = self.call("POST", SHIFTS, shift)
        self.assertEqual(status, 201)
        self.assertEqual((open_shift["stato"], open_shift["ore_durata"], open_shift["fascia_oraria"], open_shift["mansione"]),
                         ("SCOPERTO", 3.5, "09:00–12:30", "Tri des produits"))
        # The new open shift is offered to volunteers.
        self.assertIn(open_shift["id_turno"], [m["id"] for m in self.call("GET", "/api/v1/volunteer/missions", client=anna_client)[1]])

        for body in (shift | dict(fascia_oraria="12:00-09:00"), shift | dict(fascia_oraria="9h"),
                     shift | dict(data_turno=(today - timedelta(days=1)).isoformat()), shift | dict(id_punto=999),
                     shift | dict(id_volontario=4242), shift | dict(mansione="  ")):
            with self.subTest(body=body):
                self.assertEqual(self.call("POST", SHIFTS, body)[0], 422)

        key = open_shift["id_turno"]
        status, covered = self.call("PATCH", f"{SHIFTS}/{key}/assegna", dict(id_volontario=anna))
        self.assertEqual((status, covered["stato"], covered["volontario"]), (200, "COPERTO", "anna"))
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/{key}/assegna", dict(id_volontario=anna))[0], 200)  # repeat-safe
        bruno, _ = self.volunteer("bruno")
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/{key}/assegna", dict(id_volontario=bruno))[0], 409)
        # Same volunteer, same date and slot: refused.
        self.assertEqual(self.call("POST", SHIFTS, shift | dict(id_volontario=anna, id_punto=802))[0], 409)
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/{key}/completa", {})[0], 409)  # not yet happened

        status, today_shift = self.call("POST", SHIFTS, dict(id_punto=802, data_turno=today.isoformat(), fascia_oraria="14:00–17:00",
                                                            mansione="Distribution", id_volontario=anna))
        self.assertEqual((status, today_shift["stato"]), (201, "COPERTO"))
        status, done = self.call("PATCH", f"{SHIFTS}/{today_shift['id_turno']}/completa", dict(ore=2.5))
        self.assertEqual((status, done["stato"], done["ore_verificate"]), (200, "COMPLETATO", 2.5))
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/{today_shift['id_turno']}/completa", {})[1]["ore_verificate"], 2.5)
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/{today_shift['id_turno']}/annulla")[0], 409)
        # The volunteer's own dashboard counts the verified hours.
        board = self.call("GET", "/api/v1/volunteer/dashboard", client=anna_client)[1]
        self.assertEqual((board["completed"], board["verified_hours"]), (1, 2.5))

        status, cancelled = self.call("PATCH", f"{SHIFTS}/{key}/annulla")
        self.assertEqual((status, cancelled["stato"], cancelled["id_volontario"]), (200, "ANNULLATO", None))
        self.assertEqual(self.call("PATCH", f"{SHIFTS}/999999/annulla")[0], 404)

        status, roster = self.request("/api/v1/coordinatore/volontari")
        self.assertEqual(status, 200)
        row = next(v for v in roster if v["id_volontario"] == anna)
        self.assertEqual((row["turni_completati"], row["ore_verificate"], row["turni_futuri"]), (1, 2.5, 0))
        self.assertEqual([v["nome"] for v in roster], ["anna", "bruno"])

        status, rows = self.request(f"{SHIFTS}?id_punto=802")
        self.assertEqual((status, [r["stato"] for r in rows]), (200, ["COMPLETATO"]))
        self.assertEqual(self.request(f"{SHIFTS}?stato=ANNULLATO")[1][0]["id_turno"], key)
        self.assertEqual(self.request(f"{SHIFTS}?dal=2026-01-01&al=2025-01-01")[0], 422)
        with closing(connect()) as db:
            actions = [r[0] for r in db.execute("SELECT action FROM audit_logs WHERE action LIKE 'shift.%' ORDER BY rowid")]
        self.assertEqual(actions, ["shift.create", "shift.assign", "shift.create", "shift.complete", "shift.cancel"])


if __name__ == "__main__":
    unittest.main()
