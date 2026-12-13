"""HTTP tests for GET /api/v1/kpi. Expected values are worked out by hand from the synthetic fixture below."""
from contextlib import closing
from datetime import timedelta
import unittest

from app.db.connection import connect
from tests import test_pickup_points as base
from app.core.clock import turin_today

KPI = "/api/v1/kpi"


class ReportTests(unittest.TestCase):
    request = base.PickupPointTests.request
    setUp = base.PickupPointTests.setUp
    add_points = base.PickupPointTests.add_points
    offer_id = base.PickupPointTests.offer_id
    assign = base.PickupPointTests.assign

    def accepted_days_ago(self, identifier, days):
        with closing(connect()) as db, db:
            db.execute("UPDATE donazioni_accettate SET accettata_il=? WHERE id_donazione=?",
                       ((turin_today() - timedelta(days=days)).isoformat() + " 10:00:00", identifier))

    def test_empty_database(self):
        status, body = self.request(KPI)
        self.assertEqual(status, 200)
        self.assertEqual(body["kpi_impatto"]["kg_recuperati_totali"], 0)
        self.assertEqual((body["alert_scorte"], body["per_categoria"], body["per_punto"]), ([], [], []))
        self.assertEqual(body["periodo"]["giorni"], 30)
        self.assertGreaterEqual(len(body["andamento"]), 5)

    def test_kpi_breakdowns_and_previous_period(self):
        self.add_points()  # stock: Nord pasta 30/80 (CARENZA after any movement), Nord fruit 45/20
        today = turin_today()
        pasta = self.offer_id(quantita_kg=40)                              # collected now, assigned to Sud
        fruit = self.offer_id(categoria="Frutta e Verdura", deperibilita="Alta (Fresco)", quantita_kg=12.5)
        old = self.offer_id(quantita_kg=7)                                 # previous 30-day period
        ancient = self.offer_id(quantita_kg=100)                           # outside both periods
        self.offer_id(accept=False, quantita_kg=999)                       # never accepted: never counted
        self.accepted_days_ago(old, 35)
        self.accepted_days_ago(ancient, 90)
        self.assertEqual(self.assign(pasta, 802)[0], 200)

        body = dict(id_punto=801, nuovo_beneficiario=dict(componenti_nucleo=3),
                    righe=[dict(categoria="Pasta e Cereali", kg_distribuiti=10), dict(categoria="Frutta e Verdura", kg_distribuiti=5)])
        self.assertEqual(self.request("/api/v1/distribuzioni", body)[0], 201)
        with closing(connect()) as db, db:
            db.execute("INSERT INTO volontari(id_volontario) VALUES (7001)")
            db.execute("""INSERT INTO turni(id_turno,id_punto,id_volontario,data_turno,fascia_oraria,ore_durata,mansione,stato)
                          VALUES (7101,801,7001,?,'09:00–12:00',3,'Tri','COMPLETATO')""", ((today - timedelta(days=2)).isoformat(),))
            account = db.execute("SELECT id FROM accounts LIMIT 1").fetchone()[0]
            db.execute("INSERT INTO volunteer_attendance(shift_id,hours,verified_by) VALUES (7101,2.5,?)", (account,))

        status, report = self.request(KPI)
        self.assertEqual(status, 200)
        k = report["kpi_impatto"]
        self.assertEqual((k["kg_recuperati_totali"], k["donazioni_accettate"], k["co2_evitata_kg"], k["donatori_attivi"]), (52.5, 2, 131, 1))
        self.assertEqual((k["kg_distribuiti"], k["pasti_equivalenti_distribuiti"], k["famiglie_beneficiarie_attive"], k["distribuzioni"]), (15, 30, 1, 1))
        self.assertEqual((k["ore_volontariato_completate"], k["volontari_attivi"]), (2.5, 1))
        self.assertEqual(report["periodo_precedente"]["kg_recuperati_totali"], 7)

        self.assertEqual(report["per_categoria"], [
            dict(categoria="Pasta e Cereali", kg_recuperati=40, kg_distribuiti=10),
            dict(categoria="Frutta e Verdura", kg_recuperati=12.5, kg_distribuiti=5)])
        nord, sud = report["per_punto"]
        self.assertEqual((nord["kg_distribuiti"], nord["pasti"], nord["famiglie"], nord["ore"], nord["kg_recuperati"]), (10 + 5, 30, 1, 2.5, 0))
        self.assertEqual((sud["nome"], sud["kg_recuperati"]), ("Torino Sud", 40))
        self.assertEqual(sum(w["kg_recuperati"] for w in report["andamento"]), 52.5)
        self.assertEqual(sum(w["kg_distribuiti"] for w in report["andamento"]), 15)
        # Nord pasta went 30 → 20 kg, under its 80 kg threshold; fruit 45 → 40 kg is above 20 kg.
        self.assertEqual([(a["nome_punto"], a["categoria"], a["stato_scorte"]) for a in report["alert_scorte"]],
                         [("Torino Nord", "Pasta e Cereali", "CARENZA")])

        status, wide = self.request(f"{KPI}?dal={(today - timedelta(days=100)).isoformat()}&al={today.isoformat()}")
        self.assertEqual((status, wide["kpi_impatto"]["kg_recuperati_totali"]), (200, 159.5))
        self.assertEqual(self.request(f"{KPI}?dal=2026-02-01&al=2026-01-01")[0], 422)


if __name__ == "__main__":
    unittest.main()
