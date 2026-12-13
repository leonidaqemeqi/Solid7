"""Anti-waste trends: what the network will need and receive over the next months, learned from history.

Two daily series per category (or all categories): need = kg given out, supply = kg collected.
For each series two candidate models are compared on the last 14 days, after learning on the rest:
- damped Holt smoothing (level + trend that fades out), parameters alpha, beta, phi learned by
  minimising the one-step-ahead squared error on the history;
- the mean of the last 28 days (the model of the 7-day anti-waste view).
The one with the lower error on those 14 days is refitted on the whole history and used. Bands are 80 %
intervals for the total of each week or month: for Holt, the exact error variance of the damped-trend model
(Hyndman & Athanasopoulos, ETS(A,Ad,N)), errors of the days of a period being correlated; for the mean,
day-to-day noise plus the error of the estimated mean, which every day shares.
Limits: about 6 weeks of history cannot reveal monthly or yearly seasonality; the bands say so.
"""
import calendar
from contextlib import closing
from datetime import date, timedelta
from itertools import product
from math import sqrt

from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.clock import turin_today
from app.logistics.forecast import reference_day
from app.security.rbac import require_permission

HOLDOUT, WARMUP, MEAN_WINDOW, Z80 = 14, 7, 28, 1.2816
ALPHAS = [i / 20 for i in range(1, 11)]          # 0.05 … 0.50
BETAS = [0.0, 0.02, 0.05, 0.1, 0.2]
PHIS = [0.8, 0.9, 0.95, 0.98]


# --- models -----------------------------------------------------------------------------------------------------------

def holt_fit(y):
    """Learn (alpha, beta, phi) on `y`; returns (params, final level, final trend, one-step residuals)."""
    best = None
    for alpha, beta, phi in product(ALPHAS, BETAS, PHIS):
        level, trend = sum(y[:WARMUP]) / WARMUP, 0.0
        sse, residuals = 0.0, []
        for t in range(WARMUP, len(y)):
            error = y[t] - (level + phi * trend)
            residuals.append(error)
            sse += error * error
            new_level = alpha * y[t] + (1 - alpha) * (level + phi * trend)
            trend = beta * (new_level - level) + (1 - beta) * phi * trend
            level = new_level
        if best is None or sse < best[0]:
            best = (sse, (alpha, beta, phi), level, trend, residuals)
    return best[1:]


def holt_forecast(params, level, trend, horizon):
    _, _, phi = params
    out, damp = [], 0.0
    for h in range(1, horizon + 1):
        damp += phi ** h
        out.append(max(0.0, level + damp * trend))
    return out


def _sd(values):
    if len(values) < 2:
        return 0.0
    m = sum(values) / len(values)
    return sqrt(sum((v - m) ** 2 for v in values) / (len(values) - 1))


def _mae(a, b):
    return sum(abs(x - y) for x, y in zip(a, b)) / len(a)


def holt_variance(params, sigma):
    """Variance of the forecast total over a set of days (0-based steps after the origin)."""
    alpha, beta, phi = params
    c = lambda j: alpha + alpha * beta * phi * (1 - phi ** j) / (1 - phi)
    def variance(days):
        days = list(days)
        total = 0.0
        for k in range(max(days) + 1):            # innovation of day k ...
            coef = sum(1.0 if h == k else c(h - k) for h in days if h >= k)   # ... reaches each later day
            total += coef * coef
        return sigma * sigma * total
    return variance


def mean_variance(sigma, n):
    """Daily noise plus the error of a mean estimated on n days, shared by every day of the period."""
    return lambda days: sigma * sigma * (len(list(days)) + len(list(days)) ** 2 / n)


def learn(y, horizon):
    """Choose and fit a model on daily values `y`; return the daily forecast, a function giving the variance of
    the total over a set of forecast days, and a summary."""
    mean = lambda s: sum(s[-MEAN_WINDOW:]) / len(s[-MEAN_WINDOW:])
    if len(y) < WARMUP + HOLDOUT + 7:
        window = y[-MEAN_WINDOW:] or [0.0]
        return ([sum(window) / len(window)] * horizon, mean_variance(_sd(window), len(window)),
                dict(modello="media", motivo="storico troppo corto", giorni_storico=len(y)))
    train, test = y[:-HOLDOUT], y[-HOLDOUT:]
    params, level, trend, _ = holt_fit(train)
    mae_holt = _mae(holt_forecast(params, level, trend, HOLDOUT), test)
    mae_mean = _mae([mean(train)] * HOLDOUT, test)
    summary = dict(mae_holt=round(mae_holt, 2), mae_media=round(mae_mean, 2), giorni_storico=len(y))
    if mae_holt < mae_mean:
        params, level, trend, residuals = holt_fit(y)
        return (holt_forecast(params, level, trend, horizon), holt_variance(params, _sd(residuals)),
                summary | dict(modello="holt", alpha=params[0], beta=params[1], phi=params[2]))
    window = y[-MEAN_WINDOW:]
    return [mean(y)] * horizon, mean_variance(_sd(window), len(window)), summary | dict(modello="media")


# --- data -------------------------------------------------------------------------------------------------------------

