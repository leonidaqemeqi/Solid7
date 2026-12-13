"""AI analysis of communications with human review (tasks 20-22). Synthetic texts only."""
from contextlib import closing
from datetime import date
import json
import unittest
from unittest.mock import patch
from urllib.request import HTTPCookieProcessor, build_opener
from http.cookiejar import CookieJar

from app.ai import extractor
from app.ai.anonymizer import anonymize, sender_reference
from app.db.connection import connect
from tests import test_pickup_points as base

POINTS = [(1, "Centro Solidale Porta Palazzo", "Aurora / Centro"), (2, "Emporio Barriera", "Barriera di Milano"),
          (3, "Punto Amico Mirafiori", "Mirafiori Sud")]
API = "/api/v1/comunicazioni"


class AnonymizerTests(unittest.TestCase):
    def test_personal_data_is_masked_and_places_are_kept(self):
        text, found = anonymize("La signora Fatima Zahra (tel. 333-1234567, CF RSSMRA80A01L219K) abita in via Cigna 12. "
                                "Scrivete a fatima@example.test. Il furgone va in corso Francia a Mirafiori. Grazie, Marco")
        for secret in ("Fatima", "Zahra", "333-1234567", "RSSMRA80A01L219K", "Cigna 12", "fatima@example", "Marco"):
            self.assertNotIn(secret, text)
        for kept in ("corso Francia", "Mirafiori", "La signora [NOME_OSCURATO]"):
            self.assertIn(kept, text)
        self.assertEqual(found, dict(email=1, codice_fiscale=1, telefono=1, indirizzo=1, nome=2))

    def test_times_dates_and_quantities_are_not_phone_numbers(self):
        text = "Ritiro il 14/11/2026 dalle 16:30, sono 180 kg. Sono Porta Palazzo."
        self.assertEqual(anonymize(text), (text, {}))

    def test_masking_twice_changes_nothing(self):
        once = anonymize("Chiamate Luca al 011 4567890")[0]
        self.assertEqual(once, "Chiamate [NOME_OSCURATO] al [TEL_OSCURATO]")
        self.assertEqual(anonymize(once), (once, {}))

    def test_sender_keeps_only_the_organisation(self):
        self.assertEqual(sender_reference("Marco.Rossi@Forno-Mole.it"), "forno-mole.it")
        self.assertIsNone(sender_reference(None))


class ExtractorTests(unittest.TestCase):
    def test_donor_offer(self):
        r = extractor.analyse("email", "Abbiamo circa 45 kg di yogurt e mozzarelle in scadenza tra 48 ore. "
                                       "Potete passare oggi entro le 16:30?", "2026-11-12T08:15:00", POINTS)
        self.assertEqual((r["intento"], r["categorie"], r["kg_totale"]), ("OFFERTA_DONAZIONE", ["Latticini e Formaggi"], 45))
        # 48 hours after 12 November; expiring within 2 days and a same-day pickup make it urgent.
        self.assertEqual((r["scadenza"], r["urgenza"]), ("2026-11-14", "ALTA"))
        self.assertEqual(r["ritiro"], dict(dalle=None, alle="16:30"))
        self.assertEqual(r["azione_proposta"], "REGISTRARE_OFFERTA")

    def test_kg_follow_their_own_category(self):
        r = extractor.analyse("email", "Abbiamo 80 kg di pasta e 40 scatole di ceci (circa 20 kg). Scadenza marzo 2027.",
                              date(2026, 11, 11))
        self.assertEqual(r["kg_per_categoria"], {"Pasta e Cereali": 80, "Scatolame e Legumi": 20})
        self.assertEqual((r["scadenza"], r["scadenza_precisione"], r["urgenza"]), ("2027-03-31", "mese", "BASSA"))
        self.assertIn("SCADENZA_APPROSSIMATA", r["controlli"])

    def test_baby_milk_is_not_dairy_and_diets_are_not_products(self):
        r = extractor.analyse("nota", "Mancano latte in polvere e pannolini; richieste di cibi senza lattosio.", date(2026, 11, 11))
        self.assertEqual((r["intento"], r["categorie"]), ("FABBISOGNO", ["Prodotti Infanzia"]))

    def test_volunteer_cancellation(self):
        # 12 November 2026 is a Thursday: "sabato 14" is two days later.
        r = extractor.analyse("messaggio", "Devo annullare il turno di sabato 14 dalle 9 alle 13 a Barriera di Milano.",
                              date(2026, 11, 12), POINTS)
        self.assertEqual((r["intento"], r["data_turno"], r["dalle"], r["alle"], r["punti"]),
                         ("DISDETTA_TURNO", "2026-11-14", "09:00", "13:00", [2]))

    def test_delay_defaults_to_the_day_of_the_message(self):
        r = extractor.analyse("messaggio", "Arrivo con 20 minuti di ritardo a Porta Palazzo", date(2026, 11, 12), POINTS)
        self.assertEqual((r["intento"], r["data_turno"], r["ritardo_minuti"], r["punti"]),
                         ("SEGNALAZIONE_RITARDO", "2026-11-12", 20, [1]))

    def test_surplus_note_and_unknown_text(self):
        r = extractor.analyse("nota", "Troppa verdura: rischiamo di buttare 40 kg di insalata entro domani, spostarli a "
                                      "Mirafiori o Porta Palazzo.", date(2026, 11, 12), POINTS)
        self.assertEqual((r["intento"], r["kg_totale"], r["scadenza"], r["punti"]), ("ECCEDENZA", 40, "2026-11-13", [3, 1]))
        self.assertIn("PIU_PUNTI", r["controlli"])
        other = extractor.analyse("nota", "Riunione spostata a martedì.", date(2026, 11, 12))
        self.assertEqual((other["intento"], other["azione_proposta"]), ("ALTRO", "NESSUNA"))
        self.assertLess(other["confidenza"], r["confidenza"])

    def test_empty_text_is_an_error(self):
        with self.assertRaises(ValueError):
            extractor.analyse("email", "  ", date(2026, 11, 12))


class ApiTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp

    def add_data(self):
        with closing(connect()) as db, db:
            for p in POINTS:
                db.execute("INSERT INTO punti_ritiro(id_punto,nome,quartiere) VALUES (?,?,?)", p)
            db.execute("INSERT INTO volontari(id_volontario) VALUES (7001)")

    def submit(self, **data):
        return self.request(API, data)

    def test_new_message_is_masked_stored_and_proposed(self):
        self.add_data()
        status, body = self.submit(tipo="email", mittente="marco@forno-mole.it", oggetto="Pane per Porta Palazzo",
                                   testo="Stasera abbiamo 22 kg di pane invenduto. Chiamate Marco al 333 1234567.",
                                   data="2026-11-12T13:40:00")
        self.assertEqual(status, 201)
        self.assertEqual((body["stato"], body["origine"]["mittente"]), ("DA_VALIDARE", "forno-mole.it"))
        self.assertNotIn("333", body["testo"])
        self.assertNotIn("Marco", body["testo"])
        proposal = body["analisi"]["proposta"]
        self.assertEqual((proposal["intento"], proposal["kg_totale"], proposal["urgenza"], proposal["punti"]),
                         ("OFFERTA_DONAZIONE", 22, "ALTA", [1]))
        self.assertEqual(body["analisi"]["dati_oscurati"], dict(nome=1, telefono=1))
        with closing(connect()) as db:
            row = db.execute("SELECT * FROM email_donatori WHERE id_email=?", (body["id"],)).fetchone()
            stored = " ".join(str(v) for v in row)
            # The raw text, the phone and the person's address are nowhere in the database.
            self.assertNotIn("333 1234567", stored)
            self.assertNotIn("marco@", stored)
            self.assertEqual((row["nlp_intent"], row["urgenza"]), ("OFFERTA_DONAZIONE", "ALTA"))
            self.assertEqual(json.loads(row["nlp_extracted_json"])["kg_totale"], 22)

    def test_approve_with_corrections_then_no_second_decision(self):
        self.add_data()
        _, body = self.submit(tipo="messaggio", id_volontario=7001, data="2026-11-12T09:00:00",
                              testo="Domani sono libero dalle 8:30 alle 12:30 a Mirafiori")
        path = f"{API}/messaggio/{body['id']}"
        self.assertEqual(body["analisi"]["proposta"]["data_turno"], "2026-11-13")
        # A wrong field and a point that does not exist are refused without changing anything.
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="APPROVATA", correzioni=dict(kg_totale=3)))[0], 422)
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="APPROVATA", correzioni=dict(punti=[99])))[0], 422)
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="APPROVATA",
                                                               correzioni=dict(intento="ECCEDENZA")))[0], 422)
        status, done = self.request(f"{path}/revisione", dict(decisione="APPROVATA", correzioni=dict(alle="13:00", punti=[3])))
        self.assertEqual(status, 200)
        self.assertEqual(done["stato"], "APPROVATA")
        self.assertEqual(done["revisioni"][0]["correzioni"], {"alle": {"da": "12:30", "a": "13:00"}})
        self.assertEqual(done["validato"]["intento"], "DISPONIBILITA_TURNO")
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="RIFIUTATA", motivo="doppio"))[0], 409)
        self.assertEqual(self.request(f"{path}/analizza", {})[0], 409)
        with closing(connect()) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM ai_revisioni").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM audit_logs WHERE action='ai.review.approvata'").fetchone()[0], 1)

    def test_rejection_needs_a_reason(self):
        self.add_data()
        _, body = self.submit(tipo="nota", id_punto=2, testo="Riunione spostata a martedì.")
        path = f"{API}/nota/{body['id']}/revisione"
        self.assertEqual(self.request(path, dict(decisione="RIFIUTATA"))[0], 422)
        status, done = self.request(path, dict(decisione="RIFIUTATA", motivo="Non operativo"))
        self.assertEqual((status, done["stato"], done["revisioni"][0]["motivo"]), (200, "RIFIUTATA", "Non operativo"))

    def test_failed_analysis_is_kept_and_cannot_be_approved(self):
        self.add_data()
        with patch.object(extractor, "analyse", side_effect=RuntimeError("motore non disponibile")):
            status, body = self.submit(tipo="nota", id_punto=1, testo="Mancano 10 kg di pasta.")
        self.assertEqual(status, 201)
        self.assertEqual((body["analisi"]["esito"], body["analisi"]["errore"]), ("ERRORE", "motore non disponibile"))
        path = f"{API}/nota/{body['id']}"
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="APPROVATA"))[0], 409)
        status, again = self.request(f"{path}/analizza", {})
        self.assertEqual((status, again["analisi"]["esito"], again["analisi"]["proposta"]["intento"]), (200, "OK", "FABBISOGNO"))
        self.assertEqual(self.request(f"{path}/revisione", dict(decisione="APPROVATA"))[0], 200)

    def test_list_filters_and_counts(self):
        self.add_data()
        self.submit(tipo="email", testo="Abbiamo 5 kg di mele.", data="2026-11-12T10:00:00")
        self.submit(tipo="email", testo="URGENTE: 30 kg di insalata da smaltire oggi.", data="2026-11-11T10:00:00")
        _, note = self.submit(tipo="nota", id_punto=1, testo="Nessuna criticità.")
        self.request(f"{API}/nota/{note['id']}/revisione", dict(decisione="RIFIUTATA", motivo="Solo informativa"))
        status, body = self.request(API)
        self.assertEqual(status, 200)
        self.assertEqual(body["conteggi"], dict(DA_VALIDARE=2, APPROVATA=0, RIFIUTATA=1))
        # To review first, the urgent one before the newer normal one.
        self.assertEqual([i["analisi"]["proposta"]["urgenza"] for i in body["elementi"][:2]], ["ALTA", "NORMALE"])
        self.assertEqual(len(self.request(f"{API}?stato=RIFIUTATA")[1]["elementi"]), 1)
        self.assertEqual(len(self.request(f"{API}?tipo=email&q=mele")[1]["elementi"]), 1)
        self.assertEqual(self.request(f"{API}/email/999")[0], 404)

    def test_unknown_volunteer_or_point_and_visitors(self):
        self.add_data()
        self.assertEqual(self.submit(tipo="messaggio", id_volontario=1, testo="Ci sono domani")[0], 422)
        self.assertEqual(self.submit(tipo="nota", testo="Mancano pannolini")[0], 422)
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.request(API)[0], 401)


if __name__ == "__main__":
    unittest.main()
