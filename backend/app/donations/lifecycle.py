"""How an offer ends without reaching a point: a coordinator refuses it, or its date passes first.

A refusal lives in `donazioni_rifiutate` (the schema's stato CHECK has no refused value); the row keeps
stato IN_ATTESA, loses any acceptance and point, and every listing reports it as RIFIUTATA.
Expiry turns pending offers whose expiry date is past into SCADUTA; it runs at start-up and
whenever offers are read, so no scheduler is needed.
"""
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.shared import notifications
from app.security.rbac import require_permission
from app.core.clock import turin_today

REASONS = {
    "non_conforme": "Produit non conforme",
    "peremption": "Date de péremption trop proche",
    "quantite": "Quantité trop faible",
    "capacite": "Pas de place dans nos points",
    "injoignable": "Donateur injoignable",
    "autre": "Autre raison",
}


def install(db):
    """Migration 12: refusals and the coordinator permission to refuse."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=12").fetchone():
        return
    db.execute("""CREATE TABLE donazioni_rifiutate(
        id_donazione INTEGER PRIMARY KEY REFERENCES donazioni(id_donazione),
        motivo TEXT NOT NULL, nota TEXT NOT NULL DEFAULT '',
        rifiutata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, rifiutata_da INTEGER REFERENCES accounts(id))""")
    key = db.execute("INSERT INTO permissions(code) VALUES('donations.refuse')").lastrowid
    db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(12)")


def expire_overdue(db, today=None):
    """Pending offers (accepted or not) whose expiry date is past become SCADUTA. Call inside a transaction."""
    day = (today or turin_today()).isoformat()
    rows = db.execute("""SELECT d.id_donazione FROM donazioni d
                         WHERE d.stato='IN_ATTESA' AND d.data_scadenza IS NOT NULL AND substr(d.data_scadenza,1,10) < ?
                           AND NOT EXISTS (SELECT 1 FROM donazioni_rifiutate r WHERE r.id_donazione = d.id_donazione)""",
                      (day,)).fetchall()
    for (identifier,) in rows:
        db.execute("UPDATE donazioni SET stato='SCADUTA' WHERE id_donazione=?", (identifier,))
        notifications.donation_expired(db, identifier)
    return len(rows)


def run_expiry(connect):
    with closing(connect()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        return expire_overdue(db)


class Refusal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    motivo: Literal[tuple(REASONS)]  # type: ignore[valid-type]
    nota: str = Field(default="", max_length=300)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/donazioni")

    @router.get("/motivi-rifiuto")
    def reasons(account=Depends(current)):
        require_permission(account, "donations.refuse")
        return [dict(code=k, label=v) for k, v in REASONS.items()]

    @router.post("/{identifier}/rifiuta")
    def refuse(identifier: int, body: Refusal, account=Depends(current)):
        """Refuse an offer that has not reached a point yet, even after acceptance."""
        require_permission(account, "donations.refuse")
        note = " ".join(body.nota.split())
        if body.motivo == "autre" and not note:
            raise HTTPException(422, "Précisez la raison du refus.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT stato FROM donazioni WHERE id_donazione=?", (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Offre introuvable.")
            if db.execute("SELECT 1 FROM donazioni_rifiutate WHERE id_donazione=?", (identifier,)).fetchone():
                return {"id_donazione": identifier, "stato": "RIFIUTATA"}
            if row["stato"] != "IN_ATTESA":
                raise HTTPException(409, "Ce don a déjà été collecté ou n’est plus disponible.")
            db.execute("DELETE FROM donazioni_accettate WHERE id_donazione=?", (identifier,))
            db.execute("UPDATE donazioni SET id_punto=NULL WHERE id_donazione=?", (identifier,))
            db.execute("INSERT INTO donazioni_rifiutate(id_donazione,motivo,nota,rifiutata_da) VALUES (?,?,?,?)",
                       (identifier, body.motivo, note, account["id"]))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'donation.refuse',?)", (account["id"], identifier))
            notifications.donation_refused(db, identifier, REASONS[body.motivo], note, account["id"])
        return {"id_donazione": identifier, "stato": "RIFIUTATA"}

    return router
