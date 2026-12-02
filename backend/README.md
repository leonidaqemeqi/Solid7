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
