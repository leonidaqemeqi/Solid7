"""Checklist task 09: the demo fixtures load into a fresh SQLite file, keep their foreign keys,
refuse to load twice and leave nothing behind when a batch fails. Synthetic data only."""
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import os
import tempfile
import unittest

from app.db.connection import connect
from tests.test_donations import local_api
from scripts import seed_demo

PASSWORD = "Local test phrase 2026"
TABLES = ("accounts", "punti_ritiro", "donazioni", "giacenze", "distribuzioni", "beneficiari", "turni", "coordinator_points")


class SeedDemoTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "fresh.sqlite")}))
        with local_api():  # starting the API creates the schema and runs every migration
            pass

    def counts(self):
        with closing(connect()) as db:
            return {t: db.execute(f"SELECT count(*) FROM {t}").fetchone()[0] for t in TABLES}

    def test_fresh_database_is_filled_once_with_valid_keys(self):
        with closing(connect()) as db:
            summary = seed_demo.seed(db, PASSWORD)
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
            alerts = db.execute("SELECT count(*) FROM giacenze WHERE stato_scorte IS NOT NULL AND stato_scorte <> 'OK'").fetchone()[0]
            pending = db.execute("SELECT count(*) FROM donazioni WHERE stato='IN_ATTESA'").fetchone()[0]
            uncovered = db.execute("SELECT count(*) FROM turni WHERE stato='SCOPERTO'").fetchone()[0]
            covered = db.execute("SELECT count(*) FROM turni WHERE stato<>'SCOPERTO'").fetchone()[0]
        self.assertEqual(summary["points"], 6)
        filled = self.counts()
        for table, rows in filled.items():
            self.assertGreater(rows, 0, table)
        self.assertGreater(alerts, 0, "stock alerts")
        self.assertGreater(pending, 0, "pending donations")
        self.assertGreater(uncovered, 0, "uncovered shifts")
        self.assertGreater(covered, 0, "covered shifts")

        with closing(connect()) as db, self.assertRaises(SystemExit):
            seed_demo.seed(db, PASSWORD)
        self.assertEqual(self.counts(), filled)

    def test_failed_batch_rolls_back(self):
        before = self.counts()
        with closing(connect()) as db, patch.object(seed_demo, "_status", side_effect=RuntimeError("broken batch")):
            with self.assertRaises(RuntimeError):
                seed_demo.seed(db, PASSWORD)
        self.assertEqual(self.counts(), before)
        with closing(connect()) as db:
            self.assertIsNone(db.execute("SELECT 1 FROM fixture_keys WHERE kind='seed' AND label='demo-v1'").fetchone())


if __name__ == "__main__":
    unittest.main()
