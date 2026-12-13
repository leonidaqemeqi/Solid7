"""Manual stock corrections: writing off lost or spoiled food, and entering a physical count.

Every correction is kept in `rettifiche_giacenze` with the stock before and after, so the history
explains any gap between donations collected and food distributed.
"""
from contextlib import closing
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.logistics.distributions import _status
from app.donations.offers import Category
from app.security.rbac import require_permission

REASONS = {
    "avarie": "Produit abîmé",
    "perime": "Produit périmé",
    "perte": "Perte ou casse",
    "inventaire": "Inventaire physique",
    "autre": "Autre raison",
}
EPS = 1e-9


def install(db):
    """Migration 13: the corrections history and the coordinator permission."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=13").fetchone():
        return
    db.execute("""CREATE TABLE rettifiche_giacenze(
        id_rettifica INTEGER PRIMARY KEY,
        id_punto INTEGER NOT NULL REFERENCES punti_ritiro(id_punto),
        categoria TEXT NOT NULL,
        prima_kg REAL NOT NULL CHECK (prima_kg >= 0), dopo_kg REAL NOT NULL CHECK (dopo_kg >= 0),
        delta_kg REAL NOT NULL, motivo TEXT NOT NULL, nota TEXT NOT NULL DEFAULT '',
        creata_il TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, creata_da INTEGER REFERENCES accounts(id))""")
    db.execute("CREATE INDEX rettifiche_punto ON rettifiche_giacenze(id_punto, categoria, creata_il)")
    key = db.execute("INSERT INTO permissions(code) VALUES('stock.adjust')").lastrowid
    db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(13)")


class Adjustment(BaseModel):
    """`sortie`: kg leave the stock (write-off). `inventaire`: kg is the quantity counted on the shelves."""
    model_config = ConfigDict(extra="forbid")
    id_punto: int = Field(gt=0, strict=True)
    categoria: Category
    tipo: Literal["sortie", "inventaire"]
    kg: float = Field(ge=0, le=10000)
    motivo: Literal[tuple(REASONS)]  # type: ignore[valid-type]
    nota: str = Field(default="", max_length=300)

    @model_validator(mode="after")
    def check(self):
        self.nota = " ".join(self.nota.split())
        if self.tipo == "sortie" and self.kg <= 0:
            raise ValueError("Indiquez une quantité à retirer.")
        if self.tipo == "sortie" and self.motivo == "inventaire":
            raise ValueError("Pour un inventaire, saisissez la quantité comptée.")
        if self.motivo == "autre" and not self.nota:
            raise ValueError("Précisez la raison de la correction.")
        return self


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/giacenze")

    @router.post("/rettifiche", status_code=201)
    def adjust(body: Adjustment, account=Depends(current)):
        require_permission(account, "stock.adjust")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (body.id_punto,)).fetchone():
                raise HTTPException(422, "Point de retrait inconnu.")
            row = db.execute("SELECT quantita_disponibile_kg, kg_in_scadenza_48h FROM giacenze WHERE id_punto=? AND categoria=?",
                             (body.id_punto, body.categoria)).fetchone()
            before = round(row[0], 3) if row else 0.0
            if body.tipo == "sortie" and body.kg > before + EPS:
                raise HTTPException(409, f"Stock insuffisant : {before:g} kg disponibles.".replace(".", ","))
            after = round(max(0.0, before - body.kg) if body.tipo == "sortie" else body.kg, 3)
            delta = round(after - before, 3)
            if abs(delta) < EPS:
                raise HTTPException(409, "Le stock est déjà à cette quantité.")
            if row is None:
                db.execute("INSERT INTO giacenze(id_punto,categoria,quantita_disponibile_kg) VALUES (?,?,0)",
                           (body.id_punto, body.categoria))
            # Expired food leaves the "expiring within 48 h" kg first.
            soon = max(0.0, (row[1] if row else 0) - (body.kg if body.motivo == "perime" else 0))
            db.execute("""UPDATE giacenze SET quantita_disponibile_kg=?, kg_in_scadenza_48h=MIN(?, ?)
                          WHERE id_punto=? AND categoria=?""", (after, soon, after, body.id_punto, body.categoria))
            _status(db, body.id_punto, body.categoria)
            key = db.execute("""INSERT INTO rettifiche_giacenze(id_punto,categoria,prima_kg,dopo_kg,delta_kg,motivo,nota,creata_da)
                                VALUES (?,?,?,?,?,?,?,?)""",
                             (body.id_punto, body.categoria, before, after, delta, body.motivo, body.nota, account["id"])).lastrowid
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'stock.adjust',?)", (account["id"], key))
        return dict(id_rettifica=key, prima_kg=before, dopo_kg=after, delta_kg=delta)

    @router.get("/rettifiche")
    def history(account=Depends(current), id_punto: int | None = None, giorni: int = Query(90, ge=1, le=366)):
        require_permission(account, "stock.adjust")
        query = """SELECT r.id_rettifica, r.id_punto, p.nome AS punto, r.categoria, r.prima_kg, r.dopo_kg, r.delta_kg,
                          r.motivo, r.nota, r.creata_il, COALESCE(pr.display_name, ac.name) AS autore
                   FROM rettifiche_giacenze r JOIN punti_ritiro p USING (id_punto)
                   LEFT JOIN accounts ac ON ac.id = r.creata_da LEFT JOIN profiles pr ON pr.account_id = r.creata_da
                   WHERE r.creata_il >= datetime('now', ?)"""
        params = [f"-{giorni} days"]
        if id_punto is not None:
            query += " AND r.id_punto=?"
            params.append(id_punto)
        with closing(connect()) as db:
            rows = db.execute(query + " ORDER BY r.creata_il DESC, r.id_rettifica DESC LIMIT 200", params).fetchall()
        return [dict(r) | {"motivo_label": REASONS.get(r["motivo"], r["motivo"])} for r in rows]

    return router
