"""Stock movements: collecting assigned donations into stock and distributing stock to anonymous households."""
from app.shared import notifications
from contextlib import closing
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator
from app.donations.offers import Category
from app.security.rbac import require_permission

PERMISSIONS = ("donations.collect", "distributions.read", "distributions.create")
# Contract §5.2: equivalent meals are 2 × kg for every category until the client validates another rule.
MEALS_PER_KG = 2


def install(db):
    """Migration 7: coordinator permissions for stock movements. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=7").fetchone():
        return
    for code in PERMISSIONS:
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(7)")


def _status(db, point, category):
    """Recompute stato_scorte: shortage below the threshold, waste risk when kg expire within 48 h.
    Coordinators of the point are notified when the category enters an alert state."""
    before = db.execute("SELECT stato_scorte FROM giacenze WHERE id_punto=? AND categoria=?", (point, category)).fetchone()
    db.execute("""UPDATE giacenze SET
                    kg_in_scadenza_48h = MIN(kg_in_scadenza_48h, quantita_disponibile_kg),
                    stato_scorte = CASE WHEN quantita_disponibile_kg < soglia_minima_kg THEN 'CARENZA'
                                        WHEN MIN(kg_in_scadenza_48h, quantita_disponibile_kg) > 0 THEN 'RISCHIO_SPRECO'
                                        ELSE 'OTTIMALE' END,
                    ultimo_aggiornamento = CURRENT_TIMESTAMP
                  WHERE id_punto=? AND categoria=?""", (point, category))
    after = db.execute("""SELECT stato_scorte, quantita_disponibile_kg, soglia_minima_kg, kg_in_scadenza_48h
                          FROM giacenze WHERE id_punto=? AND categoria=?""", (point, category)).fetchone()
    if after is not None:
        notifications.stock_changed(db, point, category, before[0] if before else "OTTIMALE", *after)


class NewHousehold(BaseModel):
    model_config = ConfigDict(extra="forbid")
    fascia_eta: Literal["18-30", "31-45", "46-64", "65+"] | None = None
    componenti_nucleo: int = Field(ge=1, le=20)
    quartiere_residenza: str | None = Field(default=None, max_length=60)


class Line(BaseModel):
    model_config = ConfigDict(extra="forbid")
    categoria: Category
    kg_distribuiti: float = Field(gt=0, le=1000)


class Distribution(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id_punto: int = Field(gt=0, strict=True)
    data_distribuzione: date | None = None
    id_beneficiario_anonimo: int | None = Field(default=None, gt=0)
    nuovo_beneficiario: NewHousehold | None = None
    righe: list[Line] = Field(min_length=1, max_length=7)

    @model_validator(mode="after")
    def check(self):
        if (self.id_beneficiario_anonimo is None) == (self.nuovo_beneficiario is None):
            raise ValueError("Choisissez un foyer existant ou décrivez un nouveau foyer.")
        if len({line.categoria for line in self.righe}) != len(self.righe):
            raise ValueError("Chaque catégorie ne peut apparaître qu’une fois.")
        if self.data_distribuzione and self.data_distribuzione > date.today():
            raise ValueError("La date ne peut pas être dans le futur.")
        return self


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    @router.post("/donazioni/{identifier}/ritira")
    def collect(identifier: int, account=Depends(current)):
        """An assigned donation reaches its point: its kg enter that point's stock."""
        require_permission(account, "donations.collect")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM donazioni WHERE id_donazione=?", (identifier,)).fetchone()
            if row is None:
                raise HTTPException(404, "Don introuvable.")
            if row["stato"] == "RITIRATA_STOCCATA":
                return {"id_donazione": identifier, "id_punto": row["id_punto"], "stato": row["stato"]}
            if row["stato"] != "IN_ATTESA":
                raise HTTPException(409, "Ce don n’est plus disponible.")
            if not db.execute("SELECT 1 FROM donazioni_accettate WHERE id_donazione=?", (identifier,)).fetchone():
                raise HTTPException(409, "Acceptez l’offre avant de la collecter.")
            if row["id_punto"] is None:
                raise HTTPException(409, "Affectez le don à un point avant de le collecter.")
            soon = row["data_scadenza"] is not None and row["data_scadenza"] <= (date.today() + timedelta(days=2)).isoformat()
            kg = row["quantita_kg"]
            db.execute("""INSERT INTO giacenze(id_punto,categoria,quantita_disponibile_kg,kg_in_scadenza_48h)
                          VALUES (?,?,?,?)
                          ON CONFLICT(id_punto,categoria) DO UPDATE SET
                            quantita_disponibile_kg = quantita_disponibile_kg + excluded.quantita_disponibile_kg,
                            kg_in_scadenza_48h = kg_in_scadenza_48h + excluded.kg_in_scadenza_48h""",
                       (row["id_punto"], row["categoria"], kg, kg if soon else 0))
            _status(db, row["id_punto"], row["categoria"])
            db.execute("UPDATE donazioni SET stato='RITIRATA_STOCCATA' WHERE id_donazione=?", (identifier,))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'donation.collect',?)",
                       (account["id"], identifier))
            notifications.donation_collected(db, identifier, account["id"])
        return {"id_donazione": identifier, "id_punto": row["id_punto"], "stato": "RITIRATA_STOCCATA"}

    @router.get("/distribuzioni")
    def history(account=Depends(current), id_punto: int | None = None, giorni: int = Query(30, ge=1, le=366)):
        require_permission(account, "distributions.read")
        since = (date.today() - timedelta(days=giorni)).isoformat()
        with closing(connect()) as db:
            rows = db.execute(
                """SELECT d.id_distribuzione, d.id_punto, p.nome AS nome_punto, d.id_beneficiario_anonimo,
                          b.fascia_eta, b.componenti_nucleo, b.quartiere_residenza, d.categoria,
                          d.data_distribuzione, d.kg_distribuiti, d.pasti_equivalenti
                   FROM distribuzioni d JOIN punti_ritiro p ON p.id_punto = d.id_punto
                   JOIN beneficiari b ON b.id_beneficiario_anonimo = d.id_beneficiario_anonimo
                   WHERE d.data_distribuzione >= ? AND (? IS NULL OR d.id_punto = ?)
                   ORDER BY d.data_distribuzione DESC, d.id_distribuzione DESC LIMIT 500""",
                (since, id_punto, id_punto)).fetchall()
            return [dict(r) for r in rows]

    @router.get("/beneficiari")
    def households(account=Depends(current)):
        """Anonymous households only: an ID, an age band, the household size and a district."""
        require_permission(account, "distributions.read")
        with closing(connect()) as db:
            rows = db.execute(
                """SELECT b.*, MAX(d.data_distribuzione) AS ultima_distribuzione
                   FROM beneficiari b LEFT JOIN distribuzioni d ON d.id_beneficiario_anonimo = b.id_beneficiario_anonimo
                   GROUP BY b.id_beneficiario_anonimo ORDER BY b.id_beneficiario_anonimo DESC""").fetchall()
            return [dict(r) for r in rows]

    @router.post("/distribuzioni", status_code=201)
    def distribute(body: Distribution, account=Depends(current)):
        require_permission(account, "distributions.create")
        day = (body.data_distribuzione or date.today()).isoformat()
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (body.id_punto,)).fetchone():
                raise HTTPException(422, "Point de retrait inconnu.")
            household = body.id_beneficiario_anonimo
            if household is not None:
                if not db.execute("SELECT 1 FROM beneficiari WHERE id_beneficiario_anonimo=?", (household,)).fetchone():
                    raise HTTPException(422, "Foyer inconnu.")
            for line in body.righe:
                stock = db.execute("SELECT quantita_disponibile_kg FROM giacenze WHERE id_punto=? AND categoria=?",
                                   (body.id_punto, line.categoria)).fetchone()
                available = stock[0] if stock else 0
                if line.kg_distribuiti > available + 1e-9:
                    raise HTTPException(409, f"Stock insuffisant : {round(available, 1)} kg disponibles pour « {line.categoria} ».")
            if household is None:
                new = body.nuovo_beneficiario
                household = db.execute(
                    "INSERT INTO beneficiari(fascia_eta,componenti_nucleo,quartiere_residenza) VALUES (?,?,?)",
                    (new.fascia_eta, new.componenti_nucleo, (new.quartiere_residenza or "").strip() or None)).lastrowid
            ids, kg, meals = [], 0.0, 0
            for line in body.righe:
                portion = round(line.kg_distribuiti, 3)
                meal = round(portion * MEALS_PER_KG)
                ids.append(db.execute(
                    """INSERT INTO distribuzioni(id_punto,id_beneficiario_anonimo,categoria,data_distribuzione,
                                                 kg_distribuiti,pasti_equivalenti) VALUES (?,?,?,?,?,?)""",
                    (body.id_punto, household, line.categoria, day, portion, meal)).lastrowid)
                db.execute("""UPDATE giacenze SET quantita_disponibile_kg = MAX(0, quantita_disponibile_kg - ?)
                              WHERE id_punto=? AND categoria=?""", (portion, body.id_punto, line.categoria))
                _status(db, body.id_punto, line.categoria)
                kg, meals = kg + portion, meals + meal
            db.execute("""UPDATE punti_ritiro SET famiglie_assistite =
                            (SELECT COUNT(DISTINCT id_beneficiario_anonimo) FROM distribuzioni WHERE id_punto=?)
                          WHERE id_punto=?""", (body.id_punto, body.id_punto))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'distribution.create',?)",
                       (account["id"], ids[0]))
        return {"id_beneficiario_anonimo": household, "id_distribuzioni": ids,
                "kg_distribuiti": round(kg, 3), "pasti_equivalenti": meals}

    return router