def daily(db, kind, category, start, end):
    """Kg per day from `start` to `end` (inclusive), zeros included. kind: 'need' or 'supply'."""
    if kind == "need":
        sql = """SELECT data_distribuzione AS giorno, SUM(kg_distribuiti) FROM distribuzioni
                 WHERE (? IS NULL OR categoria=?) GROUP BY giorno"""
    else:  # collected = accepted and not expired, dated by acceptance (as in the impact report)
        sql = """SELECT date(a.accettata_il) AS giorno, SUM(d.quantita_kg) FROM donazioni d
                 JOIN donazioni_accettate a USING (id_donazione)
                 WHERE d.stato != 'SCADUTA' AND (? IS NULL OR d.categoria=?) GROUP BY giorno"""
    kg = {r[0][:10]: r[1] for r in db.execute(sql, (category, category)) if r[0]}
    n = (end - start).days + 1
    return [kg.get((start + timedelta(days=i)).isoformat(), 0.0) for i in range(n)]


def first_day(db):
    row = db.execute("""SELECT MIN(g) FROM (SELECT MIN(data_distribuzione) g FROM distribuzioni
                        UNION ALL SELECT MIN(date(accettata_il)) FROM donazioni_accettate)""").fetchone()
    return date.fromisoformat(row[0][:10]) if row and row[0] else None


def _r(v):
    return round(v + 0.0, 1)


def series(db, kind, category, start, ref, end):
    """History in 7-day buckets ending on `ref`, and the forecast in 7-day buckets after it, with bands."""
    values = daily(db, kind, category, start, ref)
    horizon = (end - ref).days
    forecast, variance, summary = learn(values, horizon)
    history = []
    for k in range(len(values) // 7):  # only complete 7-day buckets, the latest ending on ref
        chunk = values[len(values) - 7 * (k + 1): len(values) - 7 * k]
        history.append(dict(fine=(ref - timedelta(days=7 * k)).isoformat(), kg=_r(sum(chunk))))
    history.reverse()
    ahead = []
    for k in range(horizon // 7):
        days = range(7 * k, 7 * k + 7)
        kg = sum(forecast[i] for i in days)
        spread = Z80 * sqrt(variance(days))
        ahead.append(dict(fine=(ref + timedelta(days=7 * k + 7)).isoformat(), kg=_r(kg), min=_r(max(0.0, kg - spread)), max=_r(kg + spread)))
    return dict(storico=history, previsione=ahead, metodo=summary), forecast, variance


def months_after(ref, count):
    """[(first day, last day, partial)] from the day after `ref` to the end of the `count`-th next month."""
    out, day = [], ref + timedelta(days=1)
    for _ in range(count + 1):
        last = date(day.year, day.month, calendar.monthrange(day.year, day.month)[1])
        out.append((day, last, day.day != 1))
        day = last + timedelta(days=1)
    return out if out[0][2] else out[:-1]


def trends(db, ref, months, category=None):
    start = first_day(db)
    if start is None or start > ref:
        return None
    periods = months_after(ref, months)
    end = periods[-1][1]
    need, need_daily, need_sd = series(db, "need", category, start, ref, end)
    supply, supply_daily, supply_sd = series(db, "supply", category, start, ref, end)
    table = []
    for first, last, partial in periods:
        a, b = (first - ref).days - 1, (last - ref).days
        n = sum(need_daily[a:b]); s = sum(supply_daily[a:b])
        n_spread, s_spread = Z80 * sqrt(need_sd(range(a, b))), Z80 * sqrt(supply_sd(range(a, b)))
        table.append(dict(mese=first.strftime("%Y-%m"), dal=first.isoformat(), al=last.isoformat(), parziale=partial,
                          fabbisogno=_r(n), fabbisogno_min=_r(max(0.0, n - n_spread)), fabbisogno_max=_r(n + n_spread),
                          apporti=_r(s), apporti_min=_r(max(0.0, s - s_spread)), apporti_max=_r(s + s_spread),
                          eccedenza=_r(s - n)))
    return dict(fabbisogno=need, apporti=supply, mesi=table, dal=start.isoformat())


def routes(connect, current):
    router = APIRouter(prefix="/api/v1", tags=["anti-waste"])

    @router.get("/anti-gaspillage/tendenze")
    def outlook(account=Depends(current), mesi: int = Query(3, ge=1, le=6), categoria: str | None = None,
                data: date | None = None):
        require_permission(account, "waste.read")
        with closing(connect()) as db:
            ref, historical = (data, False) if data else reference_day(db, turin_today())
            categories = [r[0] for r in db.execute(
                "SELECT categoria FROM distribuzioni UNION SELECT categoria FROM donazioni ORDER BY 1")]
            if categoria is not None and categoria not in categories:
                raise HTTPException(422, "Catégorie inconnue.")
            result = trends(db, ref, mesi, categoria)
        return dict(riferimento=ref.isoformat(), dati_storici=historical, mesi_richiesti=mesi, categoria=categoria,
                    categorie=categories, **(result or dict(fabbisogno=None, apporti=None, mesi=[], dal=None)))

    return router
