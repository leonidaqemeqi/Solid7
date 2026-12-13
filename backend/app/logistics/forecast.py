"""Anti-waste: forecast each point's need and the kg that will expire before they are given out.

Method (definitions in data-ai-engine/processed_data/data_dictionary.md, "Anti-spreco"):
1. Need. Daily average of the kg given out over the last 28 days (point and category). A weekday factor
   can be blended in (WEEKDAY_WEIGHT); the backtest on the cleaned data (report_sprechi.md) found the plain
   average more accurate, so its weight is 0 until there is more history.
2. Lots in stock. Stock is one total per point and category. Food leaves first in, first out, so what is
   still in stock is the most recently collected donations, up to that total. Each lot keeps the expiry
   date of its donation; stock not covered by a known donation has no date.
3. Kg at risk. Day by day over the horizon, the forecast need is served from the lot that expires first
   (FEFO). What is left of a lot after its expiry date is at risk; a lot already past its date is
   reported as expired.
"""
from contextlib import closing
from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query

from app.core.clock import turin_today
from app.security.rbac import require_permission

WINDOW_DAYS = 28
WEEKDAY_WEIGHT = 0.0  # chosen by the backtest in data-ai-engine/analisi_sprechi.py
EPS = 1e-6


def _round(v):
    return round(v + 0.0, 1)


def need_model(db, point, category, ref, weight=WEEKDAY_WEIGHT):
    """(base kg/day, weekday factors Monday..Sunday) from the 28 days ending on `ref`.
    Each factor is 1 + weight × (weekday average ÷ base − 1): weight 0 is the plain average."""
    start = ref - timedelta(days=WINDOW_DAYS - 1)
    per_day = {}
    for day, kg in db.execute(
            """SELECT data_distribuzione, SUM(kg_distribuiti) FROM distribuzioni
               WHERE id_punto=? AND categoria=? AND data_distribuzione BETWEEN ? AND ? GROUP BY data_distribuzione""",
            (point, category, start.isoformat(), ref.isoformat())):
        per_day[date.fromisoformat(day[:10])] = kg
    base = sum(per_day.values()) / WINDOW_DAYS
    if base <= EPS:
        return 0.0, [1.0] * 7
    weeks = WINDOW_DAYS // 7
    by_weekday = [0.0] * 7
    for day, kg in per_day.items():
        by_weekday[day.weekday()] += kg
    return base, [1 + weight * (total / weeks / base - 1) for total in by_weekday]


def forecast(base, factors, ref, horizon):
    """[(day, kg)] for the `horizon` days after `ref`."""
    return [(d, base * factors[d.weekday()]) for d in (ref + timedelta(days=i) for i in range(1, horizon + 1))]


def stock_lots(db, point, category):
    """Lots making up the current stock: newest collected donations first, up to the stock total."""
    row = db.execute("SELECT quantita_disponibile_kg FROM giacenze WHERE id_punto=? AND categoria=?",
                     (point, category)).fetchone()
    left = row[0] if row else 0.0
    lots = []
    for r in db.execute(
            """SELECT d.id_donazione, d.descrizione_prodotto, d.quantita_kg, d.data_scadenza,
                      COALESCE((SELECT MAX(l.occurred_at) FROM audit_logs l
                                WHERE l.action='donation.collect' AND l.target_id=d.id_donazione),
                               a.accettata_il, d.data_ricezione) AS entrata
               FROM donazioni d LEFT JOIN donazioni_accettate a USING (id_donazione)
               WHERE d.id_punto=? AND d.categoria=? AND d.stato='RITIRATA_STOCCATA'
               ORDER BY entrata DESC, d.id_donazione DESC""", (point, category)):
        if left <= EPS:
            break
        kg = min(left, r[2])
        lots.append(dict(id_donazione=r[0], prodotto=r[1], kg=kg,
                         scadenza=date.fromisoformat(r[3][:10]) if r[3] else None))
        left -= kg
    if left > EPS:
        lots.append(dict(id_donazione=None, prodotto=None, kg=left, scadenza=None))
    return lots


def project(lots, needs, ref):
    """Serve `needs` [(day, kg)] from `lots`, earliest expiry first. Adds `kg_a_rischio` and
    `data_rischio` to each lot (the day it expires with food left), and `gia_scaduto` when its date is
    on or before `ref`. Returns (lots sorted by expiry, kg of need the stock could not serve)."""
    lots = sorted((dict(l, resto=l["kg"]) for l in lots), key=lambda l: (l["scadenza"] is None, l["scadenza"] or ref))
    for l in lots:
        l.update(kg_a_rischio=0.0, data_rischio=None, gia_scaduto=l["scadenza"] is not None and l["scadenza"] <= ref)
        if l["gia_scaduto"]:
            l.update(kg_a_rischio=l["resto"], data_rischio=l["scadenza"], resto=0.0)
    unmet = 0.0
    for day, need in needs:
        for l in lots:
            if need <= EPS:
                break
            if l["resto"] <= EPS or (l["scadenza"] is not None and l["scadenza"] < day):
                continue
            take = min(need, l["resto"])
            l["resto"] -= take
            need -= take
        unmet += max(0.0, need)
        for l in lots:
            if l["scadenza"] == day and l["resto"] > EPS:
                l.update(kg_a_rischio=l["resto"], data_rischio=day, resto=0.0)
    return lots, unmet


