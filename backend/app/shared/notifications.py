"""In-app notifications: each workflow writes a row per recipient inside its own transaction.

Donors hear about their offers, volunteers about their shifts, coordinators about new offers,
bookings and stock alerts at their points, administrators about new offers, expired offers and new accounts
(the full matrix is in docs/notifications.md). Nobody is notified of their own action.
"""
from contextlib import closing
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response

CATEGORY_LABELS = {
    "Prodotti da Forno": "Boulangerie", "Latticini e Formaggi": "Produits laitiers",
    "Frutta e Verdura": "Fruits et légumes", "Scatolame e Legumi": "Conserves et légumineuses",
    "Pasta e Cereali": "Pâtes et céréales", "Beni Prima Necessità (Igiene)": "Hygiène",
    "Prodotti Infanzia": "Enfance",
}
LINKS = {
    "coordinator_donations": "/coordinator/donations", "coordinator_stocks": "/coordinator/stocks",
    "coordinator_volunteers": "/coordinator/volunteers", "donor_donations": "/donor/donations",
    "missions": "/volunteer/missions", "bookings": "/volunteer/bookings", "impact": "/volunteer/impact",
    "admin_donations": "/admin/gestion/dons", "admin_users": "/admin/users",
}
ROLE_LABELS = {"donor": "donateur", "volunteer": "bénévole", "coordinator": "coordinateur", "administrator": "administrateur"}


def install(db):
    """Migration 11: one notification row per recipient. Runs inside the startup transaction."""
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=11").fetchone():
        return
    db.execute("""CREATE TABLE notifications(
        id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id),
        kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, read_at TEXT)""")
    db.execute("CREATE INDEX notifications_inbox ON notifications(account_id, read_at, id)")
    db.execute("INSERT INTO auth_migrations VALUES(11)")


def label(category):
    return CATEGORY_LABELS.get(category, category)


def day(iso):
    return date.fromisoformat(iso[:10]).strftime("%d/%m/%Y")


def kg(value):
    return f"{value:g}".replace(".", ",") + " kg"


def notify(db, recipients, kind, title, body="", link=None, actor=None):
    """Store one notification per distinct recipient, skipping the person who acted."""
    for uid in dict.fromkeys(r for r in recipients if r is not None and r != actor):
        db.execute("INSERT INTO notifications(account_id,kind,title,body,link) VALUES (?,?,?,?,?)",
                   (uid, kind, title, body, link))


def coordinators(db, point=None):
    """Active coordinators following `point`; everyone when nobody follows it (or no point is given)."""
    if point is not None:
        ids = [r[0] for r in db.execute("""SELECT c.account_id FROM coordinator_points c JOIN accounts a ON a.id = c.account_id
                                           WHERE c.point_id=? AND a.active=1 AND a.role='coordinator'""", (point,))]
        if ids:
            return ids
    return [r[0] for r in db.execute("SELECT id FROM accounts WHERE role='coordinator' AND active=1")]


def administrators(db):
    return [r[0] for r in db.execute("SELECT id FROM accounts WHERE role='administrator' AND active=1")]


def volunteers_for(db, weekday):
    """Active volunteers who offer this ISO weekday, or who have not said which days they prefer."""
    return [r[0] for r in db.execute("""SELECT a.id FROM accounts a WHERE a.role='volunteer' AND a.active=1 AND
                                         (EXISTS(SELECT 1 FROM volunteer_days d WHERE d.account_id=a.id AND d.weekday=?)
                                          OR NOT EXISTS(SELECT 1 FROM volunteer_days d WHERE d.account_id=a.id))""", (weekday,))]


# --- Workflow events -------------------------------------------------------------------------

def _donation(db, identifier):
    return db.execute("""SELECT d.id_donatore, d.categoria, d.quantita_kg, COALESCE(d.descrizione_prodotto, '') AS nome,
                                p.nome AS punto FROM donazioni d LEFT JOIN punti_ritiro p ON p.id_punto = d.id_punto
                         WHERE d.id_donazione=?""", (identifier,)).fetchone()


def _track(identifier):
    """The donor's timeline for one donation."""
    return f"{LINKS['donor_donations']}/{identifier}"


def _what(d):
    return f"{d['nome'] or label(d['categoria'])} ({kg(d['quantita_kg'])})"


