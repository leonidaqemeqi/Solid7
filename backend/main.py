from contextlib import asynccontextmanager, closing
from datetime import date
from pathlib import Path
import os
import sqlite3
from typing import Annotated, Literal
import numeric_ids

from fastapi import FastAPI, HTTPException, Depends
import auth
import profiles
import volunteer_dashboard
import volunteer_missions
import volunteer_bookings
import donor_dashboard
import pickup_points
import distributions
import volunteer_planning
import reports
import coordinator_settings
import account_security
import notifications
import donation_journey
import offer_lifecycle
import stock_adjustments
import admin
import demo_access
import public_site
import profile_photos
from rbac import require_permission
from pydantic import BaseModel, ConfigDict, Field, field_validator

ROOT = Path(__file__).resolve().parents[1]
DEMO_DONOR = "DON_DEMO"

import donation_offers
from donation_offers import Offer

def connect():
    db = sqlite3.connect(os.getenv("SOLID7_DB", ROOT / "backend" / "demo.sqlite"))
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db

@asynccontextmanager
async def lifespan(app):
    with closing(connect()) as db, db:
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table'").fetchone():
            schema = (ROOT / "database/buby_solidale.sql").read_text(encoding="utf-8-sig")
            db.executescript("BEGIN;\n" + schema + "\nCOMMIT;")
        auth.install(db)
        volunteer_dashboard.install(db)
        db.execute("""CREATE TABLE IF NOT EXISTS donazioni_accettate (
            id_donazione TEXT PRIMARY KEY REFERENCES donazioni(id_donazione),
            unita INTEGER CHECK(unita > 0),
            accettata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )""")
        if not db.execute("SELECT 1 FROM auth_migrations WHERE version=4").fetchone():
            db.execute("INSERT OR IGNORE INTO donatori(id_donatore,nome_donatore) VALUES (?,?)", (DEMO_DONOR, "Donateur démo"))
        db.commit()
        numeric_ids.migrate(db)
        volunteer_missions.install(db)
        donation_offers.install(db)
        pickup_points.install(db)
        distributions.install(db)
        volunteer_planning.install(db)
        reports.install(db)
        coordinator_settings.install(db)
        notifications.install(db)
        offer_lifecycle.install(db)
        stock_adjustments.install(db)
        admin.install(db)
        profile_photos.install(db)
        profile_photos.install_covers(db)
        offer_lifecycle.expire_overdue(db)
    yield

app = FastAPI(title="Buby Solidale", lifespan=lifespan)

current_user = auth.configure(connect)
app.include_router(auth.router)
app.include_router(donation_offers.routes(connect,current_user))
app.include_router(donor_dashboard.routes(connect,current_user))
app.include_router(volunteer_bookings.routes(connect,current_user))
app.include_router(volunteer_missions.routes(connect,current_user))
app.include_router(volunteer_dashboard.routes(connect,current_user))
app.include_router(profiles.routes(connect,current_user))
app.include_router(pickup_points.routes(connect,current_user))
app.include_router(distributions.routes(connect,current_user))
app.include_router(volunteer_planning.routes(connect,current_user))
app.include_router(reports.routes(connect,current_user))
app.include_router(coordinator_settings.routes(connect,current_user))
app.include_router(account_security.routes(connect,current_user))
app.include_router(notifications.routes(connect,current_user))
app.include_router(donation_journey.routes(connect,current_user))
app.include_router(offer_lifecycle.routes(connect,current_user))
app.include_router(stock_adjustments.routes(connect,current_user))
app.include_router(profile_photos.routes(connect,current_user))
app.include_router(admin.routes(connect,current_user))
app.include_router(demo_access.routes(connect))
app.include_router(public_site.routes(connect))

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/api/v1/donazioni", status_code=201)
def create_offer(offer: Offer, account=Depends(current_user)):
    require_permission(account, "donations.create")
    with closing(connect()) as db, db:
        donation_offers.ensure_donor(db,account)
        identifier = donation_offers.insert_item(db,account['id'],offer)
        notifications.offers_submitted(db, account['id'], [identifier], account['id'])
    return {"id_donazione": identifier, "stato": "IN_ATTESA"}

