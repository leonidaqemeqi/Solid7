"""HTTP tests for a donation's journey down to the families. Synthetic data only."""
import unittest

from tests import test_notifications as base


class JourneyTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    add_points = base.NotificationTests.add_points
    assign = base.NotificationTests.assign
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    def give(self, donor, kg):
        status, created = self.call("POST", "/api/v1/donazioni", self.offer | dict(quantita_kg=kg), donor)
        self.assertEqual(status, 201)
        return created["id_donazione"]

    def collect(self, offer):
        self.assertEqual(self.request(f"/api/v1/donazioni/{offer}/accetta", {})[0], 200)
        self.assertEqual(self.assign(offer, 802)[0], 200)
        self.assertEqual(self.call("POST", f"/api/v1/donazioni/{offer}/ritira")[0], 200)

    def distribute(self, kg, people):
        body = dict(id_punto=802, nuovo_beneficiario=dict(componenti_nucleo=people, quartiere_residenza="Lingotto"),
                    righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=kg)])
        self.assertEqual(self.call("POST", "/api/v1/distribuzioni", body)[0], 201)

    def journey(self, offer, client=None):
        return self.call("GET", f"/api/v1/donazioni/{offer}/percorso", client=client)

    def test_offer_to_families_first_in_first_out(self):
        self.add_points()
        _, donor = self.member("dora", "donor")
        first = self.give(donor, 20)

        status, j = self.journey(first, donor)
        self.assertEqual(status, 200)
        self.assertEqual([(s["key"], s["state"]) for s in j["steps"]],
                         [("offered", "done"), ("accepted", "current"), ("assigned", "todo"), ("collected", "todo"),
                          ("distributed", "todo")])

        self.collect(first)
        self.distribute(8, 3)
        self.distribute(5, 2)
        status, j = self.journey(first, donor)
        self.assertEqual([s["state"] for s in j["steps"]], ["done", "done", "done", "done", "current"])
        self.assertTrue(j["steps"][4]["partial"])
        accepted = j["steps"][1]
        self.assertEqual((accepted["by"], accepted["approx"]), ("Test", False))
        self.assertEqual(j["punto"], {"nome": "Torino Sud", "quartiere": "Lingotto"})
        self.assertEqual(j["impatto"], dict(kg_distribuiti=13, kg_in_stock=7, kg_perdus=0, famiglie=2, persone=5, pasti=26))
        self.assertEqual([(r["kg"], r["persone"], r["quartiere"]) for r in j["distribuzioni"]], [(8, 3, "Lingotto"), (5, 2, "Lingotto")])
        self.assertNotIn("famiglia", j["distribuzioni"][0])  # no household identifier leaves the server

        # A newer donation waits until the older stock is used: 9 kg = 7 from the first, 2 from the second.
        second = self.give(donor, 10)
        self.collect(second)
        self.distribute(9, 4)
        first_j, second_j = self.journey(first, donor)[1], self.journey(second, donor)[1]
        self.assertEqual((first_j["steps"][4]["state"], first_j["impatto"]["kg_distribuiti"], first_j["impatto"]["famiglie"]),
                         ("done", 20, 3))
        self.assertEqual((second_j["impatto"]["kg_distribuiti"], second_j["impatto"]["kg_in_stock"]), (2, 8))

        # Another donor cannot see it; coordinators can.
        _, other = self.member("otto", "donor")
        self.assertEqual(self.journey(first, other)[0], 404)
        self.assertEqual(self.journey(first)[0], 200)
        self.assertEqual(self.journey(99999)[0], 404)

    def test_expired_offer_stops_the_journey(self):
        _, donor = self.member("dora", "donor")
        offer = self.give(donor, 5)
        from contextlib import closing
        from app.db.connection import connect
        with closing(connect()) as db, db:
            db.execute("UPDATE donazioni SET stato='SCADUTA' WHERE id_donazione=?", (offer,))
        status, j = self.journey(offer, donor)
        self.assertEqual([(s["key"], s["state"]) for s in j["steps"]], [("offered", "done"), ("expired", "done")])


if __name__ == "__main__":
    unittest.main()
