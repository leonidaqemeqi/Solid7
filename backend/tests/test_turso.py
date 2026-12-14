"""The Turso connection (app.db.turso) keeps the sqlite3 behaviour the backend relies on.
Runs against tests.hrana_fake, a local stand-in for Turso's HTTP API. Synthetic data only."""
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
import os
import sqlite3
import tempfile
import unittest

from app.core import config
from app.db import turso
from tests import hrana_fake


class TursoConnectionTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ, {"SOLID7_DB": str(Path(directory) / "t.sqlite")}))
        server = hrana_fake.serve()
        self.addCleanup(server.shutdown)
        self.url = f"http://127.0.0.1:{server.server_port}"
        with closing(self.connect()) as db, db:
            db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, name TEXT UNIQUE, data BLOB, score REAL)")

    def connect(self):
        db = turso.connect(self.url, "")
        db.execute("PRAGMA foreign_keys=ON")
        return db

    def test_rows_read_like_sqlite3(self):
        with closing(self.connect()) as db, db:
            cursor = db.execute("INSERT INTO t(name,data,score) VALUES (?,?,?)", ("ada", b"\x00\xff", 1.5))
            self.assertEqual((cursor.lastrowid, cursor.rowcount), (1, 1))
        with closing(self.connect()) as db:
            row = db.execute("SELECT id, name AS Name, data, score FROM t").fetchone()
            self.assertEqual((row[0], row["name"], row["NAME"], row["data"], row["score"]), (1, "ada", "ada", b"\x00\xff", 1.5))
            self.assertEqual(dict(row), {"id": 1, "Name": "ada", "data": b"\x00\xff", "score": 1.5})
            self.assertEqual(db.execute("SELECT name FROM t WHERE id=?", (9,)).fetchone(), None)

    def test_with_block_commits_or_rolls_back(self):
        with self.assertRaises(RuntimeError), closing(self.connect()) as db, db:
            db.execute("INSERT INTO t(name) VALUES ('lost')")
            self.assertTrue(db.in_transaction)
            raise RuntimeError
        with closing(self.connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            db.executemany("INSERT INTO t(name) VALUES (?)", [("a",), ("b",)])
        with closing(self.connect()) as db:
            self.assertEqual([r[0] for r in db.execute("SELECT name FROM t ORDER BY id")], ["a", "b"])

    def test_constraint_errors_are_sqlite3_integrity_errors(self):
        with closing(self.connect()) as db, db:
            db.execute("INSERT INTO t(name) VALUES ('same')")
            with self.assertRaises(sqlite3.IntegrityError):
                db.execute("INSERT INTO t(name) VALUES ('same')")
            with self.assertRaises(sqlite3.OperationalError):
                db.execute("SELECT nope FROM t")

    def test_hosted_url_without_token_keeps_the_local_file(self):
        with patch.dict(os.environ, {"SOLID7_TURSO_URL": "libsql://x.turso.io", "SOLID7_TURSO_TOKEN": ""}):
            self.assertIsNone(config.turso())
        with patch.dict(os.environ, {"SOLID7_TURSO_URL": "libsql://x.turso.io", "SOLID7_TURSO_TOKEN": "t"}):
            self.assertEqual(config.turso(), ("libsql://x.turso.io", "t"))


if __name__ == "__main__":
    unittest.main()
