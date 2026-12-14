"""A Turso (remote libSQL) connection that behaves like the sqlite3 one the rest of the backend uses.

Used on Vercel, where server instances share no disk: every instance reads and writes the same
database. It speaks Turso's "Hrana over HTTP" protocol (POST /v2/pipeline) with the standard
library only, so it needs no native driver.

What it keeps from sqlite3, because the code relies on it:
- rows that read by position or by column name (sqlite3.Row), dict(row), iteration;
- the legacy transaction rule: a transaction opens before the first INSERT/UPDATE/DELETE/REPLACE,
  or with an explicit BEGIN, and `with db:` commits it (or rolls it back on an exception);
- sqlite3.IntegrityError for constraint failures, sqlite3.OperationalError for the rest;
- cursor.lastrowid, cursor.rowcount, cursor.description, executemany, executescript.

Outside a transaction each statement is one HTTP request on a fresh stream. Inside one, the
statements share a stream (the "baton") until COMMIT or ROLLBACK.
"""
import base64
import http.client
import json
import re
import sqlite3
import threading
from urllib.parse import urlsplit

_DML = re.compile(r"^\s*(INSERT|UPDATE|DELETE|REPLACE)\b", re.I)
_BEGIN = re.compile(r"^\s*BEGIN\b", re.I)
_END = re.compile(r"^\s*(COMMIT|END|ROLLBACK)\b(?!\s+TO\b)", re.I)
_FOREIGN_KEYS = re.compile(r"^\s*PRAGMA\s+foreign_keys\s*=", re.I)
_local = threading.local()


class Row(tuple):
    """Like sqlite3.Row: by index, by (case-insensitive) column name, and dict(row)."""

    def __new__(cls, values, names, index):
        row = super().__new__(cls, values)
        row._names, row._index = names, index
        return row

    def __getitem__(self, key):
        if isinstance(key, str):
            try:
                key = self._index[key.lower()]
            except KeyError:
                raise IndexError("No item with that key") from None
        return super().__getitem__(key)

    def keys(self):
        return list(self._names)


class Cursor:
    def __init__(self, result=None, *, dml=False):
        result = result or {}
        names = [c.get("name") or "" for c in result.get("cols", [])]
        index = {}
        for position, name in enumerate(names):
            index.setdefault(name.lower(), position)
        self._rows = [Row([_decode(v) for v in raw], names, index) for raw in result.get("rows", [])]
        self._next = 0
        self.description = tuple((n, None, None, None, None, None, None) for n in names) or None
        self.rowcount = result.get("affected_row_count", 0) if dml else -1
        last = result.get("last_insert_rowid")
        self.lastrowid = int(last) if last is not None else None

    def fetchone(self):
        if self._next >= len(self._rows):
            return None
        self._next += 1
        return self._rows[self._next - 1]

    def fetchall(self):
        rows, self._next = self._rows[self._next:], len(self._rows)
        return rows

    def fetchmany(self, size=1):
        rows = self._rows[self._next:self._next + size]
        self._next += len(rows)
        return rows

    def __iter__(self):
        while (row := self.fetchone()) is not None:
            yield row

    def close(self):
        pass


