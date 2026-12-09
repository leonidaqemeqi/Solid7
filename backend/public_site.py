"""Public figures for the Bénévoles page (checklist task 16). No login, no personal data:
only counts and per-task averages computed from the database."""
from contextlib import closing
from datetime import timedelta

from fastapi import APIRouter, Response

from volunteer_dashboard import turin_today


def routes(connect):
    router = APIRouter(prefix="/api/v1/public")

    @router.get("/benevolat")
    def volunteering(response: Response):
        response.headers["Cache-Control"] = "public, max-age=300"
        today = turin_today()
        since = (today - timedelta(days=90)).isoformat()
        month = (today - timedelta(days=30)).isoformat()
        horizon = (today + timedelta(days=14)).isoformat()
        with closing(connect()) as db:
            volunteers = db.execute("""SELECT count(DISTINCT id_volontario) FROM turni
                WHERE id_volontario IS NOT NULL AND data_turno>=? AND stato<>'ANNULLATO'""", (since,)).fetchone()[0]
            hours = db.execute("""SELECT COALESCE(SUM(a.hours),0) FROM volunteer_attendance a JOIN turni t ON t.id_turno=a.shift_id
                WHERE t.data_turno>=? AND t.data_turno<=?""", (month, today.isoformat())).fetchone()[0]
            points = db.execute("SELECT count(*) FROM punti_ritiro").fetchone()[0]
            households = db.execute("SELECT count(DISTINCT id_beneficiario_anonimo) FROM distribuzioni").fetchone()[0]
            tasks = db.execute("""SELECT mansione, ROUND(AVG(ore_durata),1) AS ore,
                    SUM(CASE WHEN stato='SCOPERTO' AND data_turno BETWEEN ? AND ? THEN 1 ELSE 0 END) AS aperti
                FROM turni WHERE stato<>'ANNULLATO' GROUP BY mansione ORDER BY mansione""", (today.isoformat(), horizon)).fetchall()
        return {
            "volontari_attivi": volunteers,
            "ore_ultimo_mese": round(hours, 1),
            "punti_ritiro": points,
            "nuclei_aiutati": households,
            "mansioni": [{"mansione": t["mansione"], "ore_medie": t["ore"], "turni_aperti": t["aperti"]} for t in tasks],
        }

    return router
