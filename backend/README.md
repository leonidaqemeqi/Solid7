# Buby Solidale local donation demo

From backend, install dependencies in a Python virtual environment with `python -m pip install -r requirements.txt`, then run `python -m uvicorn main:app --host 127.0.0.1 --port 8000`. From frontend run `npm ci` and `npm start`. Open /faire-un-don. The development proxy forwards /api to port 8000.

The demo uses one synthetic donor and a local SQLite database. Set SOLID7_DB to use a separate database. A new empty database is initialized from database/buby_solidale.sql at startup. API documentation is available at /docs and readiness can be checked at /health.

Run the HTTP acceptance tests from this directory with `python -m unittest -v test_donations`. The tests start their own server and create a temporary SQLite database.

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

    python invite_coordinator.py

Share the generated invitation privately with the coordinator. It expires in 24 hours and
can register one account. Sessions last eight hours. For HTTPS deployments behind a TLS
proxy, set SOLID7_SECURE_COOKIE=1. Existing demo donations remain visible to coordinators;
each new donor sees their own records.

Authenticated profile and permission contracts are documented in [Personal profiles](../docs/profile-contract.md).

## Rich demo data

`seed_demo.py` adds about four months of activity to the local database: 6 pickup points,
3 coordinators, 12 donors (individuals and businesses), 15 volunteers, ~345 donations in every state
(to validate, to assign, on the way, collected, expired), stock with shortages and waste risks,
~1 200 distributions to 90 anonymous households and ~800 volunteer shifts. Every seeded account
uses an `@bubby.test` address and the same demo password, taken from `SEED_PASSWORD` or asked
on the terminal. It runs once per database; back up `demo.sqlite` first.

```bash
SEED_PASSWORD='...' .venv/Scripts/python.exe seed_demo.py
```

To try the administrator back office on the demo database, add `admin@bubby.test` with the same password:
`SEED_PASSWORD=… .venv/Scripts/python.exe seed_admin.py`, then open `/admin`. See `docs/admin-back-office.md`.

To give every account an illustrated profile photo and a cover banner (drawn locally, stored in the database; accounts that already have their own keep them):
`.venv/Scripts/python.exe seed_images.py` (add `--force` to redraw everything).

### Espace démo

`SOLID7_DEMO=1` turns on `/api/v1/demo` (set by `start-dev.bat`): the public `/demo` page then signs in to the
most active seeded `@bubby.test` donor, volunteer or coordinator in one click. Leave it unset anywhere else.

### Input files

`../backend/.venv/Scripts/python.exe ../data-ai-engine/validate_inputs.py` checks the cleaned CSV files
(columns, kg, dates, categories, pickup-point keys) before any import; it reports and imports nothing.
