"""A local stand-in for Turso's HTTP API (Hrana v2 pipeline) over the SQLite file of SOLID7_DB.

Lets the whole test suite run through app.db.turso without a Turso account:
    python -m tests.hrana_fake            (runs every test with SOLID7_TURSO_URL set to this server)
It implements only what app.db.turso sends: execute, sequence and close requests, and batons.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import base64
import json
import os
import secrets
import sqlite3
import sys
import threading
import unittest

from app.core.config import database_path

_streams = {}
_lock = threading.Lock()


def _value(v):
    kind = v["type"]
    if kind == "integer":
        return int(v["value"])
    if kind == "float":
        return float(v["value"])
    if kind == "text":
        return v["value"]
    if kind == "blob":
        return base64.b64decode(v["base64"])
    return None


def _out(v):
    if v is None:
        return {"type": "null"}
    if isinstance(v, int):
        return {"type": "integer", "value": str(v)}
    if isinstance(v, float):
        return {"type": "float", "value": v}
    if isinstance(v, bytes):
        return {"type": "blob", "base64": base64.b64encode(v).decode().rstrip("=")}
    return {"type": "text", "value": v}


def _run(db, request):
    try:
        if request["type"] == "sequence":
            db.executescript(request["sql"])
            return {"type": "ok", "response": {"type": "sequence"}}
        stmt = request["stmt"]
        if "named_args" in stmt:
            args = {a["name"].lstrip(":"): _value(a["value"]) for a in stmt["named_args"]}
        else:
            args = [_value(a) for a in stmt.get("args", [])]
        before = db.total_changes
        cursor = db.execute(stmt["sql"], args)
        rows = cursor.fetchall()
        cols = [{"name": d[0], "decltype": None} for d in cursor.description or ()]
        return {"type": "ok", "response": {"type": "execute", "result": {
            "cols": cols, "rows": [[_out(v) for v in row] for row in rows],
            "affected_row_count": db.total_changes - before,
            "last_insert_rowid": str(cursor.lastrowid) if cursor.lastrowid else None}}}
    except sqlite3.Error as error:
        code = "SQLITE_CONSTRAINT" if isinstance(error, sqlite3.IntegrityError) else "SQLITE_ERROR"
        return {"type": "error", "error": {"message": str(error), "code": code}}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep-alive, as Turso does
    def log_message(self, *args):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        with _lock:
            db = _streams.pop(body["baton"], None) if body["baton"] else None
        if db is None:
            db = sqlite3.connect(database_path(), isolation_level=None, check_same_thread=False)
        results, closed = [], False
        for request in body["requests"]:
            if request["type"] == "close":
                closed = True
                results.append({"type": "ok", "response": {"type": "close"}})
            else:
                results.append(_run(db, request))
        baton = None
        if closed:
            db.close()
        else:
            baton = secrets.token_hex(8)
            with _lock:
                _streams[baton] = db
        data = json.dumps({"baton": baton, "base_url": None, "results": results}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def serve():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":
    server = serve()
    os.environ["SOLID7_TURSO_URL"] = f"http://127.0.0.1:{server.server_port}"
    suite = unittest.defaultTestLoader.discover("tests", top_level_dir=".")
    sys.exit(not unittest.TextTestRunner(verbosity=1).run(suite).wasSuccessful())
