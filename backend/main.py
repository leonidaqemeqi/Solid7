from contextlib import asynccontextmanager, closing
from datetime import date
from pathlib import Path
import os
import sqlite3
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field, field_validator

ROOT = Path(__file__).resolve().parents[1]
DEMO_DONOR = "DON_DEMO"

class Offer(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    categoria: Literal["Pasta e Cereali", "Frutta e Verdura", "Latticini e Formaggi", "Prodotti da Forno", "Scatolame e Legumi", "Prodotti Infanzia", "Beni Prima Necessità (Igiene)"]
    deperibilita: Literal["Alta (Fresco)", "Immediata", "Lunga Conservazione", "Media Conservazione", "Non Deperibile"]
    descrizione_prodotto: Annotated[str, Field(min_length=1, max_length=250)]
    quantita_kg: Annotated[float, Field(gt=0, allow_inf_nan=False, strict=True)]
    data_scadenza: date

    @field_validator("data_scadenza", mode="before")
    @classmethod
    def calendar_date(cls, value):
        if not isinstance(value, str) or len(value) != 10 or value[4:5] != "-" or value[7:8] != "-":
            raise ValueError("Expected YYYY-MM-DD")
        return value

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
        db.execute("INSERT OR IGNORE INTO donatori(id_donatore,nome_donatore) VALUES (?,?)", (DEMO_DONOR, "Donateur démo"))
    yield

app = FastAPI(title="Buby Solidale", lifespan=lifespan)

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/api/v1/donazioni", status_code=201)
def create_offer(offer: Offer):
    identifier = uuid4().hex
    with closing(connect()) as db, db:
        db.execute("""INSERT INTO donazioni
            (id_donazione,id_donatore,categoria,deperibilita,descrizione_prodotto,quantita_kg,data_scadenza)
            VALUES (?,?,?,?,?,?,?)""", (identifier, DEMO_DONOR, offer.categoria, offer.deperibilita,
            offer.descrizione_prodotto, offer.quantita_kg, offer.data_scadenza.isoformat()))
    return {"id_donazione": identifier, "stato": "IN_ATTESA"}

@app.get("/api/v1/donazioni")
def list_offers(
    stato: Literal["IN_ATTESA", "RITIRATA_STOCCATA", "DISTRIBUITA", "SCADUTA"] | None = None,
    id_punto_destinazione: str | None = None,
    vista: Literal["donatore", "coordinatore"] = "donatore",
):
    conditions = []
    values = []
    if vista == "donatore":
        conditions.append("id_donatore = ?")
        values.append(DEMO_DONOR)
    if stato is not None:
        conditions.append("stato = ?")
        values.append(stato)
    if id_punto_destinazione is not None:
        conditions.append("id_punto = ?")
        values.append(id_punto_destinazione)

    query = "SELECT donazioni.*, id_punto AS id_punto_destinazione FROM donazioni"
    if conditions:
        query += " WHERE " + " AND ".join(conditions)
    with closing(connect()) as db:
        return [dict(row) for row in db.execute(query + " ORDER BY rowid DESC", values)]
