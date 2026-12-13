"""HTTP tests for pickup points and donation assignment. Synthetic data only."""
from contextlib import closing
import os
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import patch
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

from app.security.auth import digest
from app.db.connection import connect
from tests import test_donations
from tests.test_donations import local_api

POINTS = "/api/v1/punti-ritiro"
OFFERS = "/api/v1/donazioni"


class PickupPointTests(unittest.TestCase):
    request = test_donations.DonationApiTests.request

    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "test.sqlite")}))
        self.url = self.enterContext(local_api())
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        with closing(connect()) as db, db:
            db.execute("INSERT INTO coordinator_invites(token,expires) VALUES (?,?)", (digest("invite"), int(time.time()) + 600))
        account = dict(email="coord@example.test", password="Local test phrase 2026", name="Test",
                       role="coordinator", invitation="invite")
        self.assertEqual(self.request("/api/v1/auth/register", account)[0], 201)
        self.offer = dict(categoria="Pasta e Cereali", deperibilita="Lunga Conservazione",
                          descrizione_prodotto="Pasta demo", quantita_kg=40, data_scadenza="2027-12-01")

    def add_points(self):
        with closing(connect()) as db, db:
            db.execute("INSERT INTO punti_ritiro(id_punto,nome,quartiere,capacita_max_kg) VALUES (801,'Torino Nord','Barriera',100)")
            db.execute("INSERT INTO punti_ritiro(id_punto,nome,quartiere,capacita_max_kg) VALUES (802,'Torino Sud','Lingotto',500)")
            db.execute("""INSERT INTO giacenze(id_giacenza,id_punto,categoria,quantita_disponibile_kg,soglia_minima_kg)
                          VALUES (901,801,'Pasta e Cereali',30,80),(902,801,'Frutta e Verdura',45,20)""")

    def offer_id(self, accept=True, **changes):
        status, created = self.request(OFFERS, self.offer | changes)
        self.assertEqual(status, 201)
        if accept:
            self.assertEqual(self.request(f"{OFFERS}/{created['id_donazione']}/accetta", {})[0], 200)
        return created["id_donazione"]

    def assign(self, identifier, point):
        from urllib.error import HTTPError
        from urllib.request import Request
        import json
        req = Request(f"{self.url}{OFFERS}/{identifier}/assegna", method="PATCH",
                      data=json.dumps({"id_punto_destinazione": point}).encode(),
                      headers={"Content-Type": "application/json"})
        try:
            response = self.client.open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, json.load(response)

    def test_empty_database_lists_no_points(self):
        self.assertEqual(self.request(POINTS), (200, []))

    def test_points_with_and_without_stock(self):
        self.add_points()
        status, points = self.request(POINTS)
        self.assertEqual(status, 200)
        nord, sud = points
        self.assertEqual((nord["nome"], sud["nome"]), ("Torino Nord", "Torino Sud"))
        self.assertEqual(nord["stock_kg"], 75)
        self.assertEqual(nord["capacita_libera_kg"], 25)
        pasta = next(g for g in nord["giacenze"] if g["categoria"] == "Pasta e Cereali")
        self.assertEqual(pasta["mancante_kg"], 50)
        self.assertEqual((sud["giacenze"], sud["stock_kg"], sud["capacita_libera_kg"]), ([], 0, 500))

    def test_point_activity(self):
        from datetime import date, timedelta
        day = lambda n: (date.today() + timedelta(days=n)).isoformat()
        self.add_points()
        with closing(connect()) as db, db:
            db.executemany("""INSERT INTO turni(id_turno,id_punto,data_turno,fascia_oraria,ore_durata,mansione,stato)
                              VALUES (?,801,?,'09:00-12:00',3,'Tri',?)""",
                           [(701, day(1), "SCOPERTO"), (702, day(10), "SCOPERTO"), (703, day(2), "ANNULLATO")])
            db.execute("INSERT INTO beneficiari(id_beneficiario_anonimo) VALUES (501),(502)")
            db.executemany("""INSERT INTO distribuzioni(id_distribuzione,id_punto,id_beneficiario_anonimo,categoria,
                              data_distribuzione,kg_distribuiti,pasti_equivalenti) VALUES (?,801,?,'Pasta e Cereali',?,?,?)""",
                           [(601, 501, day(-3), 4, 8), (602, 502, day(-5), 6, 12), (603, 501, day(-40), 9, 18)])
            me = db.execute("SELECT id FROM accounts WHERE email='coord@example.test'").fetchone()[0]
            db.execute("INSERT INTO coordinator_points(account_id,point_id) VALUES (?,801)", (me,))
        nord, sud = self.request(POINTS)[1]
        self.assertEqual([s["id_turno"] for s in nord["turni_7g"]], [701])  # 7-day window, no cancelled shifts
        self.assertEqual((nord["turni_7g_coperti"], nord["turni_7g_scoperti"]), (0, 1))
        self.assertEqual((nord["distribuito_30g_kg"], nord["beneficiari_30g"], nord["pasti_30g"]), (10, 2, 20))
        self.assertEqual(nord["referenti"], ["Test"])
        self.assertEqual((sud["turni_7g"], sud["distribuito_30g_kg"], sud["referenti"]), ([], 0, []))

    def test_assignment_rules(self):
        self.add_points()
        pending = self.offer_id(accept=False)
        self.assertEqual(self.assign(pending, 802)[0], 409)  # must be accepted first
        accepted = self.offer_id()
        self.assertEqual(self.assign(accepted, 999)[0], 422)  # unknown point
        self.assertEqual(self.assign(424242, 802)[0], 404)  # unknown donation
        self.assertEqual(self.assign(accepted, 801)[0], 409)  # 40 kg > 25 kg free
        self.assertEqual(self.assign(accepted, 802), (200, {"id_donazione": accepted, "id_punto_destinazione": 802}))
        self.assertEqual(self.assign(accepted, 802)[0], 200)  # repeat is harmless
        row = next(r for r in self.request(OFFERS + "?vista=coordinatore")[1] if r["id_donazione"] == accepted)
        self.assertEqual((row["id_punto_destinazione"], row["nome_punto"], row["stato"]), (802, "Torino Sud", "ACCETTATA"))
        with closing(connect()) as db:
            actions = [r[0] for r in db.execute("SELECT action FROM audit_logs WHERE target_id=? ORDER BY id", (accepted,))]
        self.assertEqual(actions, ["donation.accept", "donation.assign"])
        self.assertEqual(self.request("/api/v1/besoins/progres")[1], {"Pasta e Cereali": 40})  # counted once
        sud = self.request(POINTS)[1][1]
        self.assertEqual((sud["in_arrivo_kg"], sud["capacita_libera_kg"]), (40, 460))
        with closing(connect()) as db, db:
            db.execute("UPDATE donazioni SET stato='RITIRATA_STOCCATA' WHERE id_donazione=?", (accepted,))
        self.assertEqual(self.assign(accepted, 801)[0], 409)  # already collected

    def test_only_coordinators(self):
        self.request("/api/v1/auth/logout", {})
        self.assertEqual(self.request(POINTS)[0], 401)
        donor = dict(email="donor@example.test", password="Local test phrase 2026", name="D", role="donor")
        self.assertEqual(self.request("/api/v1/auth/register", donor)[0], 201)
        self.assertEqual(self.request(POINTS)[0], 403)
        identifier = self.offer_id(accept=False)
        self.assertEqual(self.assign(identifier, 1)[0], 403)


if __name__ == "__main__":
    unittest.main()
