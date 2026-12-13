"""Rich local demo data: ~4 months of donations, stock, distributions and volunteer shifts.

Every seeded account uses @bubby.test and the same demo password, read from SEED_PASSWORD
or asked on the terminal. Runs once per database (marker in fixture_keys); back up first.

    SEED_PASSWORD=... .venv/Scripts/python.exe -m scripts.seed_demo
"""
from collections import defaultdict
from contextlib import closing
from datetime import timedelta
from getpass import getpass
import hashlib
import os
import random
import secrets
import uuid

from app.security.auth import password_hash
from app.logistics.distributions import _status
from app.db.connection import connect
from app.db.numeric_ids import allocate_account
from app.core.clock import turin_today

DAYS_BACK, DAYS_AHEAD = 120, 14
DOMAIN = "bubby.test"
HYGIENE = "Beni Prima Necessità (Igiene)"

POINTS = [  # (name, district, capacity kg) — the first three already exist in the demo database
    ("Torino Centro", "Centro", 2500), ("Pôle de Lingotto", "Lingotto", 2000),
    ("Maison San Salvario", "San Salvario", 1800), ("Casa del Quartiere Aurora", "Aurora", 1500),
    ("Punto Solidale Mirafiori", "Mirafiori Sud", 1600), ("Spazio Vanchiglia", "Vanchiglia", 1200),
]
COORDINATORS = [("Chiara", "Bianchi", [0, 1]), ("Marco", "Esposito", [2, 3]), ("Sara", "Colombo", [4, 5])]
DONORS = [  # (first, last, company or "", tipologia)
    ("Giulia", "Rossi", "", "Privato"), ("Luca", "Ferrari", "", "Privato"), ("Anna", "Romano", "", "Privato"),
    ("Paolo", "Ricci", "", "Privato"), ("Elena", "Marino", "", "Privato"), ("Davide", "Greco", "", "Privato"),
    ("Franca", "Bruno", "Panetteria Il Forno d'Oro", "Panetteria"),
    ("Stefano", "Gallo", "Ortofrutta Fratelli Gallo", "Ortofrutta"),
    ("Valeria", "Conti", "Supermercato Borgo Nuovo", "Supermercato"),
    ("Andrea", "De Luca", "Ristorante La Mole a Tavola", "Ristorante"),
    ("Simona", "Mancini", "Caseificio Valle di Susa", "Produttore"),
    ("Roberto", "Costa", "Minimarket San Donato", "Supermercato"),
]
VOLUNTEERS = [
    ("Martina", "Giordano"), ("Alessandro", "Rizzo"), ("Sofia", "Lombardi"), ("Matteo", "Moretti"),
    ("Aurora", "Barbieri"), ("Lorenzo", "Fontana"), ("Giorgia", "Santoro"), ("Francesco", "Mariani"),
    ("Alice", "Rinaldi"), ("Gabriele", "Caruso"), ("Emma", "Ferrara"), ("Tommaso", "Galli"),
    ("Beatrice", "Martini"), ("Riccardo", "Leone"), ("Camilla", "Longo"),
]
PRODUCTS = {  # category: (deperibilità, shelf-life days, kg range, products)
    "Prodotti da Forno": ("Alta (Fresco)", 2, (3, 25), ["Pane fresco", "Focacce", "Grissini", "Brioche", "Pane integrale"]),
    "Frutta e Verdura": ("Alta (Fresco)", 5, (5, 60), ["Mele", "Arance", "Insalata", "Zucchine", "Patate", "Carote", "Pomodori"]),
    "Latticini e Formaggi": ("Media Conservazione", 10, (3, 30), ["Yogurt", "Latte UHT", "Mozzarella", "Formaggi freschi", "Burro"]),
    "Pasta e Cereali": ("Lunga Conservazione", 300, (10, 80), ["Pasta", "Riso", "Farina", "Cereali per colazione", "Couscous"]),
    "Scatolame e Legumi": ("Non Deperibile", 500, (8, 50), ["Ceci in scatola", "Fagioli", "Pelati", "Tonno", "Lenticchie"]),
    "Prodotti Infanzia": ("Lunga Conservazione", 200, (2, 15), ["Omogeneizzati", "Latte in polvere", "Biscotti per l'infanzia"]),
    HYGIENE: ("Non Deperibile", 900, (2, 20), ["Sapone", "Dentifricio", "Pannolini", "Detersivo", "Shampoo"]),
}
CATEGORY_WEIGHTS = [16, 22, 14, 18, 14, 6, 10]
TASKS = ("Collecte alimentaire", "Tri des produits", "Aide à la distribution")
SLOTS = (("09:00–12:00", 3), ("14:00–17:00", 3), ("10:00–13:00", 3), ("17:00–20:00", 3))


