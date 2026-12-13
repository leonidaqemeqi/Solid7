"""The app runs on the data team's cleaned files: counts and KPIs match the CSV files themselves."""
import csv
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.request import Request, build_opener, HTTPCookieProcessor
from http.cookiejar import CookieJar

from app.core.config import REPO_ROOT
from scripts.import_clean_data import build
from tests.test_donations import local_api

DATA = REPO_ROOT / "data-ai-engine" / "processed_data"


def rows(name):
    with open(DATA / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


class ImportCleanDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.path = Path(cls.directory.name) / "clean.sqlite"
        cls.counts = build(cls.path, "Local clean data 2026")

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def test_every_cleaned_row_is_loaded(self):
        self.assertEqual(self.counts["donazioni"], len(rows("donazioni_clean.csv")))
        self.assertEqual(self.counts["distribuzioni"], len(rows("distribuzioni_clean.csv")))
        self.assertEqual(self.counts["turni"], len(rows("turni_clean.csv")))
        self.assertEqual(self.counts["giacenze"], len(rows("giacenze_clean.csv")))
        donors = {r["id_donatore"] for r in rows("donazioni_clean.csv")}
        volunteers = {r["id_volontario"] for r in rows("turni_clean.csv")} - {"", "NON_ASSEGNATO"}  # open shifts
        self.assertEqual(self.counts["accounts"], len(donors) + len(volunteers) + 1)  # + coordination

    def test_api_figures_match_the_files(self):
        donations = rows("donazioni_clean.csv")
        collected = [r for r in donations if r["stato"] != "In Attesa di Ritiro"]
        given = rows("distribuzioni_clean.csv")
        with patch.dict(os.environ, {"SOLID7_DB": str(self.path), "SOLID7_DEMO": "1"}), local_api() as url:
            client = build_opener(HTTPCookieProcessor(CookieJar()))

            def call(path, payload=None):
                data = json.dumps(payload).encode() if payload is not None else None
                request = Request(url + path, data=data, headers={"Content-Type": "application/json"})
                return json.loads(client.open(request, timeout=10).read())

            self.assertEqual({r["role"] for r in call("/api/v1/demo")["roles"]}, {"donor", "volunteer", "coordinator"})
            call("/api/v1/demo/coordinator", {})
            kpi = call("/api/v1/kpi?dal=2026-01-01&al=2026-12-31")["kpi_impatto"]
        self.assertAlmostEqual(kpi["kg_recuperati_totali"], sum(float(r["quantita_kg"]) for r in collected), places=1)
        self.assertEqual(kpi["donazioni_accettate"], len(collected))
        self.assertAlmostEqual(kpi["kg_distribuiti"], sum(float(r["kg_distribuiti"]) for r in given), places=1)
        self.assertEqual(kpi["famiglie_beneficiarie_attive"], len({r["id_beneficiario_anonimo"] for r in given}))


if __name__ == "__main__":
    unittest.main()
