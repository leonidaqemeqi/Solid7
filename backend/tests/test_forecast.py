"""Anti-waste forecast: expected values are worked out by hand in the comments."""
from contextlib import closing
from datetime import date, timedelta
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import HTTPCookieProcessor, build_opener
from http.cookiejar import CookieJar

from app.db.connection import connect
from app.logistics import forecast
from app.main import migrate
from tests import test_pickup_points as base

REF = date(2026, 11, 12)            # a Thursday
PASTA, BREAD = "Pasta e Cereali", "Prodotti da Forno"


def day(n):
    return REF + timedelta(days=n)


class ProjectionTests(unittest.TestCase):
    def test_earliest_expiry_first_and_what_is_left_at_expiry(self):
        lots = [dict(id_donazione="A", kg=10, scadenza=day(2)), dict(id_donazione="B", kg=10, scadenza=day(5)),
                dict(id_donazione="C", kg=5, scadenza=None), dict(id_donazione="D", kg=3, scadenza=REF)]
        result, unmet = forecast.project(lots, [(day(i), 4) for i in range(1, 8)], REF)
        by_id = {l["id_donazione"]: l for l in result}
        # Days 1-2 take 8 kg of A: 2 kg left when A expires on day 2.
        self.assertEqual((by_id["A"]["kg_a_rischio"], by_id["A"]["data_rischio"]), (2, day(2)))
        # Days 3-5 take B (10 kg) and 2 kg of C; days 6-7 need 8 kg, C has 3 left: 5 kg unmet.
        self.assertEqual(by_id["B"]["kg_a_rischio"], 0)
        self.assertEqual(unmet, 5)
        # D's date is the reference day: already expired, never served.
        self.assertTrue(by_id["D"]["gia_scaduto"])
        self.assertEqual(by_id["D"]["kg_a_rischio"], 3)
        self.assertEqual([l["id_donazione"] for l in result], ["D", "A", "B", "C"])


class DatabaseTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "forecast.sqlite")}))
        self.db = self.enterContext(closing(connect()))
        with self.db:
            migrate(self.db)
        with self.db:
            self.db.execute("INSERT INTO punti_ritiro(id_punto,nome,quartiere) VALUES (1,'Nord','Aurora')")
            self.db.execute("INSERT INTO donatori(id_donatore,nome_donatore) VALUES (900,'Forno test')")
            self.db.execute("INSERT INTO beneficiari(id_beneficiario_anonimo) VALUES (1)")
            # 14 kg of bread on each of the 4 Mondays of the 28-day window: 56 kg / 28 days = 2 kg/day.
            for i, monday in enumerate((date(2026, 10, 19), date(2026, 10, 26), date(2026, 11, 2), date(2026, 11, 9))):
                self.db.execute("""INSERT INTO distribuzioni(id_distribuzione,id_punto,id_beneficiario_anonimo,categoria,
                                   data_distribuzione,kg_distribuiti,pasti_equivalenti) VALUES (?,1,1,?,?,14,28)""",
                                (i + 1, BREAD, monday.isoformat()))
            # Older than the window: ignored.
            self.db.execute("""INSERT INTO distribuzioni VALUES (9,1,1,?,'2026-10-01',100,200)""", (BREAD,))

    def donation(self, identifier, kg, received, expires, category=BREAD):
        with self.db:
            self.db.execute("""INSERT INTO donazioni(id_donazione,id_donatore,id_punto,categoria,deperibilita,quantita_kg,
                               data_ricezione,data_scadenza,stato) VALUES (?,900,1,?,'Alta (Fresco)',?,?,?,'RITIRATA_STOCCATA')""",
                            (identifier, category, kg, received.isoformat(), expires.isoformat()))

    def stock(self, kg, category=BREAD):
        with self.db:
            self.db.execute("INSERT INTO giacenze(id_giacenza,id_punto,categoria,quantita_disponibile_kg) VALUES (?,1,?,?)",
                            (len(category), category, kg))

    def test_need_is_the_28_day_average(self):
        self.assertEqual(forecast.need_model(self.db, 1, BREAD, REF), (2, [1.0] * 7))   # 56 kg / 28 days

    def test_optional_weekday_pattern(self):
        base_kg, factors = forecast.need_model(self.db, 1, BREAD, REF, weight=0.5)
        self.assertAlmostEqual(base_kg, 2)
        # Monday: 14 kg on average, 7 × the base, shrunk halfway: 1 + 0.5 × 6 = 4. Other days: 1 + 0.5 × (0 − 1) = 0.5.
        self.assertEqual(factors, [4, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])
        needs = forecast.forecast(base_kg, factors, REF, 7)
        self.assertEqual([d for d, _ in needs][0], day(1))
        self.assertEqual(sum(kg for _, kg in needs), 8 + 6 * 1)   # Monday 16 Nov 8 kg, six other days 1 kg

    def test_stock_is_the_newest_donations(self):
        self.donation(1, 10, day(-5), day(10))
        self.donation(2, 20, day(-2), day(1))
        self.stock(25)
        lots = forecast.stock_lots(self.db, 1, BREAD)
        self.assertEqual([(l["id_donazione"], l["kg"]) for l in lots], [(2, 20), (1, 5)])
        with self.db:
            self.db.execute("UPDATE giacenze SET quantita_disponibile_kg=40")
        lots = forecast.stock_lots(self.db, 1, BREAD)
        self.assertEqual([(l["id_donazione"], l["kg"], l["scadenza"]) for l in lots][-1], (None, 10, None))

    def test_kg_at_risk_and_shortage_for_a_point(self):
        self.donation(1, 10, day(-5), day(10))
        self.donation(2, 20, day(-2), day(1))
        self.stock(25)                                  # lots: 20 kg expiring tomorrow, 5 kg in ten days
        report = forecast.analyse(self.db, REF, 7)
        line = report["punti"][0]["categorie"][0]
        # 2 kg a day. Tomorrow takes 2 kg of the 20: 18 kg expire. Then 12 kg are needed and 5 kg remain: 7 kg short.
        self.assertEqual((line["kg_a_rischio"], line["carenza_prevista_kg"]), (18, 7))
        self.assertEqual((line["fabbisogno_giornaliero"], line["fabbisogno_orizzonte"], line["giorni_copertura"]), (2, 14, 12.5))
        lot = report["lotti_a_rischio"][0]
        self.assertEqual((lot["id_donazione"], lot["kg_a_rischio"], lot["data_rischio"], lot["gia_scaduto"]),
                         (2, 18, day(1).isoformat(), False))
        self.assertEqual(report["totali"]["punti_a_rischio"], 1)

    def test_reference_day_falls_back_to_the_last_distribution(self):
        self.assertEqual(forecast.reference_day(self.db, date(2026, 11, 20)), (date(2026, 11, 20), False))
        self.assertEqual(forecast.reference_day(self.db, date(2026, 12, 31)), (date(2026, 11, 9), True))


class ApiTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp

    def test_coordinator_reads_the_forecast(self):
        status, body = self.request("/api/v1/anti-gaspillage?orizzonte=3&data=2026-11-12")
        self.assertEqual(status, 200)
        self.assertEqual((body["riferimento"], body["orizzonte"], body["dati_storici"]), ("2026-11-12", 3, False))
        self.assertEqual(body["totali"]["kg_a_rischio"], 0)
        self.assertEqual(self.request("/api/v1/anti-gaspillage?orizzonte=0")[0], 422)

    def test_visitors_are_refused(self):
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))   # no session cookie
        self.assertEqual(self.request("/api/v1/anti-gaspillage")[0], 401)


if __name__ == "__main__":
    unittest.main()
