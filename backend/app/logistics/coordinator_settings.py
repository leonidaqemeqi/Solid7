"""Coordinator settings: pickup points (name, district, capacity), stock thresholds and the points a coordinator follows."""
from contextlib import closing
from typing import get_args

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.logistics.distributions import _status
from app.donations.offers import Category
from app.logistics.pickup_points import _incoming
from app.security.rbac import require_permission

PERMISSIONS = ("settings.manage",)
CATEGORIES = get_args(Category)
DEFAULT_THRESHOLD = 50.0  # the schema default for giacenze.soglia_minima_kg


def install(db):
    """Migration 10: coordinator permission for network settings. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=10").fetchone():
        return
    for code in PERMISSIONS:
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(10)")


class PointBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nome: str = Field(min_length=2, max_length=80)
    quartiere: str = Field(min_length=2, max_length=60)
    capacita_max_kg: float = Field(gt=0, le=100000)

    @field_validator("nome", "quartiere")
    @classmethod
    def strip(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Deux caractères au moins.")
        return " ".join(v.split())


class Threshold(BaseModel):
    model_config = ConfigDict(extra="forbid")
    categoria: Category
    soglia_minima_kg: float = Field(ge=0, le=10000)


class Thresholds(BaseModel):
    model_config = ConfigDict(extra="forbid")
    soglie: list[Threshold] = Field(min_length=1, max_length=len(CATEGORIES))


class MyPoints(BaseModel):
    model_config = ConfigDict(extra="forbid")
    punti: list[int] = Field(max_length=50)


def _settings(db, account_id):
    points = []
    for p in db.execute("SELECT * FROM punti_ritiro ORDER BY nome, id_punto").fetchall():
        rows = {r["categoria"]: r for r in db.execute(
            "SELECT categoria, soglia_minima_kg, quantita_disponibile_kg FROM giacenze WHERE id_punto=?", (p["id_punto"],))}
        stock = sum(r["quantita_disponibile_kg"] for r in rows.values())
        points.append(dict(
            id_punto=p["id_punto"], nome=p["nome"], quartiere=p["quartiere"], capacita_max_kg=p["capacita_max_kg"],
            stock_kg=round(stock, 3), in_arrivo_kg=round(_incoming(db, p["id_punto"]), 3),
            soglie=[dict(categoria=c, soglia_minima_kg=rows[c]["soglia_minima_kg"] if c in rows else DEFAULT_THRESHOLD,
                         disponibile_kg=rows[c]["quantita_disponibile_kg"] if c in rows else 0, configurata=c in rows)
                    for c in CATEGORIES]))
    mine = [r[0] for r in db.execute("SELECT point_id FROM coordinator_points WHERE account_id=? ORDER BY point_id", (account_id,))]
    return dict(punti=points, miei_punti=mine, soglia_predefinita_kg=DEFAULT_THRESHOLD)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    @router.get("/impostazioni")
    def read(account=Depends(current)):
        require_permission(account, "points.read")
        with closing(connect()) as db:
            return _settings(db, account["id"])

    @router.post("/punti-ritiro", status_code=201)
    def create(body: PointBody, account=Depends(current)):
        require_permission(account, "settings.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if db.execute("SELECT 1 FROM punti_ritiro WHERE lower(nome)=lower(?)", (body.nome,)).fetchone():
                raise HTTPException(409, "Un point porte déjà ce nom.")
            key = db.execute("INSERT INTO punti_ritiro(nome,quartiere,capacita_max_kg) VALUES (?,?,?)",
                             (body.nome, body.quartiere, body.capacita_max_kg)).lastrowid
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'point.create',?)", (account["id"], key))
            return next(p for p in _settings(db, account["id"])["punti"] if p["id_punto"] == key)

    @router.put("/punti-ritiro/{identifier}")
    def update(identifier: int, body: PointBody, account=Depends(current)):
        require_permission(account, "settings.manage")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (identifier,)).fetchone():
                raise HTTPException(404, "Point de retrait introuvable.")
            if db.execute("SELECT 1 FROM punti_ritiro WHERE lower(nome)=lower(?) AND id_punto!=?", (body.nome, identifier)).fetchone():
                raise HTTPException(409, "Un point porte déjà ce nom.")
            used = db.execute("SELECT COALESCE(SUM(quantita_disponibile_kg),0) FROM giacenze WHERE id_punto=?", (identifier,)).fetchone()[0]
            used += _incoming(db, identifier)
            if body.capacita_max_kg + 1e-9 < used:
                raise HTTPException(409, f"Capacité trop basse : {round(used, 1)} kg sont déjà en stock ou en route.")
            db.execute("UPDATE punti_ritiro SET nome=?, quartiere=?, capacita_max_kg=? WHERE id_punto=?",
                       (body.nome, body.quartiere, body.capacita_max_kg, identifier))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'point.update',?)", (account["id"], identifier))
            return next(p for p in _settings(db, account["id"])["punti"] if p["id_punto"] == identifier)

    @router.put("/punti-ritiro/{identifier}/soglie")
    def thresholds(identifier: int, body: Thresholds, account=Depends(current)):
        """Set minimum stock per category; the stock status is recomputed at once."""
        require_permission(account, "settings.manage")
        if len({t.categoria for t in body.soglie}) != len(body.soglie):
            raise HTTPException(422, "Chaque catégorie ne peut apparaître qu’une fois.")
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (identifier,)).fetchone():
                raise HTTPException(404, "Point de retrait introuvable.")
            for t in body.soglie:
                db.execute("""INSERT INTO giacenze(id_punto,categoria,soglia_minima_kg) VALUES (?,?,?)
                              ON CONFLICT(id_punto,categoria) DO UPDATE SET soglia_minima_kg=excluded.soglia_minima_kg""",
                           (identifier, t.categoria, t.soglia_minima_kg))
                _status(db, identifier, t.categoria)
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'point.thresholds',?)", (account["id"], identifier))
            return next(p for p in _settings(db, account["id"])["punti"] if p["id_punto"] == identifier)

    @router.put("/impostazioni/miei-punti")
    def my_points(body: MyPoints, account=Depends(current)):
        """The points this coordinator is referent for (shown as « Référent » on the points page)."""
        require_permission(account, "points.read")
        chosen = sorted(set(body.punti))
        with closing(connect()) as db, db:
            db.execute("BEGIN IMMEDIATE")
            known = {r[0] for r in db.execute("SELECT id_punto FROM punti_ritiro")}
            if any(p not in known for p in chosen):
                raise HTTPException(422, "Point de retrait inconnu.")
            db.execute("DELETE FROM coordinator_points WHERE account_id=?", (account["id"],))
            db.executemany("INSERT INTO coordinator_points(account_id,point_id) VALUES (?,?)", [(account["id"], p) for p in chosen])
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,'coordinator.points',?)", (account["id"], account["id"]))
        return {"miei_punti": chosen}

    return router