@app.get("/api/v1/donazioni")
def list_offers(
    stato: Literal["IN_ATTESA", "ACCETTATA", "RIFIUTATA", "RITIRATA_STOCCATA", "DISTRIBUITA", "SCADUTA"] | None = None,
    id_punto_destinazione: int | None = None,
    account=Depends(current_user),
    vista: Literal["donatore", "coordinatore"] = "donatore",
):
    if vista == "coordinatore":
        require_permission(account, "donations.read_all")
    else:
        require_permission(account, "donations.read_own")
    conditions = []
    values = []
    if vista == "donatore":
        conditions.append("id_donatore = ?")
        values.append(account["id"])
    if stato is not None:
        conditions.append("stato = ?")
        values.append(stato)
    if id_punto_destinazione is not None:
        conditions.append("id_punto = ?")
        values.append(id_punto_destinazione)

    query = """SELECT * FROM (
        SELECT d.id_donazione, d.id_donatore, d.id_punto, d.id_punto AS id_punto_destinazione,
               d.categoria, d.deperibilita, d.descrizione_prodotto, d.quantita_kg,
               d.data_ricezione, d.data_scadenza, d.rowid AS ordine, n.nome_donatore, p.nome AS nome_punto,
               CASE WHEN r.id_donazione IS NOT NULL THEN 'RIFIUTATA'
                    WHEN a.id_donazione IS NOT NULL AND d.stato = 'IN_ATTESA' THEN 'ACCETTATA'
                    ELSE d.stato END AS stato,
               r.motivo AS motivo_rifiuto, r.nota AS nota_rifiuto
        FROM donazioni d LEFT JOIN donazioni_accettate a USING (id_donazione)
        LEFT JOIN donazioni_rifiutate r USING (id_donazione)
        LEFT JOIN donatori n ON n.id_donatore = d.id_donatore
        LEFT JOIN punti_ritiro p ON p.id_punto = d.id_punto
    )"""
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    offer_lifecycle.run_expiry(connect)
    with closing(connect()) as db:
        return [{k: row[k] for k in row.keys() if k != "ordine"}
                for row in db.execute(query + " ORDER BY ordine DESC", values)]


class Acceptance(BaseModel):
    unita: Annotated[int, Field(gt=0, strict=True)] | None = None


@app.post("/api/v1/donazioni/{identifier}/accetta")
def accept_offer(identifier: int, acceptance: Acceptance, account=Depends(current_user)):
    require_permission(account, "donations.accept")
    with closing(connect()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT categoria, stato FROM donazioni WHERE id_donazione=?", (identifier,)).fetchone()
        if row is None:
            raise HTTPException(404, "Offre introuvable")
        if db.execute("SELECT 1 FROM donazioni_rifiutate WHERE id_donazione=?", (identifier,)).fetchone():
            raise HTTPException(409, "Cette offre a été refusée.")
        if db.execute("SELECT 1 FROM donazioni_accettate WHERE id_donazione=?", (identifier,)).fetchone():
            return {"id_donazione": identifier, "accettata": True}
        if row["stato"] != "IN_ATTESA":
            raise HTTPException(409, "Cette offre ne peut plus être acceptée")
        if row["categoria"] == "Beni Prima Necessità (Igiene)" and acceptance.unita is None:
            raise HTTPException(422, "Indiquez le nombre d’unités")
        db.execute("INSERT INTO donazioni_accettate(id_donazione, unita) VALUES (?,?)",
                   (identifier, acceptance.unita))
        db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'donation.accept',?)",
                   (account["id"], identifier))
        notifications.donation_accepted(db, identifier, account["id"])
    return {"id_donazione": identifier, "accettata": True}


@app.get("/api/v1/besoins/progres")
def accepted_totals():
    with closing(connect()) as db:
        rows = db.execute("""SELECT categoria, ROUND(SUM(CASE WHEN categoria = 'Beni Prima Necessità (Igiene)'
            THEN a.unita ELSE d.quantita_kg END), 3) AS quantita
            FROM donazioni_accettate a JOIN donazioni d USING(id_donazione) WHERE d.stato != 'SCADUTA' GROUP BY categoria""")
        return {row["categoria"]: row["quantita"] for row in rows}
