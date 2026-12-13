"""HTTP tests for collecting donations into stock and recording distributions. Synthetic data only."""
from contextlib import closing
from datetime import date, timedelta
import unittest

from app.db.connection import connect
from tests import test_pickup_points as base

OFFERS = base.OFFERS


DISTRIBUTIONS = "/api/v1/distribuzioni"


class DistributionTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp
    add_points = base.PickupPointTests.add_points
    offer_id = base.PickupPointTests.offer_id
    assign = base.PickupPointTests.assign

    def stock(self, point, category):
        with closing(connect()) as db:
            row = db.execute("""SELECT quantita_disponibile_kg, kg_in_scadenza_48h, stato_scorte FROM giacenze
                                WHERE id_punto=? AND categoria=?""", (point, category)).fetchone()
            return tuple(row) if row else None

    def test_collect_moves_assigned_donation_into_stock(self):
        self.add_points()
        soon = (date.today() + timedelta(days=1)).isoformat()
        pasta = self.offer_id(quantita_kg=40)
        fresh = self.offer_id(categoria="Latticini e Formaggi", deperibilita="Alta (Fresco)", quantita_kg=12, data_scadenza=soon)
        pending = self.offer_id(accept=False)
        unassigned = self.offer_id()
        self.assertEqual(self.assign(pasta, 802)[0], 200)
        self.assertEqual(self.assign(fresh, 802)[0], 200)

        self.assertEqual(self.request(f"{OFFERS}/999999/ritira", {})[0], 404)
        self.assertEqual(self.request(f"{OFFERS}/{pending}/ritira", {})[0], 409)
        self.assertEqual(self.request(f"{OFFERS}/{unassigned}/ritira", {})[0], 409)
        self.assertEqual(self.request(f"{OFFERS}/{pasta}/ritira", {}), (200, {"id_donazione": pasta, "id_punto": 802, "stato": "RITIRATA_STOCCATA"}))
        self.assertEqual(self.request(f"{OFFERS}/{pasta}/ritira", {})[0], 200)  # repeat-safe, counted once
        self.assertEqual(self.request(f"{OFFERS}/{fresh}/ritira", {})[0], 200)

        self.assertEqual(self.stock(802, "Pasta e Cereali"), (40, 0, "CARENZA"))  # default threshold is 50 kg
        self.assertEqual(self.stock(802, "Latticini e Formaggi"), (12, 12, "CARENZA"))
        sud = next(p for p in self.request("/api/v1/punti-ritiro")[1] if p["id_punto"] == 802)
        self.assertEqual((sud["stock_kg"], sud["in_arrivo_kg"]), (52, 0))

    def test_distribution_updates_stock_meals_and_history(self):
        self.add_points()
        body = dict(id_punto=801, nuovo_beneficiario=dict(fascia_eta="31-45", componenti_nucleo=4, quartiere_residenza="Barriera"),
                    righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=10),
                           dict(categoria="Frutta e Verdura", kg_distribuiti=30.5)])
        status, created = self.request(DISTRIBUTIONS, body)
        self.assertEqual(status, 201)
        self.assertEqual((created["kg_distribuiti"], created["pasti_equivalenti"], len(created["id_distribuzioni"])), (40.5, 81, 2))
        self.assertEqual(self.stock(801, "Pasta e Cereali"), (20, 0, "CARENZA"))
        self.assertEqual(self.stock(801, "Frutta e Verdura"), (14.5, 0, "CARENZA"))

        household = created["id_beneficiario_anonimo"]
        again = dict(id_punto=801, id_beneficiario_anonimo=household, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=5)])
        self.assertEqual(self.request(DISTRIBUTIONS, again)[0], 201)

        status, rows = self.request(DISTRIBUTIONS + "?id_punto=801")
        self.assertEqual(status, 200)
        self.assertEqual(len(rows), 3)
        self.assertEqual((rows[0]["nome_punto"], rows[0]["componenti_nucleo"], rows[0]["kg_distribuiti"]), ("Torino Nord", 4, 5))
        self.assertEqual(self.request(DISTRIBUTIONS + "?id_punto=802"), (200, []))
        status, households = self.request("/api/v1/beneficiari")
        self.assertEqual((status, [h["id_beneficiario_anonimo"] for h in households]), (200, [household]))
        nord = next(p for p in self.request("/api/v1/punti-ritiro")[1] if p["id_punto"] == 801)
        self.assertEqual((nord["famiglie_assistite"], nord["distribuito_30g_kg"], nord["pasti_30g"]), (1, 45.5, 91))
        with closing(connect()) as db:
            actions = [r[0] for r in db.execute("SELECT action FROM audit_logs WHERE action='distribution.create'")]
        self.assertEqual(len(actions), 2)

    def test_rejected_distributions_change_nothing(self):
        self.add_points()
        line = [dict(categoria="Pasta e Cereali", kg_distribuiti=31)]
        household = dict(componenti_nucleo=2)
        cases = [
            (409, dict(id_punto=801, nuovo_beneficiario=household, righe=line)),  # only 30 kg in stock
            (409, dict(id_punto=802, nuovo_beneficiario=household, righe=[dict(categoria="Prodotti Infanzia", kg_distribuiti=1)])),
            (422, dict(id_punto=999, nuovo_beneficiario=household, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=1)])),
            (422, dict(id_punto=801, id_beneficiario_anonimo=4242, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=1)])),
            (422, dict(id_punto=801, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=1)])),
            (422, dict(id_punto=801, nuovo_beneficiario=household, righe=line * 2)),
            (422, dict(id_punto=801, nuovo_beneficiario=household, righe=[])),
            (422, dict(id_punto=801, nuovo_beneficiario=household, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=0)])),
            (422, dict(id_punto=801, nuovo_beneficiario=household, righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=1)],
                       data_distribuzione=(date.today() + timedelta(days=1)).isoformat())),
        ]
        for expected, body in cases:
            with self.subTest(body=body):
                self.assertEqual(self.request(DISTRIBUTIONS, body)[0], expected)
        self.assertEqual(self.stock(801, "Pasta e Cereali")[0], 30)
        self.assertEqual(self.request(DISTRIBUTIONS), (200, []))
        self.assertEqual(self.request("/api/v1/beneficiari"), (200, []))


if __name__ == "__main__":
    unittest.main()
