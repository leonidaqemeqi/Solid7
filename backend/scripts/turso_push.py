"""Copies a local SQLite database into the shared Turso database (used by the Vercel site).

    SOLID7_TURSO_URL=libsql://… SOLID7_TURSO_TOKEN=… python -m scripts.turso_push demo.sqlite [--replace]

The local file is migrated first, so Turso gets the current schema; the Vercel site does not run
migrations itself (494 small requests at every start would be too slow). After a schema change,
run this script again with --replace.
Without --replace it refuses to write into a Turso database that already has tables.
Open sessions are not copied: everybody signs in again.
"""
from contextlib import closing
import shutil
import sqlite3
import sys
import tempfile
from pathlib import Path

from app.core import config
from app.db import turso

SKIP_ROWS = {"sessions"}
BATCH_BYTES = 1_500_000


def objects(db):
    return db.execute("""SELECT type, name, tbl_name, sql FROM sqlite_master
                         WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'
                         ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 ELSE 2 END, rowid""").fetchall()


def migrated_copy(source):
    """A temporary copy of the file with every migration applied (the source is left untouched)."""
    copy = Path(tempfile.mkdtemp()) / "push.sqlite"
    shutil.copyfile(source, copy)
    from app.main import migrate
    db = sqlite3.connect(copy)
    db.row_factory = sqlite3.Row
    with closing(db), db:
        migrate(db)
    return copy


def push(source, replace=False):
    remote = config.turso()
    if not remote:
        sys.exit("SOLID7_TURSO_URL is not set.")
    local = sqlite3.connect(migrated_copy(source))
    target = turso.connect(*remote)
    target.execute("PRAGMA foreign_keys=OFF")
    existing = target.execute("""SELECT type, name FROM sqlite_master
                                 WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_litestream%'
                                   AND name NOT LIKE 'libsql_%'""").fetchall()
    if existing and not replace:
        sys.exit(f"Turso already has {len(existing)} objects: run again with --replace to overwrite them.")
    for kind, name in existing:
        if kind in ("table", "view", "trigger", "index"):
            target.execute(f'DROP {kind.upper()} IF EXISTS "{name}"')

    schema = objects(local)
    for kind, name, table, sql in schema:
        if kind == "table":
            target.execute(sql)
    for kind, name, table, sql in schema:
        if kind != "table":
            continue
        if name in SKIP_ROWS:
            continue
        columns = [r[1] for r in local.execute(f'PRAGMA table_info("{name}")')]
        insert = f'INSERT INTO "{name}" ({", ".join(chr(34) + c + chr(34) for c in columns)}) VALUES ({", ".join("?" * len(columns))})'
        batch, size, total = [], 0, 0
        for row in local.execute(f'SELECT * FROM "{name}"'):
            batch.append(tuple(row))
            size += sum(len(v) if isinstance(v, (str, bytes)) else 8 for v in row)
            if size >= BATCH_BYTES or len(batch) >= 400:
                target.executemany(insert, batch)
                target.commit()
                total += len(batch)
                batch, size = [], 0
        if batch:
            target.executemany(insert, batch)
            target.commit()
            total += len(batch)
        print(f"{name}: {total}")
    sequence = local.execute("SELECT name, seq FROM sqlite_sequence").fetchall() if local.execute(
        "SELECT 1 FROM sqlite_master WHERE name='sqlite_sequence'").fetchone() else []
    if sequence:
        target.execute("DELETE FROM sqlite_sequence")
        target.executemany("INSERT INTO sqlite_sequence(name, seq) VALUES (?, ?)", sequence)
        target.commit()
    for kind, name, table, sql in schema:
        if kind != "table":
            target.execute(sql)
    problems = target.execute("PRAGMA foreign_key_check").fetchall()
    target.close()
    print(f"Done: {sum(k == 'table' for k, *_ in schema)} tables. Foreign key problems: {len(problems)}")


if __name__ == "__main__":
    arguments = [a for a in sys.argv[1:] if not a.startswith("--")]
    push(arguments[0] if arguments else config.database_path(), replace="--replace" in sys.argv)
