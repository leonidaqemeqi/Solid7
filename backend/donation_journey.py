"""The journey of one donation, from the offer to the families who received it.

Distributions are recorded per point and category, not per donation, so the families are traced
the way the stock moves: first in, first out. The oldest kg collected at a point leave first.
"""
from collections import deque
from contextlib import closing

from fastapi import APIRouter, Depends, HTTPException
from rbac import require_permission

MEALS_PER_KG = 2
DONE_STATES = ("RITIRATA_STOCCATA", "DISTRIBUITA")
EPS = 1e-6


def _collected_at(db, point, category):
    """Donations stored at a point for a category, with when they entered the stock."""
    return db.execute("""SELECT d.id_donazione, d.quantita_kg,
               COALESCE((SELECT MAX(l.occurred_at) FROM audit_logs l WHERE l.action='donation.collect' AND l.target_id=d.id_donazione),
                        a.accettata_il, d.data_ricezione) AS entrata
            FROM donazioni d LEFT JOIN donazioni_accettate a USING (id_donazione)
            WHERE d.id_punto=? AND d.categoria=? AND d.stato IN ('RITIRATA_STOCCATA','DISTRIBUITA')""",
                      (point, category)).fetchall()


def allocate(db, point, category, donation):
    """FIFO: the distributions (and kg) that drew on `donation` at its point."""
    events = [(r["entrata"][:10], 0, r["entrata"], r["id_donazione"], r["quantita_kg"]) for r in _collected_at(db, point, category)]
    events += [(r["data_distribuzione"], 1, "", r["id_distribuzione"], r["kg_distribuiti"]) for r in db.execute(
        """SELECT id_distribuzione, data_distribuzione, kg_distribuiti FROM distribuzioni
           WHERE id_punto=? AND categoria=?""", (point, category))]
    events.sort()
    stock, mine = deque(), []
    for _, kind, _, key, kg in events:
        if kind == 0:
            stock.append([key, kg])
            continue
        need = kg
        while need > EPS and stock:
            head = stock[0]
            take = min(need, head[1])
            if head[0] == donation:
                mine.append((key, take))
            head[1] -= take
            need -= take
            if head[1] <= EPS:
                stock.popleft()
    return mine


def journey(db, identifier):
    d = db.execute("""SELECT d.*, a.accettata_il, p.nome AS nome_punto, p.quartiere, n.nome_donatore
                      FROM donazioni d LEFT JOIN donazioni_accettate a USING (id_donazione)
                      LEFT JOIN punti_ritiro p ON p.id_punto = d.id_punto
                      LEFT JOIN donatori n ON n.id_donatore = d.id_donatore
                      WHERE d.id_donazione=?""", (identifier,)).fetchone()
    if d is None:
        return None
    audit = {r["action"]: (r["occurred_at"], r["actor"]) for r in db.execute(
        """SELECT l.action, l.occurred_at, COALESCE(pr.display_name, ac.name) AS actor FROM audit_logs l
           LEFT JOIN accounts ac ON ac.id = l.actor_id LEFT JOIN profiles pr ON pr.account_id = l.actor_id
           WHERE l.target_id=? AND l.action IN ('donation.accept','donation.assign','donation.collect') ORDER BY l.id""",
        (identifier,))}

    def when(action, fallback):
        at, actor = audit.get(action, (None, None))
        return dict(at=at or fallback, approx=at is None and fallback is not None, by=actor)

    accepted = d["accettata_il"] is not None
    stored = d["stato"] in DONE_STATES
    records = []
    if stored:
        for key, kg in allocate(db, d["id_punto"], d["categoria"], identifier):
            row = db.execute("""SELECT x.data_distribuzione, b.componenti_nucleo, b.fascia_eta, b.quartiere_residenza
                                FROM distribuzioni x JOIN beneficiari b USING (id_beneficiario_anonimo)
                                WHERE x.id_distribuzione=?""", (key,)).fetchone()
            records.append(dict(data=row["data_distribuzione"], kg=round(kg, 2), persone=row["componenti_nucleo"],
                                quartiere=row["quartiere_residenza"], famiglia=key))
    given = round(sum(r["kg"] for r in records), 2)
    households = {db.execute("SELECT id_beneficiario_anonimo FROM distribuzioni WHERE id_distribuzione=?", (r["famiglia"],)).fetchone()[0]
                  for r in records}
    people = sum(r["persone"] or 0 for r in {r["famiglia"]: r for r in records}.values())
    for r in records:
        del r["famiglia"]  # households stay anonymous: no identifier leaves the server
    complete = stored and given >= d["quantita_kg"] - 0.05

    steps = [
        dict(key="offered", done=True, at=d["data_ricezione"], approx=False, by=d["nome_donatore"]),
        dict(key="accepted", done=accepted, **(when("donation.accept", d["accettata_il"]) if accepted else {})),
        dict(key="assigned", done=d["id_punto"] is not None,
             **(when("donation.assign", d["accettata_il"] if stored else None) if d["id_punto"] is not None else {})),
        dict(key="collected", done=stored, **(when("donation.collect", d["accettata_il"]) if stored else {})),
        dict(key="distributed", done=complete, partial=bool(records) and not complete,
             at=max((r["data"] for r in records), default=None), approx=False, by=None),
    ]
    if d["stato"] == "SCADUTA":
        steps = [s for s in steps if s["done"]] + [dict(key="expired", done=True, at=d["data_scadenza"], approx=False, by=None)]
    else:
        current = next((s for s in steps if not s["done"]), None)
        for s in steps:
            s["state"] = "done" if s["done"] else "current" if s is current else "todo"
    for s in steps:
        s.setdefault("state", "done")
        s.setdefault("at", None)
        s.setdefault("approx", False)
        s.setdefault("by", None)
        s.pop("done")

    return dict(
        id_donazione=identifier, descrizione_prodotto=d["descrizione_prodotto"], categoria=d["categoria"],
        quantita_kg=d["quantita_kg"], stato="ACCETTATA" if accepted and d["stato"] == "IN_ATTESA" else d["stato"],
        data_scadenza=d["data_scadenza"], punto=dict(nome=d["nome_punto"], quartiere=d["quartiere"]) if d["nome_punto"] else None,
        steps=steps,
        impatto=dict(kg_distribuiti=given, kg_in_stock=round(max(0.0, d["quantita_kg"] - given), 2) if stored else 0,
                     famiglie=len(households), persone=people, pasti=round(given * MEALS_PER_KG)),
        distribuzioni=sorted(records, key=lambda r: r["data"]),
    )


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/donazioni")

    @router.get("/{identifier}/percorso")
    def path(identifier: int, account=Depends(current)):
        """A donor sees their own donations; coordinators see every donation."""
        coordinator = "donations.read_all" in account.get("permissions", ())
        if not coordinator:
            require_permission(account, "donations.read_own")
        with closing(connect()) as db:
            owner = db.execute("SELECT id_donatore FROM donazioni WHERE id_donazione=?", (identifier,)).fetchone()
            if owner is None or (not coordinator and owner[0] != account["id"]):
                raise HTTPException(404, "Don introuvable.")
            return journey(db, identifier)

    return router
