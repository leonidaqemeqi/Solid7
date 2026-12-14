"""Composition root: builds the FastAPI app, runs the startup migrations and mounts every router.

Each domain module exposes the same two hooks:
- `install(db)`: idempotent schema/data migration, run once at startup in the order below;
- `routes(connect, current_user)`: returns an APIRouter; dependencies are injected, never imported.

Run with:  python -m uvicorn app.main:app --host 127.0.0.1 --port 8000   (from backend/)
"""
from contextlib import asynccontextmanager, closing

from fastapi import FastAPI

from app.accounts import photos, profiles
from app.ai import communications
from app.admin import backoffice
from app.core import config
from app.db import numeric_ids, schema
from app.db.connection import connect
from app.donations import acceptance, donor_dashboard, journey, lifecycle, offers
from app.logistics import coordinator_settings, distributions, forecast, pickup_points, reports, stock_adjustments, trends
from app.messaging import chat
from app.public import demo_access, site
from app.security import account_security, auth
from app.shared import notifications
from app.volunteers import bookings, dashboard, missions, planning


def migrate(db):
    """Startup migrations. Order matters: later steps rely on tables created by earlier ones."""
    schema.create_if_empty(db)
    auth.install(db)                 # accounts, sessions, roles, permissions, auth_migrations
    dashboard.install(db)
    acceptance.install(db)           # commits: numeric_ids rewrites the tables below
    numeric_ids.migrate(db)
    for module in (missions, offers, pickup_points, distributions, planning, reports,
                   coordinator_settings, notifications, lifecycle, stock_adjustments, backoffice, photos, forecast,
                   communications, chat):
        module.install(db)
    photos.install_covers(db)
    lifecycle.expire_overdue(db)


@asynccontextmanager
async def lifespan(app):
    if not config.skip_migrate():  # Vercel + Turso: scripts/turso_push.py migrates once, not every start
        with closing(connect()) as db, db:
            migrate(db)
    yield


app = FastAPI(title="Buby Solidale", lifespan=lifespan)

current_user = auth.configure(connect)

app.include_router(auth.router)
for module in (offers, donor_dashboard, bookings, missions, dashboard, profiles, pickup_points,
               distributions, planning, reports, coordinator_settings, account_security, notifications,
               journey, lifecycle, stock_adjustments, photos, backoffice, forecast, trends, communications, chat):
    app.include_router(module.routes(connect, current_user))
for module in (demo_access, site):   # public: no signed-in user required
    app.include_router(module.routes(connect))
app.include_router(acceptance.routes(connect, current_user))


@app.get("/health")
def health():
    return {"status": "ok"}
