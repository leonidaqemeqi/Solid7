"""HTTP tests for refusing offers and expiring them automatically. Synthetic data only."""
from contextlib import closing
from datetime import timedelta
import unittest

from app.db.connection import connect
from tests import test_notifications as base
from app.core.clock import turin_today

OFFERS = "/api/v1/donazioni"


class OfferLifecycleTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    add_points = base.NotificationTests.add_points
    assign = base.NotificationTests.assign
    call = base.NotificationTests.call
    member = base.NotificationTests.member
    titles = base.NotificationTests.titles

    def give(self, donor, **changes):
        status, created = self.call("POST", OFFERS, self.offer | changes, donor)
        self.assertEqual(status, 201)
        return created["id_donazione"]

    def state(self, offer):
        rows = self.call("GET", f"{OFFERS}?vista=coordinatore")[1]
        return next(r for r in rows if r["id_donazione"] == offer)

    def test_refuse_an_accepted_offer(self):
        self.add_points()
        _, donor = self.member("dora", "donor")
        offer = self.give(donor, quantita_kg=60)
        self.assertEqual(self.request(f"{OFFERS}/{offer}/accetta", {})[0], 200)
        self.assertEqual(self.assign(offer, 802)[0], 200)

        self.assertEqual(self.call("POST", f"{OFFERS}/{offer}/rifiuta", dict(motivo="capacite"), donor)[0], 403)
        self.assertEqual(self.call("POST", f"{OFFERS}/{offer}/rifiuta", dict(motivo="nope"))[0], 422)
        self.assertEqual(self.call("POST", f"{OFFERS}/{offer}/rifiuta", dict(motivo="autre", nota="  "))[0], 422)
        status, body = self.call("POST", f"{OFFERS}/{offer}/rifiuta", dict(motivo="capacite", nota="Entrepôt  plein"))
        self.assertEqual((status, body["stato"]), (200, "RIFIUTATA"))
        self.assertEqual(self.call("POST", f"{OFFERS}/{offer}/rifiuta", dict(motivo="autre", nota="x"))[0], 200)  # repeat-safe

        row = self.state(offer)
        self.assertEqual((row["stato"], row["motivo_rifiuto"], row["nota_rifiuto"], row["id_punto"]),
                         ("RIFIUTATA", "capacite", "Entrepôt plein", None))
        self.assertEqual(self.call("GET", f"{OFFERS}?stato=RIFIUTATA", client=donor)[1][0]["id_donazione"], offer)
        # The 60 kg no longer reserve room at Torino Sud, and the offer cannot come back.
        sud = next(p for p in self.request("/api/v1/punti-ritiro")[1] if p["id_punto"] == 802)
        self.assertEqual(sud["capacita_libera_kg"], 500)
        self.assertEqual(self.request(f"{OFFERS}/{offer}/accetta", {})[0], 409)
        self.assertEqual(self.assign(offer, 802)[0], 409)

        status, inbox = self.call("GET", "/api/v1/notifications", client=donor)
        refused = inbox["items"][0]
        self.assertEqual(refused["title"], "Votre offre n’a pas pu être retenue")
        self.assertIn("pas de place dans nos points. « Entrepôt plein »", refused["body"])
        journey = self.call("GET", f"{OFFERS}/{offer}/percorso", client=donor)[1]
        self.assertEqual([(s["key"], s["by"]) for s in journey["steps"]], [("offered", "dora"), ("refused", "Test")])
        self.assertEqual(journey["rifiuto"], {"motivo": "Pas de place dans nos points", "nota": "Entrepôt plein"})

        # Food already in stock cannot be refused.
        stored = self.give(donor, quantita_kg=5)
        self.request(f"{OFFERS}/{stored}/accetta", {})
        self.assign(stored, 802)
        self.call("POST", f"{OFFERS}/{stored}/ritira")
        self.assertEqual(self.call("POST", f"{OFFERS}/{stored}/rifiuta", dict(motivo="quantite"))[0], 409)

    def test_overdue_offers_expire_when_read(self):
        self.add_points()
        _, donor = self.member("dora", "donor")
        waiting, planned, refused, fresh = (self.give(donor, quantita_kg=kg) for kg in (4, 6, 8, 10))
        self.request(f"{OFFERS}/{planned}/accetta", {})
        self.assign(planned, 801)
        self.call("POST", f"{OFFERS}/{refused}/rifiuta", dict(motivo="peremption"))
        yesterday = (turin_today() - timedelta(days=1)).isoformat()
        with closing(connect()) as db, db:
            db.execute("UPDATE donazioni SET data_scadenza=? WHERE id_donazione IN (?,?,?)", (yesterday, waiting, planned, refused))

        states = {i: self.state(i)["stato"] for i in (waiting, planned, refused, fresh)}
        self.assertEqual(states, {waiting: "SCADUTA", planned: "SCADUTA", refused: "RIFIUTATA", fresh: "IN_ATTESA"})
        self.assertEqual(self.titles(donor).count("Offre expirée"), 2)
        self.assertEqual(self.titles().count("Don expiré avant la collecte"), 1)  # only the planned one
        # Expired kg do not count as collected, and reading again does not notify twice.
        self.assertEqual(self.request("/api/v1/kpi")[1]["kpi_impatto"]["kg_recuperati_totali"], 0)
        self.assertEqual(self.titles(donor).count("Offre expirée"), 2)
        journey = self.call("GET", f"{OFFERS}/{planned}/percorso", client=donor)[1]
        self.assertEqual([s["key"] for s in journey["steps"]], ["offered", "accepted", "assigned", "expired"])


if __name__ == "__main__":
    unittest.main()
