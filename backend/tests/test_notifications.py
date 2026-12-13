"""HTTP tests for in-app notifications across the donation and volunteer workflows. Synthetic data only."""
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

INBOX = "/api/v1/notifications"


class NotificationTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp
    add_points = base.PickupPointTests.add_points
    assign = base.PickupPointTests.assign
    def call(self, method, path, payload=None, client=None):
        req = Request(self.url + path, method=method, data=json.dumps(payload if payload is not None else {}).encode(),
                      headers={"Content-Type": "application/json"})
        try:
            response = (client or self.client).open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None

    def member(self, name, role):
        client = build_opener(HTTPCookieProcessor(CookieJar()))
        status, _ = self.call("POST", "/api/v1/auth/register", dict(name=name, role=role, email=name + "@example.test",
                                                                     password="Local test phrase 2026"), client)
        self.assertEqual(status, 201)
        with closing(connect()) as db:
            return db.execute("SELECT id FROM accounts WHERE email=?", (name + "@example.test",)).fetchone()[0], client

    def titles(self, client=None):
        status, inbox = self.call("GET", INBOX, client=client)
        self.assertEqual(status, 200)
        return [n["title"] for n in inbox["items"]]

    def test_donation_journey_and_stock_alert(self):
        self.add_points()
        _, donor = self.member("dora", "donor")
        status, created = self.call("POST", "/api/v1/donazioni", self.offer | dict(quantita_kg=12), donor)
        self.assertEqual(status, 201)
        offer = created["id_donazione"]
        self.assertEqual(self.titles(), ["Nouvelle offre de don"])
        self.assertEqual(self.titles(donor), [])  # nobody hears about their own action

        self.assertEqual(self.request(f"/api/v1/donazioni/{offer}/accetta", {})[0], 200)
        self.assertEqual(self.assign(offer, 802)[0], 200)
        self.assertEqual(self.call("POST", f"/api/v1/donazioni/{offer}/ritira")[0], 200)
        status, inbox = self.call("GET", INBOX, client=donor)
        self.assertEqual([n["title"] for n in inbox["items"]],
                         ["Votre don est arrivé", "Point de dépôt choisi", "Votre don a été accepté"])
        self.assertEqual(inbox["unread"], 3)
        self.assertIn("Pasta demo (12 kg)", inbox["items"][1]["body"])
        self.assertIn("Torino Sud", inbox["items"][1]["body"])
        self.assertEqual(inbox["items"][0]["link"], f"/donor/donations/{offer}")

        # Fruit at Torino Nord: 45 kg for a 20 kg threshold; giving 30 kg leaves a shortage.
        body = dict(id_punto=801, nuovo_beneficiario=dict(componenti_nucleo=2),
                    righe=[dict(categoria="Frutta e Verdura", kg_distribuiti=30)])
        self.assertEqual(self.call("POST", "/api/v1/distribuzioni", body)[0], 201)
        status, inbox = self.call("GET", INBOX)
        alert = inbox["items"][0]
        self.assertEqual((alert["title"], alert["kind"], alert["link"]),
                         ("Stock bas : Fruits et légumes", "stock.carenza", "/coordinator/stocks"))
        self.assertIn("Torino Nord : 15 kg pour un seuil de 20 kg", alert["body"])
        # Already in shortage: a second distribution does not repeat the alert.
        body["righe"][0]["kg_distribuiti"] = 5
        self.call("POST", "/api/v1/distribuzioni", body)
        self.assertEqual(self.titles().count("Stock bas : Fruits et légumes"), 1)

        # Reading: one, then all; another member's notification cannot be touched.
        first = inbox["items"][0]["id"]
        self.assertEqual(self.call("POST", f"{INBOX}/{first}/read", client=donor)[0], 404)
        self.assertEqual(self.call("POST", f"{INBOX}/{first}/read")[0], 204)
        # Offer, Torino Sud pasta (12 kg collected for the default 50 kg threshold), Torino Nord fruit.
        self.assertEqual(self.titles(), ["Stock bas : Fruits et légumes", "Stock bas : Pâtes et céréales", "Nouvelle offre de don"])
        self.assertEqual(self.call("GET", f"{INBOX}/count")[1]["unread"], 2)
        self.assertEqual(self.call("POST", f"{INBOX}/read-all")[1], {"updated": 2})
        status, inbox = self.call("GET", f"{INBOX}?limit=1")
        self.assertEqual((inbox["unread"], inbox["more"], inbox["items"][0]["read"]), (0, True, True))

    def test_shift_journey(self):
        self.add_points()
        anna, client = self.member("anna", "volunteer")
        later = turin_today() + timedelta(days=4)
        status, shift = self.call("POST", "/api/v1/turni", dict(id_punto=801, data_turno=later.isoformat(),
                                                                fascia_oraria="09:00-12:00", mansione="Tri des produits"))
        self.assertEqual(status, 201)
        self.assertEqual(self.titles(client), ["Nouvelle mission disponible"])

        self.assertEqual(self.call("POST", f"/api/v1/volunteer/missions/{shift['id_turno']}/booking", client=client)[0], 201)
        self.assertEqual(self.titles()[0], "anna s’est inscrit·e")
        req_status = self.call("POST", f"/api/v1/volunteer/bookings/{shift['id_turno']}/cancel", client=client)
        self.assertEqual(req_status[0], 204)
        self.assertEqual(self.titles()[0], "anna s’est désinscrit·e")

        self.assertEqual(self.call("PATCH", f"/api/v1/turni/{shift['id_turno']}/assegna", dict(id_volontario=anna))[0], 200)
        self.assertEqual(self.call("PATCH", f"/api/v1/turni/{shift['id_turno']}/annulla")[0], 200)
        self.assertEqual(self.titles(client)[:2], ["Mission annulée", "Une mission vous est confiée"])

        status, today = self.call("POST", "/api/v1/turni", dict(id_punto=802, data_turno=turin_today().isoformat(),
                                                                fascia_oraria="06:00-09:00", mansione="Collecte",
                                                                id_volontario=anna))
        self.assertEqual(self.call("PATCH", f"/api/v1/turni/{today['id_turno']}/completa", dict(ore=2.5))[0], 200)
        status, inbox = self.call("GET", INBOX, client=client)
        self.assertEqual(inbox["items"][0]["title"], "Heures validées")
        self.assertIn("2,5 h validées pour Collecte", inbox["items"][0]["body"])
        self.assertEqual(inbox["items"][0]["link"], "/volunteer/impact")