class Connection:
    row_factory = None  # accepted and ignored: rows are always Row

    def __init__(self, url, token):
        parts = urlsplit(url.replace("libsql://", "https://", 1))
        self._secure = parts.scheme == "https"
        self._host = parts.netloc
        self._base = parts.path.rstrip("/")
        self._token = token
        self._baton = None
        self._setup = []           # sent at the start of every new stream (connection settings)
        self.in_transaction = False

    # --- transport ---------------------------------------------------------------------------

    def _http(self):
        key = (self._secure, self._host)
        pool = getattr(_local, "pool", None)
        if pool is None:
            pool = _local.pool = {}
        if key not in pool:
            kind = http.client.HTTPSConnection if self._secure else http.client.HTTPConnection
            pool[key] = kind(self._host, timeout=30)
        return pool[key]

    def _post(self, body):
        payload = json.dumps(body).encode()
        headers = {"Content-Type": "application/json"}
        if self._token:
            headers["Authorization"] = "Bearer " + self._token
        for attempt in (1, 2):  # a kept-alive connection the server closed: retry once on a new one
            connection = self._http()
            try:
                connection.request("POST", self._base + "/v2/pipeline", payload, headers)
                response = connection.getresponse()
                data = response.read()
            except (http.client.HTTPException, OSError):
                connection.close()
                _local.pool.pop((self._secure, self._host), None)
                if attempt == 2 or self._baton:
                    raise sqlite3.OperationalError("Turso unreachable")
                continue
            if response.status != 200:
                raise sqlite3.OperationalError(f"Turso HTTP {response.status}: {data[:200]!r}")
            return json.loads(data)

    def _pipeline(self, requests, *, keep):
        """Runs requests on the current stream (or a new one). Returns their results, in order."""
        fresh = self._baton is None
        head = [_execute(sql, ()) for sql in self._setup] if fresh else []
        tail = [] if keep else [{"type": "close"}]
        answer = self._post({"baton": self._baton, "requests": head + requests + tail})
        self._baton = answer.get("baton") if keep else None
        if answer.get("base_url"):
            parts = urlsplit(answer["base_url"])
            self._host, self._base = parts.netloc, parts.path.rstrip("/")
        results = answer["results"][len(head):len(head) + len(requests)]
        for result in answer["results"][:len(head)]:
            _check(result)
        return results

    # --- sqlite3 API ---------------------------------------------------------------------------

    def execute(self, sql, parameters=()):
        if _FOREIGN_KEYS.match(sql) and not self.in_transaction:
            self._setup = [s for s in self._setup if not _FOREIGN_KEYS.match(s)] + [sql]
            return Cursor()
        requests, dml = [], bool(_DML.match(sql))
        if dml and not self.in_transaction:
            requests.append(_execute("BEGIN", ()))
        requests.append(_execute(sql, parameters))
        opening = dml or bool(_BEGIN.match(sql))
        keep = (self.in_transaction or opening) and not _END.match(sql)
        results = self._pipeline(requests, keep=keep)
        for result in results[:-1]:
            _check(result)
        if len(requests) == 2:
            self.in_transaction = True
        try:
            cursor = Cursor(_check(results[-1])["result"], dml=dml)
        finally:
            if _BEGIN.match(sql):
                self.in_transaction = True
            elif _END.match(sql):
                self.in_transaction = False
        return cursor

    def executemany(self, sql, seq_of_parameters):
        statements = [_execute(sql, p) for p in seq_of_parameters]
        if not statements:
            return Cursor(dml=True)
        dml = bool(_DML.match(sql))
        if dml and not self.in_transaction:
            statements.insert(0, _execute("BEGIN", ()))
        results = self._pipeline(statements, keep=True)
        if dml:
            self.in_transaction = True
        total = 0
        for result in results:
            total += _check(result)["result"].get("affected_row_count", 0)
        cursor = Cursor(dml=True)
        cursor.rowcount = total
        return cursor

    def executescript(self, script):
        if self.in_transaction:
            self.commit()
        _check(self._pipeline([{"type": "sequence", "sql": script}], keep=False)[0])
        return Cursor()

    def commit(self):
        if self.in_transaction:
            self.in_transaction = False
            _check(self._pipeline([_execute("COMMIT", ())], keep=False)[0])

    def rollback(self):
        if self.in_transaction:
            self.in_transaction = False
            _check(self._pipeline([_execute("ROLLBACK", ())], keep=False)[0])

    def close(self):
        if self._baton:
            try:
                self._pipeline([], keep=False)  # closes the stream: an open transaction is dropped
            except sqlite3.Error:
                pass
        self._baton, self.in_transaction = None, False

    def __enter__(self):
        return self

    def __exit__(self, kind, value, traceback):
        if kind is None:
            self.commit()
        else:
            self.rollback()
        return False


def connect(url, token):
    return Connection(url, token)


# --- values ------------------------------------------------------------------------------------

def _encode(value):
    if value is None:
        return {"type": "null"}
    if isinstance(value, bool):
        return {"type": "integer", "value": str(int(value))}
    if isinstance(value, int):
        return {"type": "integer", "value": str(value)}
    if isinstance(value, float):
        return {"type": "float", "value": value}
    if isinstance(value, str):
        return {"type": "text", "value": value}
    if isinstance(value, (bytes, bytearray, memoryview)):
        return {"type": "blob", "base64": base64.b64encode(bytes(value)).decode()}
    raise sqlite3.ProgrammingError(f"Unsupported parameter type: {type(value).__name__}")


def _decode(value):
    kind = value.get("type")
    if kind == "integer":
        return int(value["value"])
    if kind == "float":
        return float(value["value"])
    if kind == "text":
        return value["value"]
    if kind == "blob":
        data = value.get("base64", "")
        return base64.b64decode(data + "=" * (-len(data) % 4))
    return None


def _execute(sql, parameters):
    if isinstance(parameters, dict):
        named = [{"name": ":" + k, "value": _encode(v)} for k, v in parameters.items()]
        return {"type": "execute", "stmt": {"sql": sql, "named_args": named, "want_rows": True}}
    return {"type": "execute", "stmt": {"sql": sql, "args": [_encode(v) for v in parameters], "want_rows": True}}


def _check(result):
    if result.get("type") == "error":
        error = result.get("error", {})
        message, code = error.get("message", "Turso error"), error.get("code") or ""
        if "CONSTRAINT" in code or "constraint failed" in message:
            raise sqlite3.IntegrityError(message)
        raise sqlite3.OperationalError(message)
    return result["response"]
