"""HTTP tests for coordinator settings and account security. Synthetic data only."""
from contextlib import closing
from http.cookiejar import CookieJar
import json
import unittest
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

from app.db.connection import connect
from tests import test_pickup_points as base

PASSWORD = "Local test phrase 2026"


class SettingsTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp
    add_points = base.PickupPointTests.add_points
    offer_id = base.PickupPointTests.offer_id
    assign = base.PickupPointTests.assign

    def call(self, method, path, payload=None, client=None):
        req = Request(self.url + path, method=method, data=json.dumps(payload if payload is not None else {}).encode(),
                      headers={"Content-Type": "application/json"})
        try:
            response = (client or self.client).open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, json.load(response)

    def test_points_thresholds_and_my_points(self):
        self.add_points()  # Nord: 100 kg capacity, pasta 30 kg (threshold 80), fruit 45 kg (threshold 20)
        status, settings = self.request("/api/v1/impostazioni")
        self.assertEqual(status, 200)
        nord = settings["punti"][0]
        self.assertEqual((nord["nome"], nord["stock_kg"], len(nord["soglie"])), ("Torino Nord", 75, 7))
        fruit = next(s for s in nord["soglie"] if s["categoria"] == "Frutta e Verdura")
        bread = next(s for s in nord["soglie"] if s["categoria"] == "Prodotti da Forno")
        self.assertEqual((fruit["soglia_minima_kg"], fruit["configurata"], bread["soglia_minima_kg"], bread["configurata"]), (20, True, 50, False))

        # Capacity cannot go under stock + kg on the way (75 kg + a 10 kg assigned donation).
        self.assertEqual(self.assign(self.offer_id(quantita_kg=10), 801)[0], 200)
        point = dict(nome="Torino Nord", quartiere="Barriera di Milano", capacita_max_kg=80)
        status, body = self.call("PUT", "/api/v1/punti-ritiro/801", point)
        self.assertEqual((status, body["detail"]), (409, "Capacité trop basse : 85.0 kg sont déjà en stock ou en route."))
        status, body = self.call("PUT", "/api/v1/punti-ritiro/801", point | dict(capacita_max_kg=150, nome="  Torino   Nord  "))
        self.assertEqual((status, body["quartiere"], body["capacita_max_kg"], body["nome"]), (200, "Barriera di Milano", 150, "Torino Nord"))
        self.assertEqual(self.call("PUT", "/api/v1/punti-ritiro/801", point | dict(nome="torino sud", capacita_max_kg=150))[0], 409)
        self.assertEqual(self.call("PUT", "/api/v1/punti-ritiro/999", point)[0], 404)
        self.assertEqual(self.call("PUT", "/api/v1/punti-ritiro/801", point | dict(capacita_max_kg=0))[0], 422)

        status, created = self.call("POST", "/api/v1/punti-ritiro", dict(nome="Aurora", quartiere="Aurora", capacita_max_kg=300))
        self.assertEqual((status, created["stock_kg"]), (201, 0))
        self.assertEqual(self.call("POST", "/api/v1/punti-ritiro", dict(nome="AURORA", quartiere="X1", capacita_max_kg=1))[0], 409)
        self.assertIn("Aurora", [p["nome"] for p in self.request("/api/v1/punti-ritiro")[1]])

        # Thresholds: fruit 45 kg now short of 60; bread gets a row and is short at 0 kg; status recomputed at once.
        status, body = self.call("PUT", "/api/v1/punti-ritiro/801/soglie", dict(soglie=[
            dict(categoria="Frutta e Verdura", soglia_minima_kg=60), dict(categoria="Prodotti da Forno", soglia_minima_kg=15),
            dict(categoria="Pasta e Cereali", soglia_minima_kg=25)]))
        self.assertEqual(status, 200)
        with closing(connect()) as db:
            states = dict(db.execute("SELECT categoria, stato_scorte FROM giacenze WHERE id_punto=801").fetchall())
        self.assertEqual(states, {"Frutta e Verdura": "CARENZA", "Prodotti da Forno": "CARENZA", "Pasta e Cereali": "OTTIMALE"})
        duplicate = dict(soglie=[dict(categoria="Pasta e Cereali", soglia_minima_kg=1)] * 2)
        self.assertEqual(self.call("PUT", "/api/v1/punti-ritiro/801/soglie", duplicate)[0], 422)
        self.assertEqual(self.call("PUT", "/api/v1/punti-ritiro/801/soglie", dict(soglie=[dict(categoria="Pasta e Cereali", soglia_minima_kg=-1)]))[0], 422)

        self.assertEqual(self.call("PUT", "/api/v1/impostazioni/miei-punti", dict(punti=[802, 801, 801])), (200, {"miei_punti": [801, 802]}))
        self.assertEqual(self.call("PUT", "/api/v1/impostazioni/miei-punti", dict(punti=[4242]))[0], 422)
        points = {p["id_punto"]: p["referenti"] for p in self.request("/api/v1/punti-ritiro")[1]}
        self.assertEqual((points[801], points[802]), (["Test"], ["Test"]))
        self.assertEqual(self.call("PUT", "/api/v1/impostazioni/miei-punti", dict(punti=[]))[0], 200)
        self.assertEqual(self.request("/api/v1/impostazioni")[1]["miei_punti"], [])

        donor = build_opener(HTTPCookieProcessor(CookieJar()))
        self.call("POST", "/api/v1/auth/register", dict(name="d", role="donor", email="d@example.test", password=PASSWORD), donor)
        self.assertEqual(self.call("POST", "/api/v1/punti-ritiro", dict(nome="Nope", quartiere="Nope", capacita_max_kg=1), donor)[0], 403)

    def test_password_change_closes_other_sessions(self):
        other = build_opener(HTTPCookieProcessor(CookieJar()))
        login = dict(email="coord@example.test", password=PASSWORD)
        self.assertEqual(self.call("POST", "/api/v1/auth/login", login, other)[0], 200)
        self.assertEqual(self.request("/api/v1/auth/sessions")[1], {"sessioni_attive": 2, "altre_sessioni": 1})

        self.assertEqual(self.call("POST", "/api/v1/auth/password", dict(attuale="wrong", nuova="Another phrase 2027"))[0], 403)
        self.assertEqual(self.call("POST", "/api/v1/auth/password", dict(attuale=PASSWORD, nuova="short"))[0], 422)
        self.assertEqual(self.call("POST", "/api/v1/auth/password", dict(attuale=PASSWORD, nuova=PASSWORD))[0], 422)
        self.assertEqual(self.call("POST", "/api/v1/auth/password", dict(attuale=PASSWORD, nuova="Another phrase 2027")), (200, {"ok": True}))

        self.assertEqual(self.request("/api/v1/auth/me")[0], 200)                       # this browser stays signed in
        self.assertEqual(self.call("GET", "/api/v1/auth/me", None, other)[0], 401)       # the other one is closed
        self.assertEqual(self.call("POST", "/api/v1/auth/login", login, other)[0], 401)  # old password refused
        self.assertEqual(self.call("POST", "/api/v1/auth/login", login | dict(password="Another phrase 2027"), other)[0], 200)
        self.assertEqual(self.call("POST", "/api/v1/auth/sessions/close-others"), (200, {"chiuse": 1}))
        self.assertEqual(self.call("GET", "/api/v1/auth/me", None, other)[0], 401)


if __name__ == "__main__":
    unittest.main()