def reference_day(db, today):
    """Today, unless nothing was given out in the last 28 days (historical data): then the last
    distribution day, so the forecast has a history to learn from. Returns (day, historical)."""
    start = today - timedelta(days=WINDOW_DAYS - 1)
    if db.execute("SELECT 1 FROM distribuzioni WHERE data_distribuzione BETWEEN ? AND ? LIMIT 1",
                  (start.isoformat(), today.isoformat())).fetchone():
        return today, False
    last = db.execute("SELECT MAX(data_distribuzione) FROM distribuzioni WHERE data_distribuzione <= ?",
                      (today.isoformat(),)).fetchone()[0]
    return (date.fromisoformat(last[:10]), True) if last else (today, False)


def analyse(db, ref, horizon, point=None):
    """Everything the anti-waste page shows, for every point (or one) and category."""
    points = db.execute("SELECT id_punto, nome FROM punti_ritiro WHERE ? IS NULL OR id_punto=? ORDER BY nome, id_punto",
                        (point, point)).fetchall()
    start = (ref - timedelta(days=WINDOW_DAYS - 1)).isoformat()
    result, at_risk = [], []
    for pid, name in points:
        categories = [r[0] for r in db.execute(
            """SELECT categoria FROM giacenze WHERE id_punto=? AND quantita_disponibile_kg > 0
               UNION SELECT categoria FROM distribuzioni WHERE id_punto=? AND data_distribuzione BETWEEN ? AND ?
               ORDER BY 1""", (pid, pid, start, ref.isoformat()))]
        lines = []
        for category in categories:
            base, factors = need_model(db, pid, category, ref)
            needs = forecast(base, factors, ref, horizon)
            lots, unmet = project(stock_lots(db, pid, category), needs, ref)
            stock = sum(l["kg"] for l in lots)
            need_total = sum(kg for _, kg in needs)
            risk = sum(l["kg_a_rischio"] for l in lots if not l["gia_scaduto"])
            expired = sum(l["kg_a_rischio"] for l in lots if l["gia_scaduto"])
            lines.append(dict(
                categoria=category, stock_kg=_round(stock), fabbisogno_giornaliero=_round(base),
                fabbisogno_orizzonte=_round(need_total),
                giorni_copertura=_round(stock / base) if base > EPS else None,
                kg_a_rischio=_round(risk), kg_scaduti=_round(expired),
                carenza_prevista_kg=_round(unmet),
                previsione=[dict(data=d.isoformat(), kg=_round(kg)) for d, kg in needs]))
            at_risk += [dict(id_punto=pid, nome_punto=name, categoria=category, id_donazione=l["id_donazione"],
                             prodotto=l["prodotto"], scadenza=l["scadenza"].isoformat(), kg_lotto=_round(l["kg"]),
                             kg_a_rischio=_round(l["kg_a_rischio"]), data_rischio=l["data_rischio"].isoformat(),
                             gia_scaduto=l["gia_scaduto"])
                        for l in lots if l["kg_a_rischio"] > EPS]
        result.append(dict(id_punto=pid, nome=name, categorie=lines,
                           kg_a_rischio=_round(sum(c["kg_a_rischio"] for c in lines)),
                           kg_scaduti=_round(sum(c["kg_scaduti"] for c in lines))))
    # What can still be saved first, by date; food already past its date (to write off) after.
    at_risk.sort(key=lambda r: (r["gia_scaduto"], r["data_rischio"], -r["kg_a_rischio"]))
    every = [c for p in result for c in p["categorie"]]
    totals = dict(stock_kg=_round(sum(c["stock_kg"] for c in every)),
                  kg_a_rischio=_round(sum(c["kg_a_rischio"] for c in every)),
                  kg_scaduti=_round(sum(c["kg_scaduti"] for c in every)),
                  carenza_prevista_kg=_round(sum(c["carenza_prevista_kg"] for c in every)),
                  punti_a_rischio=sum(1 for p in result if p["kg_a_rischio"] > EPS))
    return dict(punti=result, lotti_a_rischio=at_risk, totali=totals)


def install(db):
    """Migration 17: coordinator permission to read the anti-waste forecast."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=17").fetchone():
        return
    key = db.execute("INSERT INTO permissions(code) VALUES('waste.read')").lastrowid
    db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(17)")


def routes(connect, current):
    router = APIRouter(prefix="/api/v1", tags=["anti-waste"])

    @router.get("/anti-gaspillage")
    def anti_waste(account=Depends(current), orizzonte: int = Query(7, ge=1, le=28),
                   punto: int | None = None, data: date | None = None):
        require_permission(account, "waste.read")
        today = turin_today()
        with closing(connect()) as db:
            ref, historical = (data, False) if data else reference_day(db, today)
            report = analyse(db, ref, orizzonte, punto)
        return dict(riferimento=ref.isoformat(), oggi=today.isoformat(), dati_storici=historical, orizzonte=orizzonte,
                    metodo=dict(finestra_giorni=WINDOW_DAYS, peso_giorno_settimana=WEEKDAY_WEIGHT, ordine="FEFO"),
                    **report)

    return router
