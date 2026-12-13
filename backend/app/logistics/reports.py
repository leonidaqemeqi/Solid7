"""Impact KPIs and stock alerts (contract §3, GET /api/v1/kpi), with the breakdowns of the coordinator report."""
from app.donations import lifecycle
from contextlib import closing
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from app.security.rbac import require_permission
from app.core.clock import turin_today

PERMISSIONS = ("reports.read",)
# FAO (2013): about 3.3 Gt CO2e for about 1.3 Gt of food wasted each year, so ≈ 2.5 kg CO2e per kg (same as the donor impact page).
CO2_PER_KG = 2.5


def install(db):
    """Migration 9: coordinator permission for impact reports. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=9").fetchone():
        return
    for code in PERMISSIONS:
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
    db.execute("INSERT INTO auth_migrations VALUES(9)")


# Collected = accepted donations, dated by acceptance; the homepage counts the same donations.
COLLECTED = """FROM donazioni d JOIN donazioni_accettate a ON a.id_donazione = d.id_donazione
               WHERE d.stato != 'SCADUTA' AND date(a.accettata_il) BETWEEN ? AND ?"""


def _totals(db, start, end):
    s, e = start.isoformat(), end.isoformat()
    kg, donors, donations = db.execute(
        f"SELECT COALESCE(SUM(d.quantita_kg),0), COUNT(DISTINCT d.id_donatore), COUNT(*) {COLLECTED}", (s, e)).fetchone()
    given, meals, households, visits = db.execute(
        """SELECT COALESCE(SUM(kg_distribuiti),0), COALESCE(SUM(pasti_equivalenti),0), COUNT(DISTINCT id_beneficiario_anonimo),
                  COUNT(DISTINCT data_distribuzione || '|' || id_punto || '|' || id_beneficiario_anonimo)
           FROM distribuzioni WHERE data_distribuzione BETWEEN ? AND ?""", (s, e)).fetchone()
    hours, volunteers = db.execute(
        """SELECT COALESCE(SUM(v.hours),0), COUNT(DISTINCT t.id_volontario) FROM volunteer_attendance v
           JOIN turni t ON t.id_turno = v.shift_id WHERE t.stato='COMPLETATO' AND t.data_turno BETWEEN ? AND ?""", (s, e)).fetchone()
    return dict(kg_recuperati_totali=round(kg, 1), pasti_equivalenti_distribuiti=meals,
                famiglie_beneficiarie_attive=households, ore_volontariato_completate=round(hours, 1),
                kg_distribuiti=round(given, 1), co2_evitata_kg=round(kg * CO2_PER_KG), donatori_attivi=donors,
                donazioni_accettate=donations, distribuzioni=visits, volontari_attivi=volunteers)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1")

    @router.get("/kpi")
    def kpi(account=Depends(current), dal: date | None = None, al: date | None = None):
        require_permission(account, "reports.read")
        lifecycle.run_expiry(connect)
        end = al or turin_today()
        start = dal or end - timedelta(days=29)
        if start > end or (end - start).days > 731:
            raise HTTPException(422, "Période invalide (deux ans au plus).")
        length = (end - start).days + 1
        before_end = start - timedelta(days=1)
        s, e = start.isoformat(), end.isoformat()
        with closing(connect()) as db:
            current_kpi = _totals(db, start, end)
            previous = _totals(db, before_end - timedelta(days=length - 1), before_end)
            alerts = [dict(r) for r in db.execute(
                """SELECT g.id_giacenza, g.id_punto, p.nome AS nome_punto, g.categoria, g.stato_scorte,
                          g.quantita_disponibile_kg, g.soglia_minima_kg, g.kg_in_scadenza_48h
                   FROM giacenze g JOIN punti_ritiro p ON p.id_punto = g.id_punto
                   WHERE g.stato_scorte != 'OTTIMALE'
                   ORDER BY g.stato_scorte = 'RISCHIO_SPRECO' DESC, g.kg_in_scadenza_48h DESC, g.quantita_disponibile_kg""")]
            collected = {r[0]: r[1] for r in db.execute(
                f"SELECT d.categoria, SUM(d.quantita_kg) {COLLECTED} GROUP BY d.categoria", (s, e))}
            given = {r[0]: r[1] for r in db.execute(
                "SELECT categoria, SUM(kg_distribuiti) FROM distribuzioni WHERE data_distribuzione BETWEEN ? AND ? GROUP BY categoria", (s, e))}
            categories = sorted(set(collected) | set(given), key=lambda c: -(collected.get(c, 0) + given.get(c, 0)))
            points = [dict(r) for r in db.execute(
                f"""SELECT p.id_punto, p.nome,
                       (SELECT COALESCE(SUM(d.quantita_kg),0) {COLLECTED} AND d.id_punto = p.id_punto) AS kg_recuperati,
                       (SELECT COALESCE(SUM(kg_distribuiti),0) FROM distribuzioni x WHERE x.id_punto = p.id_punto AND x.data_distribuzione BETWEEN ? AND ?) AS kg_distribuiti,
                       (SELECT COALESCE(SUM(pasti_equivalenti),0) FROM distribuzioni x WHERE x.id_punto = p.id_punto AND x.data_distribuzione BETWEEN ? AND ?) AS pasti,
                       (SELECT COUNT(DISTINCT id_beneficiario_anonimo) FROM distribuzioni x WHERE x.id_punto = p.id_punto AND x.data_distribuzione BETWEEN ? AND ?) AS famiglie,
                       (SELECT COALESCE(SUM(v.hours),0) FROM volunteer_attendance v JOIN turni t ON t.id_turno = v.shift_id
                          WHERE t.id_punto = p.id_punto AND t.stato='COMPLETATO' AND t.data_turno BETWEEN ? AND ?) AS ore
                    FROM punti_ritiro p ORDER BY p.nome, p.id_punto""", (s, e) * 5)]
            # Weekly buckets from the Monday on or before the start; the last bucket may be partial.
            monday = start - timedelta(days=start.weekday())
            weeks, cursor = [], monday
            while cursor <= end:
                last = cursor + timedelta(days=6)
                lo, hi = max(cursor, start).isoformat(), min(last, end).isoformat()
                weeks.append(dict(
                    settimana=cursor.isoformat(),
                    kg_recuperati=round(db.execute(f"SELECT COALESCE(SUM(d.quantita_kg),0) {COLLECTED}", (lo, hi)).fetchone()[0], 1),
                    kg_distribuiti=round(db.execute("SELECT COALESCE(SUM(kg_distribuiti),0) FROM distribuzioni WHERE data_distribuzione BETWEEN ? AND ?", (lo, hi)).fetchone()[0], 1)))
                cursor = last + timedelta(days=1)
        return dict(
            periodo=dict(dal=s, al=e, giorni=length),
            kpi_impatto=current_kpi,
            periodo_precedente=previous,
            alert_scorte=alerts,
            per_categoria=[dict(categoria=c, kg_recuperati=round(collected.get(c, 0), 1), kg_distribuiti=round(given.get(c, 0), 1))
                           for c in categories],
            per_punto=[p | dict(kg_recuperati=round(p["kg_recuperati"], 1), kg_distribuiti=round(p["kg_distribuiti"], 1), ore=round(p["ore"], 1))
                       for p in points],
            andamento=weeks,
            fattori=dict(co2_per_kg=CO2_PER_KG, pasti_per_kg=2),
        )

    return router