def seed(db, password, day=None):
    if len(password) < 12:
        raise ValueError("Use a demo password of at least 12 characters.")
    day = day or turin_today()
    rng = random.Random(2026)
    stamp = lambda d, h=None: f"{d.isoformat()} {h if h is not None else rng.randint(8, 18):02d}:{rng.randint(0, 59):02d}:00"
    with db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM fixture_keys WHERE kind='seed' AND label='demo-v1'").fetchone():
            raise SystemExit("Demo data already seeded in this database.")
        db.execute("INSERT INTO fixture_keys VALUES('seed','demo-v1',0)")

        def account(first, last, role, email=None):
            uid = allocate_account(db)
            email = email or f"{first}.{last}".lower().replace(" ", "").replace("'", "") + f"@{DOMAIN}"
            salt = secrets.token_bytes(16)
            db.execute("INSERT INTO accounts(id,email,name,role,salt,password_hash) VALUES (?,?,?,?,?,?)",
                       (uid, email, f"{first} {last}", role, salt, password_hash(password, salt)))
            joined = day - timedelta(days=rng.randint(DAYS_BACK, DAYS_BACK + 200))
            db.execute("""UPDATE profiles SET first_name=?, last_name=?, phone=?, city='Torino', country='Italia',
                          avatar=?, joined_at=?, biography=? WHERE account_id=?""",
                       (first, last, f"+39 3{rng.randint(10, 49)} {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
                        rng.choice(("forest", "seedling", "harvest")), stamp(joined),
                        "Compte de démonstration Buby Solidale.", uid))
            return uid

        # Points: reuse existing ones by name, add the others.
        points = []
        for name, district, capacity in POINTS:
            row = db.execute("SELECT id_punto FROM punti_ritiro WHERE nome=?", (name,)).fetchone()
            pid = row[0] if row else db.execute("INSERT INTO punti_ritiro(nome,quartiere,capacita_max_kg) VALUES (?,?,?)",
                                                (name, district, capacity)).lastrowid
            db.execute("UPDATE punti_ritiro SET capacita_max_kg=MAX(capacita_max_kg,?) WHERE id_punto=?", (capacity, pid))
            points.append(pid)

        coordinators = []
        for first, last, mine in COORDINATORS:
            uid = account(first, last, "coordinator")
            coordinators.append(uid)
            for i in mine:
                db.execute("INSERT OR IGNORE INTO coordinator_points VALUES(?,?)", (uid, points[i]))

        donors = []
        for first, last, company, kind in DONORS:
            uid = account(first, last, "donor", f"{company or first + '.' + last}".lower()
                          .replace(" ", ".").replace("'", "") + f"@{DOMAIN}")
            db.execute("INSERT INTO donatori(id_donatore,nome_donatore,tipologia_donatore) VALUES (?,?,?)",
                       (uid, company or f"{first} {last}", kind))
            db.execute("INSERT INTO donor_details VALUES(?,?,?)", (uid, "corporate" if company else "individual", company))
            donors.append((uid, 4 if company else 1))  # businesses give more often

        volunteers = []
        for first, last in VOLUNTEERS:
            uid = account(first, last, "volunteer")
            db.execute("INSERT INTO volontari(id_volontario,data_registrazione) VALUES (?,?)",
                       (uid, (day - timedelta(days=rng.randint(DAYS_BACK, 400))).isoformat()))
            for wd in rng.sample(range(1, 8), rng.randint(2, 4)):
                db.execute("INSERT INTO volunteer_days VALUES(?,?)", (uid, wd))
            volunteers.append(uid)

        districts = [p[1] for p in POINTS]
        households = []
        for _ in range(90):
            households.append((db.execute("""INSERT INTO beneficiari(fascia_eta,componenti_nucleo,quartiere_residenza)
                VALUES (?,?,?)""", (rng.choice(("18-30", "31-45", "46-64", "65+")), rng.choice((1, 2, 2, 3, 3, 4, 4, 5, 6)),
                                    rng.choice(districts))).lastrowid))

        # Donations, day by day; collected ones feed the stock, distributions draw from it.
        stock = defaultdict(float)
        expiring = defaultdict(float)
        served = defaultdict(set)
        donor_ids, weights = zip(*donors)
        categories = list(PRODUCTS)
        for back in range(DAYS_BACK, -1, -1):
            d = day - timedelta(days=back)
            batches = {}
            for _ in range(rng.randint(1, 4) + (d.weekday() >= 5) + 2 * (back < 7)):
                donor = rng.choices(donor_ids, weights)[0]
                cat = rng.choices(categories, CATEGORY_WEIGHTS)[0]
                perish, life, (lo, hi), names = PRODUCTS[cat]
                kg = round(rng.uniform(lo, hi), 1)
                expiry = d + timedelta(days=max(1, int(life * rng.uniform(0.6, 1.3))))
                roll = rng.random()
                if back >= 7:
                    state = "collected" if roll < 0.86 else "expired"
                else:
                    state = ("pending", "accepted", "assigned", "collected")[(roll > .35) + (roll > .55) + (roll > .8)]
                point = rng.choice(points) if state in ("assigned", "collected") else None
                status = {"expired": "SCADUTA", "collected": "RITIRATA_STOCCATA"}.get(state, "IN_ATTESA")
                did = db.execute("""INSERT INTO donazioni(id_donatore,id_punto,categoria,deperibilita,descrizione_prodotto,
                    quantita_kg,data_ricezione,data_scadenza,stato) VALUES (?,?,?,?,?,?,?,?,?)""",
                    (donor, point, cat, perish, rng.choice(names), kg, d.isoformat(), expiry.isoformat(), status)).lastrowid
                unit = "pcs" if cat == HYGIENE else "kg"
                batch = batches.get(donor)
                if batch is None:
                    request = str(uuid.UUID(int=rng.getrandbits(128)))
                    batch = batches[donor] = db.execute("""INSERT INTO donation_batches(donor_id,request_id,fingerprint,notes)
                        VALUES (?,?,?,?)""", (donor, request, hashlib.sha256(request.encode()).hexdigest(),
                                              rng.choice(("", "", "Ritiro al mattino, grazie.", "Citofono 2B")))).lastrowid
                db.execute("INSERT INTO donation_batch_items VALUES(?,?,?,?)",
                           (did, batch, rng.randint(5, 40) if unit == "pcs" else kg, unit))
                if state != "pending" and state != "expired":
                    db.execute("INSERT INTO donazioni_accettate(id_donazione,unita,accettata_il) VALUES (?,?,?)",
                               (did, rng.randint(5, 40) if cat == HYGIENE else None, stamp(d)))
                if state == "collected":
                    stock[point, cat] += kg
                    if expiry <= day + timedelta(days=2) and back <= 6:
                        expiring[point, cat] += kg

            # Distributions at each point, from what is in stock that day.
            for pid in points:
                if rng.random() > 0.45:
                    continue
                for family in rng.sample(households, rng.randint(1, 4)):
                    for cat in rng.sample(categories, rng.randint(1, 3)):
                        kg = round(min(stock[pid, cat] * rng.uniform(0.05, 0.18), rng.uniform(2, 7)), 1)
                        if kg < 0.5:
                            continue
                        stock[pid, cat] -= kg
                        db.execute("""INSERT INTO distribuzioni(id_punto,id_beneficiario_anonimo,categoria,data_distribuzione,
                            kg_distribuiti,pasti_equivalenti) VALUES (?,?,?,?,?,?)""",
                                   (pid, family, cat, d.isoformat(), kg, round(kg * 2)))
                        served[pid].add(family)

        for (pid, cat), kg in stock.items():
            threshold = rng.choice((5, 10, 10, 15, 20, 25, 30))
            db.execute("""INSERT INTO giacenze(id_punto,categoria,quantita_disponibile_kg,soglia_minima_kg,kg_in_scadenza_48h)
                VALUES (?,?,?,?,?) ON CONFLICT(id_punto,categoria) DO UPDATE SET
                quantita_disponibile_kg=excluded.quantita_disponibile_kg, soglia_minima_kg=excluded.soglia_minima_kg,
                kg_in_scadenza_48h=excluded.kg_in_scadenza_48h""",
                       (pid, cat, round(max(kg, 0), 1), threshold, round(expiring[pid, cat], 1)))
            _status(db, pid, cat)
        for pid in points:
            db.execute("UPDATE punti_ritiro SET famiglie_assistite=? WHERE id_punto=?", (len(served[pid]), pid))

        # Volunteer shifts: history (mostly validated), recent ones to validate, future ones to cover.
        busy = set()
        for back in range(DAYS_BACK, -DAYS_AHEAD - 1, -1):
            d = day - timedelta(days=back)
            for pid in points:
                for _ in range(rng.choice((0, 1, 1, 2))):
                    slot, hours = rng.choice(SLOTS)
                    free = [v for v in volunteers if (v, d, slot) not in busy]
                    who = rng.choice(free)
                    if back > 0:
                        roll = rng.random()
                        state = "COMPLETATO" if roll < .82 else "ANNULLATO" if roll < .92 else "COPERTO" if back <= 7 else "COMPLETATO"
                    else:
                        state = "COPERTO" if rng.random() < .6 else "SCOPERTO"
                    holder = who if state in ("COPERTO", "COMPLETATO") else None
                    if holder:
                        busy.add((who, d, slot))
                    sid = db.execute("""INSERT INTO turni(id_punto,id_volontario,data_turno,fascia_oraria,ore_durata,mansione,stato)
                        VALUES (?,?,?,?,?,?,?)""", (pid, holder, d.isoformat(), slot, hours, rng.choice(TASKS), state)).lastrowid
                    booked = d - timedelta(days=rng.randint(2, 10))
                    if state != "SCOPERTO":
                        db.execute("INSERT INTO volunteer_events VALUES(?,?,?,?,?)", (None, who, sid, "confirmed", stamp(min(booked, day))))
                    if state == "ANNULLATO":
                        db.execute("INSERT INTO volunteer_events VALUES(?,?,?,?,?)", (None, who, sid, "cancelled", stamp(min(d, day))))
                    if state == "COMPLETATO":
                        db.execute("INSERT INTO volunteer_events VALUES(?,?,?,?,?)", (None, who, sid, "completed", stamp(d, 20)))
                        db.execute("INSERT INTO volunteer_attendance(shift_id,hours,verified_by,verified_at) VALUES (?,?,?,?)",
                                   (sid, hours - rng.choice((0, 0, 0, 0.5)), rng.choice(coordinators), stamp(d + timedelta(days=1))))
                    if state == "SCOPERTO" and rng.random() < .3:
                        db.execute("INSERT OR IGNORE INTO mission_favorites VALUES(?,?)", (rng.choice(volunteers), sid))

    return dict(coordinators=len(coordinators), donors=len(donors), volunteers=len(volunteers), points=len(points))


if __name__ == "__main__":
    pw = os.environ.get("SEED_PASSWORD") or getpass("Demo password for every seeded account: ")
    with closing(connect()) as db:
        print(seed(db, pw))
        for table in ("accounts", "donazioni", "distribuzioni", "giacenze", "turni", "beneficiari"):
            print(table, db.execute(f"SELECT count(*) FROM {table}").fetchone()[0])
