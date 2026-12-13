"""Donation offers seen by both sides: the donor submits, the coordinator lists and accepts.

Accepted offers live in `donazioni_accettate` (one row per offer), so the base `donazioni`
table keeps the state machine owned by `lifecycle`.
"""
from contextlib import closing
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.donations import lifecycle, offers
from app.donations.offers import Offer
from app.security.rbac import require_permission
from app.shared import notifications

DEMO_DONOR = "DON_DEMO"


def install(db):
    db.execute("""CREATE TABLE IF NOT EXISTS donazioni_accettate (
        id_donazione TEXT PRIMARY KEY REFERENCES donazioni(id_donazione),
        unita INTEGER CHECK(unita > 0),
        accettata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )""")
    if not db.execute("SELECT 1 FROM auth_migrations WHERE version=4").fetchone():
        db.execute("INSERT OR IGNORE INTO donatori(id_donatore,nome_donatore) VALUES (?,?)", (DEMO_DONOR, "Donateur démo"))
    db.commit()


class Acceptance(BaseModel):
    unita: Annotated[int, Field(gt=0, strict=True)] | None = None


def routes(connect, current_user):
    router = APIRouter(prefix="/api/v1", tags=["donations"])

    @router.post("/donazioni", status_code=201)
    def create_offer(offer: Offer, account=Depends(current_user)):
        require_permission(account, "donations.create")
        with closing(connect()) as db, db:
            offers.ensure_donor(db, account)
            identifier = offers.insert_item(db, account['id'], offer)
            notifications.offers_submitted(db, account['id'], [identifier], account['id'])
        return {"id_donazione": identifier, "stato": "IN_ATTESA"}

    @router.get("/donazioni")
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
        lifecycle.run_expiry(connect)
        with closing(connect()) as db:
            return [{k: row[k] for k in row.keys() if k != "ordine"}
                    for row in db.execute(query + " ORDER BY ordine DESC", values)]

    @router.post("/donazioni/{identifier}/accetta")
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

    @router.get("/besoins/progres")
    def accepted_totals():
        with closing(connect()) as db:
            rows = db.execute("""SELECT categoria, ROUND(SUM(CASE WHEN categoria = 'Beni Prima Necessità (Igiene)'
                THEN a.unita ELSE d.quantita_kg END), 3) AS quantita
                FROM donazioni_accettate a JOIN donazioni d USING(id_donazione) WHERE d.stato != 'SCADUTA' GROUP BY categoria""")
            return {row["categoria"]: row["quantita"] for row in rows}

    return router