if __name__ == "__main__":
    unittest.main()


class AdministratorNotificationTests(unittest.TestCase):
    """The administrator follows the platform: new offers, expired offers and new accounts."""
    request = base.PickupPointTests.request
    call = NotificationTests.call
    member = NotificationTests.member
    titles = NotificationTests.titles

    def setUp(self):
        base.PickupPointTests.setUp(self)   # a coordinator, signed in as self.client
        from scripts.provision_admin import provision
        with closing(connect()) as db:
            provision(db, "Ada Admin", "ada@example.test", "Local test phrase 2026")
        self.admin = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call("POST", "/api/v1/auth/login",
                                   dict(email="ada@example.test", password="Local test phrase 2026"), self.admin)[0], 200)

    def test_new_accounts_and_offers_reach_the_administrator(self):
        _, donor = self.member("dora", "donor")
        self.member("vito", "volunteer")
        self.assertEqual(self.call("POST", "/api/v1/donazioni", self.offer, donor)[0], 201)
        status, inbox = self.call("GET", INBOX, client=self.admin)
        self.assertEqual([(n["kind"], n["link"]) for n in inbox["items"]],
                         [("donation.offered", "/admin/gestion/dons"), ("account.created", "/admin/users"),
                          ("account.created", "/admin/users")])
        self.assertIn("vito vient de créer un compte bénévole", inbox["items"][1]["body"])
        # Coordinators hear about new volunteers (people to plan) and offers, not about every donor account.
        self.assertEqual(self.titles(), ["Nouvelle offre de don", "Nouveau bénévole"])
        self.assertEqual(self.titles(donor), [])

    def test_count_gives_the_newest_unread_id(self):
        self.member("dora", "donor")
        status, count = self.call("GET", f"{INBOX}/count", client=self.admin)
        with closing(connect()) as db:
            newest = db.execute("SELECT MAX(id) FROM notifications").fetchone()[0]
        self.assertEqual((status, count), (200, {"unread": 1, "latest": newest}))
        self.call("POST", f"{INBOX}/read-all", client=self.admin)
        self.assertEqual(self.call("GET", f"{INBOX}/count", client=self.admin)[1], {"unread": 0, "latest": 0})
