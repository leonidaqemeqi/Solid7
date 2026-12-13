"""HTTP acceptance tests for the first migration feature. Uses only synthetic data."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPCookieProcessor
from http.cookiejar import CookieJar
from contextlib import closing
from app.db.connection import connect
from app.security.auth import digest

import uvicorn
from app.main import app


@contextmanager
def local_api():
    config = uvicorn.Config(app, host="127.0.0.1", port=0, log_level="error")
    socket = config.bind_socket()
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, kwargs={"sockets": [socket]}, daemon=True)
    thread.start()
    try:
        until = time.monotonic() + 10
        while not server.started:
            if not thread.is_alive() or time.monotonic() > until:
                raise RuntimeError("Test API failed to start")
            time.sleep(0.02)
        yield f"http://127.0.0.1:{socket.getsockname()[1]}"
    finally:
        server.should_exit = True
        thread.join(timeout=10)
        socket.close()


class DonationApiTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "test.sqlite")}))
        self.url = self.enterContext(local_api())
        self.jar = CookieJar()
        self.client = build_opener(HTTPCookieProcessor(self.jar))
        with closing(connect()) as db, db:
            db.execute("INSERT INTO coordinator_invites(token,expires) VALUES (?,?)",(digest("test-invite"),int(time.time())+600))
        self.credentials = dict(email="coordinator@example.test", password="Local test phrase 2026")
        self.assertEqual(self.request("/api/v1/auth/register", self.credentials | dict(name="Test", role="coordinator", invitation="test-invite"))[0],201)
        self.offer = dict(categoria="Pasta e Cereali", deperibilita="Lunga Conservazione",
                          descrizione_prodotto="Pasta demo", quantita_kg=4, data_scadenza="2027-12-01")

    def request(self, path, payload=None):
        data = json.dumps(payload).encode() if payload is not None else None
        req = Request(self.url + path, data=data, headers={"Content-Type": "application/json"})
        try:
            response = self.client.open(req, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            return response.status, json.load(response)

    def test_health(self):
        self.assertEqual(self.request("/health"), (200, {"status": "ok"}))

    def test_create_and_read_pending_donation(self):
        status, created = self.request("/api/v1/donazioni", self.offer)
        self.assertEqual(status, 201)
        status, rows = self.request("/api/v1/donazioni")
        self.assertEqual(status, 200)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["id_donazione"], created["id_donazione"])
        self.assertEqual(rows[0]["stato"], "IN_ATTESA")
        self.assertIsNone(rows[0]["id_punto"])
        for key, value in self.offer.items():
            self.assertEqual(rows[0][key], value)

    def test_invalid_offers_do_not_create_rows(self):
        for key, value in [("categoria", "unknown"), ("quantita_kg", 0),
                           ("data_scadenza", "2027-02-31"), ("descrizione_prodotto", " ")]:
            with self.subTest(field=key):
                self.assertEqual(self.request("/api/v1/donazioni", self.offer | {key: value})[0], 422)
        self.assertEqual(self.request("/api/v1/donazioni", {} )[0], 422)
        self.assertEqual(self.request("/api/v1/donazioni"), (200, []))

    def test_list_filters_and_demo_views(self):
        from contextlib import closing
        from app.db.connection import connect

        api = "/api/v1/donazioni"
        _, pending = self.request(api, self.offer)
        _, assigned = self.request(api, self.offer)
        with closing(connect()) as db, db:
            db.execute("INSERT INTO donatori VALUES (900,'Test',NULL)")
            db.execute("INSERT INTO punti_ritiro(id_punto,nome,quartiere) VALUES (901,'Test','Nord')")
            db.execute("""UPDATE donazioni SET stato='RITIRATA_STOCCATA', id_punto=901,
                          id_donatore=900 WHERE id_donazione=?""", (assigned["id_donazione"],))

        cases = [
            ("", [pending]),
            ("?vista=coordinatore", [assigned, pending]),
            ("?vista=coordinatore&stato=IN_ATTESA", [pending]),
            ("?vista=coordinatore&id_punto_destinazione=901", [assigned]),
            ("?vista=coordinatore&stato=RITIRATA_STOCCATA&id_punto_destinazione=901", [assigned]),
            ("?vista=coordinatore&stato=IN_ATTESA&id_punto_destinazione=901", []),
            ("?id_punto_destinazione=901", []),
        ]
        for query, expected in cases:
            with self.subTest(query=query):
                status, rows = self.request(api + query)
                self.assertEqual(status, 200)
                self.assertEqual([r["id_donazione"] for r in rows], [r["id_donazione"] for r in expected])
                for row in rows:
                    self.assertEqual(row["id_punto_destinazione"], row["id_punto"])
        self.assertEqual(self.request(api + "?stato=UNKNOWN")[0], 422)

    def test_acceptance_counts_once_and_uses_units_for_hygiene(self):
        api = "/api/v1/donazioni"
        _, offer = self.request(api, self.offer)
        accept = api + "/" + str(offer["id_donazione"]) + "/accetta"
        progress = "/api/v1/besoins/progres"
        self.assertEqual(self.request(progress), (200, {}))
        for _ in range(2):
            self.assertEqual(self.request(accept, {})[0], 200)
        self.assertEqual(self.request(progress), (200, {"Pasta e Cereali": 4}))
        self.assertEqual(self.request(api + "?stato=IN_ATTESA"), (200, []))
        self.assertEqual(self.request(api + "?stato=ACCETTATA")[1][0]["stato"], "ACCETTATA")
        category = "Beni Prima Necessità (Igiene)"
        _, soap = self.request(api, self.offer | {"categoria": category})
        accept = api + "/" + str(soap["id_donazione"]) + "/accetta"
        self.assertEqual(self.request(accept, {})[0], 422)
        self.assertEqual(self.request(accept, {"unita": 12})[0], 200)
        self.assertEqual(self.request(progress)[1][category], 12)

    def test_role_registration_login_logout_and_isolation(self):
        auth = "/api/v1/auth"
        api = "/api/v1/donazioni"
        self.request(api, self.offer)
        self.request(auth + "/logout", {})
        self.assertEqual(self.request(api)[0], 401)
        self.assertEqual(self.request(auth + "/login", self.credentials | {"password":"incorrect"})[0], 401)
        self.assertEqual(self.request(auth + "/login", self.credentials)[0], 200)
        self.assertEqual(self.request(auth+"/me")[1]["role"], "coordinator")
        self.request(auth + "/logout", {})
        for role in ("donor","volunteer"):
            payload = self.credentials | dict(name="Test",email=role+"@example.test", role=role)
            self.assertEqual(self.request(auth + "/register",payload)[0],201)
            self.assertEqual(self.request(api+"?vista=coordinatore")[0],403)
            if role == "donor":
                self.assertEqual(self.request(api),(200,[]))
                self.assertEqual(self.request(api,self.offer)[0],201)
            else:
                self.assertEqual(self.request(api,self.offer)[0],403)
            self.assertEqual(self.request(auth+"/register",payload)[0],409)
            self.request(auth+"/logout",{})
            self.assertEqual(self.request(auth+"/login",{key: payload[key] for key in ("email","password")})[0],200)
            self.request(auth+"/logout",{})
            self.assertEqual(self.request(auth+"/me")[0],401)
        self.assertEqual(self.request(auth+"/register",self.credentials | dict(name="Other", role="coordinator",invitation="test-invite"))[0],403)