def offers_submitted(db, donor, ids, actor):
    if not ids:
        return
    name = db.execute("SELECT nome_donatore FROM donatori WHERE id_donatore=?", (donor,)).fetchone()
    total = db.execute(f"SELECT SUM(quantita_kg) FROM donazioni WHERE id_donazione IN ({','.join('?' * len(ids))})", ids).fetchone()[0]
    count = f"{len(ids)} produit{'s' if len(ids) > 1 else ''}"
    body = f"{name[0] if name else 'Un donateur'} propose {count} · {kg(round(total or 0, 1))}."
    notify(db, coordinators(db), "donation.offered", "Nouvelle offre de don", f"{body} À valider.",
           LINKS["coordinator_donations"], actor)
    notify(db, administrators(db), "donation.offered", "Nouvelle offre de don", body, LINKS["admin_donations"], actor)


def donation_accepted(db, identifier, actor):
    d = _donation(db, identifier)
    notify(db, [d["id_donatore"]], "donation.accepted", "Votre don a été accepté",
           f"{_what(d)} : merci ! Nous vous indiquons bientôt le point de dépôt.", _track(identifier), actor)


def donation_assigned(db, identifier, actor):
    d = _donation(db, identifier)
    notify(db, [d["id_donatore"]], "donation.assigned", "Point de dépôt choisi",
           f"{_what(d)} est attendu à {d['punto']}.", _track(identifier), actor)


def donation_collected(db, identifier, actor):
    d = _donation(db, identifier)
    notify(db, [d["id_donatore"]], "donation.collected", "Votre don est arrivé",
           f"{_what(d)} est en stock à {d['punto']}. Il va bientôt nourrir des familles.", _track(identifier), actor)


def donation_refused(db, identifier, reason, note, actor):
    d = _donation(db, identifier)
    body = f"{_what(d)} : {reason.lower()}." + (f" « {note} »" if note else "") + " Merci pour votre générosité."
    notify(db, [d["id_donatore"]], "donation.refused", "Votre offre n’a pas pu être retenue", body, _track(identifier), actor)


def donation_expired(db, identifier):
    """The expiry date passed before collection: tell the donor, and the point's coordinators if it was planned."""
    d = _donation(db, identifier)
    notify(db, [d["id_donatore"]], "donation.expired", "Offre expirée",
           f"{_what(d)} n’a pas pu être collecté avant sa date de péremption.", _track(identifier))
    if db.execute("SELECT 1 FROM donazioni_accettate WHERE id_donazione=?", (identifier,)).fetchone():
        point = db.execute("SELECT id_punto FROM donazioni WHERE id_donazione=?", (identifier,)).fetchone()[0]
        where = f" (attendu à {d['punto']})" if d["punto"] else ""
        notify(db, coordinators(db, point), "donation.expired", "Don expiré avant la collecte",
               f"{_what(d)}{where} n’a pas été collecté à temps.", LINKS["coordinator_donations"])
    notify(db, administrators(db), "donation.expired", "Don expiré", f"{_what(d)} n’a pas été collecté à temps.",
           LINKS["admin_donations"])


def account_created(db, identifier, role, name):
    """A new account: administrators always hear of it, coordinators of new volunteers (people to plan)."""
    body = f"{name} vient de créer un compte {ROLE_LABELS.get(role, role)}."
    notify(db, administrators(db), "account.created", "Nouveau compte", body, LINKS["admin_users"], identifier)
    if role == "volunteer":
        notify(db, coordinators(db), "account.created", "Nouveau bénévole", body, LINKS["coordinator_volunteers"], identifier)


def stock_changed(db, point, category, before, after, available, threshold, expiring):
    """Alert the point's coordinators when a category enters a shortage or a waste risk."""
    if after == before or after == "OTTIMALE":
        return
    name = db.execute("SELECT nome FROM punti_ritiro WHERE id_punto=?", (point,)).fetchone()[0]
    if after == "CARENZA":
        title, body = f"Stock bas : {label(category)}", f"{name} : {kg(round(available, 1))} pour un seuil de {kg(threshold)}."
    else:
        title, body = f"Risque de gaspillage : {label(category)}", f"{name} : {kg(round(expiring, 1))} expirent sous 48 h."
    notify(db, coordinators(db, point), "stock." + after.lower(), title, body, LINKS["coordinator_stocks"])


