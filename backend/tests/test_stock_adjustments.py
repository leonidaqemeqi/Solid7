"""HTTP tests for stock corrections (write-offs and physical counts). Synthetic data only."""
from contextlib import closing
import unittest

from app.db.connection import connect
from tests import test_notifications as base

ADJUST = "/api/v1/giacenze/rettifiche"
PASTA = "Pasta e Cereali"


class StockAdjustmentTests(unittest.TestCase):
    request = base.NotificationTests.request
    setUp = base.NotificationTests.setUp
    add_points = base.NotificationTests.add_points
    assign = base.NotificationTests.assign
    call = base.NotificationTests.call
    member = base.NotificationTests.member

    def stock(self, point, category):
        with closing(connect()) as db:
            row = db.execute("SELECT quantita_disponibile_kg, stato_scorte FROM giacenze WHERE id_punto=? AND categoria=?",
                             (point, category)).fetchone()
            return tuple(row) if row else None

    def fix(self, **body):
        return self.call("POST", ADJUST, dict(id_punto=802, categoria=PASTA) | body)

    def test_write_off_and_count(self):
        self.add_points()
        _, donor = self.member("dora", "donor")
        offer = self.call("POST", "/api/v1/donazioni", self.offer | dict(quantita_kg=20), donor)[1]["id_donazione"]
        self.request(f"/api/v1/donazioni/{offer}/accetta", {})
        self.assign(offer, 802)
        self.assertEqual(self.call("POST", f"/api/v1/donazioni/{offer}/ritira")[0], 200)
        self.assertEqual(self.stock(802, PASTA)[0], 20)

        self.assertEqual(self.call("POST", ADJUST, dict(id_punto=802, categoria=PASTA, tipo="sortie", kg=1, motivo="perte"), donor)[0], 403)
        self.assertEqual(self.call("GET", ADJUST, client=donor)[0], 403)
        self.assertEqual(self.fix(tipo="sortie", kg=25, motivo="perte")[0], 409)
        self.assertEqual(self.fix(tipo="sortie", kg=0, motivo="perte")[0], 422)
        self.assertEqual(self.fix(tipo="sortie", kg=2, motivo="inventaire")[0], 422)
        self.assertEqual(self.fix(tipo="sortie", kg=2, motivo="autre", nota="  ")[0], 422)
        self.assertEqual(self.call("POST", ADJUST, dict(id_punto=999, categoria=PASTA, tipo="inventaire", kg=1, motivo="inventaire"))[0], 422)

        status, body = self.fix(tipo="sortie", kg=5, motivo="avarie", nota="Paquets  mouillés")
        self.assertEqual((status, body["prima_kg"], body["dopo_kg"], body["delta_kg"]), (201, 20, 15, -5))
        # The donor's timeline shows the 5 kg as lost, not as given to a family.
        impact = self.call("GET", f"/api/v1/donazioni/{offer}/percorso", client=donor)[1]["impatto"]
        self.assertEqual((impact["kg_perdus"], impact["kg_in_stock"], impact["kg_distribuiti"], impact["famiglie"]), (5, 15, 0, 0))

        status, body = self.fix(tipo="inventaire", kg=18, motivo="inventaire")
        self.assertEqual((status, body["delta_kg"]), (201, 3))
        self.assertEqual(self.fix(tipo="inventaire", kg=18, motivo="inventaire")[0], 409)  # nothing to change
        self.assertEqual(self.stock(802, PASTA)[0], 18)

        status, rows = self.call("GET", f"{ADJUST}?id_punto=802")
        self.assertEqual(status, 200)
        self.assertEqual([(r["delta_kg"], r["motivo_label"], r["autore"]) for r in rows],
                         [(3, "Inventaire physique", "Test"), (-5, "Produit abîmé", "Test")])
        self.assertEqual(rows[1]["nota"], "Paquets mouillés")

        # A count below the threshold turns the category into a shortage, like any other movement.
        self.assertEqual(self.call("POST", ADJUST, dict(id_punto=801, categoria="Frutta e Verdura", tipo="inventaire",
                                                        kg=10, motivo="inventaire"))[0], 201)
        self.assertEqual(self.stock(801, "Frutta e Verdura"), (10, "CARENZA"))
        self.assertEqual(self.call("GET", f"{ADJUST}?id_punto=801")[1][0]["punto"], "Torino Nord")


if __name__ == "__main__":
    unittest.main()
