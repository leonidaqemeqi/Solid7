"""In-app chat between members and the coordination (migration 19). Synthetic data only."""
from contextlib import closing
from http.cookiejar import CookieJar
import os
import unittest
from unittest.mock import patch
from urllib.request import HTTPCookieProcessor, build_opener

from app.db.connection import connect
from app.core import config  # noqa: F401  (patched in setUp)
from app.shared import mailer
from tests import test_pickup_points as base

CHAT = "/api/v1/chat"
PASSWORD = "Local test phrase 2026"


class ChatTests(unittest.TestCase):
    request = base.PickupPointTests.request

    def setUp(self):
        base.PickupPointTests.setUp(self)   # signs in a coordinator as self.client
        self.enterContext(patch("app.core.config._dotenv", return_value={}))   # ignore a local .env

    def sign_up(self, role, email):
        coordinator = self.client
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        status, _ = self.request("/api/v1/auth/register", dict(email=email, password=PASSWORD, name=f"Test {role}", role=role))
        self.assertEqual(status, 201)
        member, self.client = self.client, coordinator
        return member

    def as_(self, client, path, body=None):
        saved, self.client = self.client, client
        try:
            return self.request(path, body)
        finally:
            self.client = saved

    def test_chat_keeps_full_text_and_ai_gets_a_masked_copy(self):
        donor = self.sign_up("donor", "forno@example.test")
        self.assertEqual(self.as_(donor, CHAT)[1]["id"], None)
        status, sent = self.as_(donor, f"{CHAT}/messaggi",
                                dict(testo="Abbiamo 20 kg di pane per stasera. Chiamate Marco al 333 1234567."))
        self.assertEqual(status, 201)
        # The chat is between known people: the coordinator sees the number the donor gave.
        self.assertIn("Marco al 333 1234567", sent["testo"])
        self.assertNotIn("analisi", sent)   # members never see the AI proposal

        with closing(connect()) as db:
            # The AI only ever gets the anonymised copy.
            email = db.execute("SELECT * FROM email_donatori").fetchone()
            self.assertNotIn("333", email["testo_anonimizzato"])
            self.assertNotIn("Marco", email["testo_anonimizzato"])
            self.assertEqual((email["mittente"], email["nlp_intent"], email["stato_validazione"]),
                             ("example.test", "OFFERTA_DONAZIONE", "DA_VALIDARE"))
            note = db.execute("SELECT title, link FROM notifications WHERE kind='chat.message'").fetchone()
            self.assertIn("Test donor", note["title"])

        status, inbox = self.request(f"{CHAT}/conversazioni")
        self.assertEqual((status, inbox["non_letti"]), (200, 1))
        conversation = inbox["elementi"][0]
        self.assertEqual((conversation["utente"]["ruolo"], conversation["non_letti"]), ("donor", 1))
        _, thread = self.request(f"{CHAT}/conversazioni/{conversation['id']}")
        self.assertEqual(thread["messaggi"][0]["analisi"]["intento"], "OFFERTA_DONAZIONE")

        self.request(f"{CHAT}/conversazioni/{conversation['id']}/letti", {})
        self.assertEqual(self.request(f"{CHAT}/conversazioni")[1]["non_letti"], 0)
        status, answer = self.request(f"{CHAT}/conversazioni/{conversation['id']}/messaggi",
                                      dict(testo="Grazie! Passiamo alle 19:30 in via Roma 12."))
        self.assertEqual((status, answer["lato"]), (201, "COORDINAMENTO"))
        self.assertIn("via Roma 12", answer["testo"])   # staff text is kept as written

        mine = self.as_(donor, CHAT)[1]
        self.assertEqual((len(mine["messaggi"]), mine["non_letti"]), (2, 1))
        self.assertEqual(len(self.as_(donor, f"{CHAT}?dopo={sent['id']}")[1]["messaggi"]), 1)   # polling
        self.as_(donor, f"{CHAT}/letti", {})
        self.assertEqual(self.as_(donor, CHAT)[1]["non_letti"], 0)
        with closing(connect()) as db:
            self.assertEqual(db.execute("SELECT link FROM notifications WHERE kind='chat.answer'").fetchone()[0],
                             "/donor/messaggi")

    def test_small_talk_stays_out_of_the_ai_until_a_coordinator_sends_it(self):
        donor = self.sign_up("donor", "g@example.test")
        _, sent = self.as_(donor, f"{CHAT}/messaggi", dict(testo="Grazie mille, a presto!"))
        with closing(connect()) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM email_donatori").fetchone()[0], 0)
        conversation = self.request(f"{CHAT}/conversazioni")[1]["elementi"][0]["id"]
        _, thread = self.request(f"{CHAT}/conversazioni/{conversation}")
        self.assertNotIn("analisi", thread["messaggi"][0])
        path = f"{CHAT}/conversazioni/{conversation}/messaggi/{sent['id']}/analizza"
        status, done = self.request(path, {})
        self.assertEqual((status, done["analisi"]["tipo"], done["analisi"]["stato"]), (200, "email", "DA_VALIDARE"))
        self.assertEqual(self.request(path, {})[0], 409)   # only once
        answer = self.request(f"{CHAT}/conversazioni/{conversation}/messaggi", dict(testo="Prego!"))[1]
        self.assertEqual(self.request(f"{CHAT}/conversazioni/{conversation}/messaggi/{answer['id']}/analizza", {})[0], 422)
        self.assertEqual(self.as_(donor, path, {})[0], 403)

    def test_volunteer_message_becomes_a_volunteer_message(self):
        volunteer = self.sign_up("volunteer", "vol@example.test")
        self.as_(volunteer, f"{CHAT}/messaggi", dict(testo="Sabato sono disponibile dalle 9 alle 13."))
        with closing(connect()) as db:
            row = db.execute("SELECT canale, nlp_intent FROM messaggi_volontari").fetchone()
            self.assertEqual(tuple(row), ("chat", "DISPONIBILITA_TURNO"))

    def test_permissions_and_validation(self):
        donor = self.sign_up("donor", "d@example.test")
        self.assertEqual(self.as_(donor, f"{CHAT}/conversazioni")[0], 403)
        self.assertEqual(self.request(f"{CHAT}/messaggi", dict(testo="ciao"))[0], 403)   # coordinators answer only
        self.assertEqual(self.as_(donor, f"{CHAT}/messaggi", dict(testo="   "))[0], 422)
        self.assertEqual(self.as_(donor, f"{CHAT}/messaggi", dict(testo="x" * 2001))[0], 422)
        self.assertEqual(self.request(f"{CHAT}/conversazioni/999")[0], 404)

    def test_email_alert_only_when_configured(self):
        donor = self.sign_up("donor", "e@example.test")
        with patch.object(mailer, "send") as send:
            self.as_(donor, f"{CHAT}/messaggi", dict(testo="Prima prova"))
            send.assert_not_called()
            env = dict(SOLID7_SMTP_HOST="smtp.example.test", SOLID7_ALERT_TO="coord@example.test")
            with patch.dict(os.environ, env):
                self.as_(donor, f"{CHAT}/messaggi", dict(testo="Sono Paolo, tel. 333 7654321"))
                for thread in __import__("threading").enumerate():
                    if thread.name == "solid7-mail":
                        thread.join(5)
            self.assertEqual(send.call_count, 1)
            subject, body = send.call_args.args[1:]
            self.assertIn("Test donor", subject)
            self.assertNotIn("7654321", body)
            self.assertIn("/coordinator/chat?c=", body)


if __name__ == "__main__":
    unittest.main()