def _shift(db, identifier):
    return db.execute("""SELECT t.id_punto, t.id_volontario, t.data_turno, t.fascia_oraria, t.mansione, t.ore_durata,
                                p.nome AS punto, a.name AS volontario
                         FROM turni t JOIN punti_ritiro p ON p.id_punto = t.id_punto
                         LEFT JOIN accounts a ON a.id = t.id_volontario WHERE t.id_turno=?""", (identifier,)).fetchone()


def _when(s):
    return f"{s['mansione']} · {day(s['data_turno'])}, {s['fascia_oraria']} · {s['punto']}"


def shift_opened(db, identifier, actor):
    s = _shift(db, identifier)
    notify(db, volunteers_for(db, date.fromisoformat(s["data_turno"]).isoweekday()), "shift.opened",
           "Nouvelle mission disponible", _when(s), LINKS["missions"], actor)


def shift_assigned(db, identifier, actor):
    s = _shift(db, identifier)
    notify(db, [s["id_volontario"]], "shift.assigned", "Une mission vous est confiée", _when(s), LINKS["bookings"], actor)


def shift_booked(db, identifier, actor):
    s = _shift(db, identifier)
    notify(db, coordinators(db, s["id_punto"]), "shift.booked", f"{s['volontario']} s’est inscrit·e", _when(s),
           LINKS["coordinator_volunteers"], actor)


def shift_dropped(db, identifier, volunteer, actor):
    s = _shift(db, identifier)
    who = db.execute("SELECT name FROM accounts WHERE id=?", (volunteer,)).fetchone()[0]
    notify(db, coordinators(db, s["id_punto"]), "shift.dropped", f"{who} s’est désinscrit·e",
           f"{_when(s)}. Le créneau est de nouveau à pourvoir.", LINKS["coordinator_volunteers"], actor)


def shift_completed(db, identifier, hours, actor):
    s = _shift(db, identifier)
    hours_text = f"{hours:g}".replace(".", ",")
    notify(db, [s["id_volontario"]], "shift.completed", "Heures validées",
           f"{hours_text} h validées pour {s['mansione']} du {day(s['data_turno'])}. Merci !", LINKS["impact"], actor)


def shift_cancelled(db, identifier, volunteer, actor):
    if volunteer is None:
        return
    s = _shift(db, identifier)
    notify(db, [volunteer], "shift.cancelled", "Mission annulée", f"{_when(s)} n’aura pas lieu.", LINKS["bookings"], actor)


# --- API ------------------------------------------------------------------------------------

def routes(connect, current):
    router = APIRouter(prefix="/api/v1/notifications")

    @router.get("")
    def inbox(limit: int = Query(20, ge=1, le=100), before: int | None = None, account=Depends(current)):
        """Latest notifications first; pass `before` (an id) for older ones."""
        with closing(connect()) as db:
            rows = db.execute("""SELECT id, kind, title, body, link, created_at, read_at IS NOT NULL AS read
                                 FROM notifications WHERE account_id=? AND id < ? ORDER BY id DESC LIMIT ?""",
                              (account["id"], before or 2 ** 62, limit + 1)).fetchall()
            unread = db.execute("SELECT COUNT(*) FROM notifications WHERE account_id=? AND read_at IS NULL",
                                (account["id"],)).fetchone()[0]
        items = [dict(r) | {"read": bool(r["read"])} for r in rows[:limit]]
        return {"items": items, "unread": unread, "more": len(rows) > limit}

    @router.get("/count")
    def count(account=Depends(current)):
        """Unread count, and the id of the newest unread one (the browser shows a pop-up when it grows)."""
        with closing(connect()) as db:
            unread, latest = db.execute("""SELECT COUNT(*), COALESCE(MAX(id), 0) FROM notifications
                                           WHERE account_id=? AND read_at IS NULL""", (account["id"],)).fetchone()
            return {"unread": unread, "latest": latest}

    @router.post("/read-all")
    def read_all(account=Depends(current)):
        with closing(connect()) as db, db:
            changed = db.execute("UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE account_id=? AND read_at IS NULL",
                                 (account["id"],)).rowcount
        return {"updated": changed}

    @router.post("/{identifier}/read", status_code=204)
    def read(identifier: int, account=Depends(current)):
        with closing(connect()) as db, db:
            row = db.execute("SELECT 1 FROM notifications WHERE id=? AND account_id=?", (identifier, account["id"])).fetchone()
            if row is None:
                raise HTTPException(404, "Notification introuvable.")
            db.execute("UPDATE notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP) WHERE id=?", (identifier,))
        return Response(status_code=204)

    return router
