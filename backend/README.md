# Buby Solidale local donation demo

From backend, install dependencies in a Python virtual environment with `python -m pip install -r requirements.txt`, then run `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`. From frontend run `npm ci` and `npm start`. Open /faire-un-don. The development proxy forwards /api to port 8000.

The demo uses one synthetic donor and a local SQLite database. Set SOLID7_DB to use a separate database. A new empty database is initialized from database/buby_solidale.sql at startup. API documentation is available at /docs and readiness can be checked at /health.

Run the HTTP acceptance tests from this directory with `python -m unittest discover -s tests -t .` (all tests) or `python -m unittest -v tests.test_donations`. The tests start their own server and create a temporary SQLite database.

### Donation history and filters

GET /api/v1/donazioni defaults to the demo donor. For the local coordinator demo, use
`?vista=coordinatore` to include all donors. This selector simulates roles in the local demo.
Filter either view by `stato` and/or `id_punto_destinazione`. The latter maps to SQLite
`id_punto`. Both names are returned for compatibility. Pending unassigned offers have a
null destination. No matches return an empty array.

## Accounts

Open /inscription for donor or volunteer registration and /connexion to sign in or out.
To register a coordinator, start the API first, then run the following command from backend
in the same Python environment with the same SOLID7_DB setting:

    python -m scripts.invite_coordinator

Share the generated invitation privately with the coordinator. It expires in 24 hours and
can register one account. Sessions last eight hours. For HTTPS deployments behind a TLS
proxy, set SOLID7_SECURE_COOKIE=1. Existing demo donations remain visible to coordinators;
each new donor sees their own records.

Authenticated profile and permission contracts are documented in [Personal profiles](../docs/profile-contract.md).

## Rich demo data

`scripts/seed_demo.py` adds about four months of activity to the local database: 6 pickup points,
3 coordinators, 12 donors (individuals and businesses), 15 volunteers, ~345 donations in every state
(to validate, to assign, on the way, collected, expired), stock with shortages and waste risks,
~1 200 distributions to 90 anonymous households and ~800 volunteer shifts. Every seeded account
uses an `@bubby.test` address and the same demo password, taken from `SEED_PASSWORD` or asked
on the terminal. It runs once per database; back up `demo.sqlite` first.

```bash
SEED_PASSWORD='...' .venv/Scripts/python.exe -m scripts.seed_demo
```

To try the administrator back office on the demo database, add `admin@bubby.test` with the same password:
`SEED_PASSWORD=… .venv/Scripts/python.exe -m scripts.seed_admin`, then open `/admin`. See `docs/admin-back-office.md`.

To give every account an illustrated profile photo and a cover banner (drawn locally, stored in the database; accounts that already have their own keep them):
`.venv/Scripts/python.exe -m scripts.seed_images` (add `--force` to redraw everything).

### Espace démo

`SOLID7_DEMO=1` turns on `/api/v1/demo` (set by `start-dev.bat`): the public `/demo` page then signs in to the
most active seeded `@bubby.test` donor, volunteer or coordinator in one click. Leave it unset anywhere else.

### Input files

`../backend/.venv/Scripts/python.exe ../data-ai-engine/validate_inputs.py` checks the cleaned CSV files
(columns, kg, dates, categories, pickup-point keys) before any import; it reports and imports nothing.

## The data team's cleaned data

`scripts/import_clean_data.py` builds a separate database from `data-ai-engine/processed_data`
(5 points, 7 donors, 10 volunteers, 200 donations, 300 distributions to 251 households, 120 shifts,
35 stock rows, plus the anonymised e-mails, messages and notes). It does not touch `demo.sqlite`.

```bash
SEED_PASSWORD='...' .venv/Scripts/python.exe -m scripts.import_clean_data   # creates clean.sqlite (--replace to rebuild)
SOLID7_DB=clean.sqlite SOLID7_DEMO=1 .venv/Scripts/python.exe -m uvicorn app.main:app --port 8000
```

How it works:
1. The data team's loader (`database/popola_db.py`, function `populate`) fills the base tables, so both
   teams map the files the same way. Run on its own, it still writes `database/buby_solidale.db`.
2. The app's startup migrations run on that data, as they would on any database (numeric IDs, accounts, RBAC…).
3. History is translated into the app's terms: a collected donation counts as accepted on its reception day,
   a completed shift counts its hours as verified by the coordination.
4. Each donor and volunteer gets an `@bubby.test` account named after its code (`don.06@bubby.test`,
   `vol.105@bubby.test`), plus `coordination@bubby.test` for every point; all use `SEED_PASSWORD`.

`tests/test_import_clean_data.py` recomputes the totals from the CSV files and compares them with `GET /api/v1/kpi`.
Limits of the data: hygiene donations are given in kg only (no unit count), and the shifts end on 26 November 2026,
so no shift is open after that date.
