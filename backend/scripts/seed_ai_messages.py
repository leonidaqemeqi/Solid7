"""Add synthetic messages for the "Messaggi e AI" page to a local database.

The messages go through the same path as POST /api/v1/comunicazioni: they are anonymized, stored, then
analysed, and wait for a coordinator's review. Point names, donors and volunteers are taken from the database,
so the AI finds the points that exist there. Dates are relative to today.
All texts are invented; the names and phone numbers in them are fake and are masked before storage.

    SOLID7_DB=demo.sqlite .venv/Scripts/python.exe -m scripts.seed_ai_messages

Runs once: it stops if the database already has messages, unless --force is given.
"""
from contextlib import closing
from datetime import timedelta
import sys

from app.ai.anonymizer import anonymize, sender_reference
from app.ai.communications import run_analysis
from app.core.clock import turin_now
from app.db.connection import connect

EMAILS = [
    ("info@forno-sim.it", "Pane invenduto stasera",
     "Buongiorno, stasera alla chiusura avremo circa 18 kg di pane e focacce invendute. Possiamo portarle a {p1} "
     "verso le 19:30? Chiedete pure del sig. Bianchi al 011 5551234.", 2),
    ("logistica@super-sim.it", "Urgente: yogurt in scadenza",
     "Urgente: abbiamo 45 kg di yogurt e mozzarelle che scadono dopodomani. Potete ritirarli entro domani mattina "
     "presso il nostro magazzino in via Roma 12? Grazie, Laura", 1),
    ("contatti@ortofrutta-sim.it", "Offerta frutta e verdura",
     "Salve, possiamo donarvi 120 kg di mele e 60 kg di zucchine molto mature, da consumare entro 3 giorni. "
     "Le consegniamo a {p2} con il nostro furgone.", 3),
    ("segreteria@scuola-sim.it", "Informazioni per una raccolta",
     "Buongiorno, siamo una scuola e vorremmo organizzare una raccolta di pasta e legumi a gennaio. "
     "Potete spiegarci come funziona e quali prodotti servono di più?", 5),
    ("amministrazione@mensa-sim.it", "Annullamento consegna",
     "Purtroppo dobbiamo annullare la consegna di conserve prevista per venerdì: il fornitore non ci ha consegnato "
     "la merce. Ci scusiamo, vi riscriveremo appena possibile.", 4),
]
VOLUNTEER = [
    ("whatsapp", "Ciao, sabato sono disponibile per il turno a {p1} dalle 9 alle 13. Fatemi sapere!", 6),
    ("sms", "Scusate, domani non riesco a venire al turno pomeridiano a {p2}, ho un impegno di famiglia.", 2),
    ("whatsapp", "Sono in ritardo di 20 minuti per il turno di oggi, c'è traffico. Arrivo verso le 15:20.", 0),
    ("email", "Mi chiamo Giulia Verdi, martedì sono disponibile per il turno a {p3} dalle 8 alle 12. "
              "Il mio numero è 333 4445566.", 7),
]
NOTES = [
    (1, "Mancano latte e pannolini: oggi abbiamo servito 32 famiglie e le scorte finiscono entro giovedì."),
    (2, "Troppa verdura arrivata dal mercato: rischiamo di buttare 25 kg di insalata e zucchine entro domani "
        "se non li spostiamo a {p1}. La signora Rossi (tel. 347 1112233) può aiutare con il trasporto."),
    (3, "Servono circa 40 kg di pasta e riso per la distribuzione di sabato, abbiamo 50 famiglie iscritte."),
    (0, "Ritirati 30 kg di prodotti da forno, distribuiti quasi tutti. Nessun problema da segnalare."),
]


def _fill(text, points):
    return text.format(**{f"p{i + 1}": name for i, name in enumerate(points)})


def _next(db, table, key):
    return db.execute(f"SELECT COALESCE(MAX({key}),0)+1 FROM {table}").fetchone()[0]


def main(force=False):
    with closing(connect()) as db, db:
        existing = sum(db.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                       for t in ("email_donatori", "messaggi_volontari", "note_operatori"))
        if existing and not force:
            raise SystemExit(f"The database already has {existing} messages. Use --force to add more.")
        points = db.execute("SELECT id_punto, nome FROM punti_ritiro ORDER BY id_punto LIMIT 3").fetchall()
        volunteers = [r[0] for r in db.execute("SELECT id_volontario FROM volontari ORDER BY id_volontario LIMIT 4")]
        if len(points) < 3 or not volunteers:
            raise SystemExit("The database needs at least 3 pickup points and 1 volunteer.")
        names = [p[1] for p in points]
        now = turin_now().replace(microsecond=0)
        added = 0
        for sender, subject, body, hours_ago in EMAILS:
            text, masked = anonymize(_fill(body, names))
            key = _next(db, "email_donatori", "id_email")
            db.execute("""INSERT INTO email_donatori(id_email,mittente,oggetto,data_ricezione,testo_anonimizzato)
                          VALUES (?,?,?,?,?)""",
                       (key, sender_reference(sender), subject,
                        (now - timedelta(hours=hours_ago)).isoformat(), text))
            run_analysis(db, "email", key, masked)
            added += 1
        for i, (channel, body, hours_ago) in enumerate(VOLUNTEER):
            text, masked = anonymize(_fill(body, names))
            key = _next(db, "messaggi_volontari", "id_messaggio")
            db.execute("""INSERT INTO messaggi_volontari(id_messaggio,id_volontario,canale,data_messaggio,
                          testo_anonimizzato) VALUES (?,?,?,?,?)""",
                       (key, volunteers[i % len(volunteers)], channel,
                        (now - timedelta(hours=hours_ago)).isoformat(), text))
            run_analysis(db, "messaggio", key, masked)
            added += 1
        for i, (days_ago, body) in enumerate(NOTES):
            text, masked = anonymize(_fill(body, names))
            key = _next(db, "note_operatori", "id_nota")
            db.execute("""INSERT INTO note_operatori(id_nota,id_punto,operatore,data_nota,testo_anonimizzato)
                          VALUES (?,?,?,?,?)""",
                       (key, points[i % len(points)][0], "seed", (now - timedelta(days=days_ago)).date().isoformat(),
                        text))
            run_analysis(db, "nota", key, masked)
            added += 1
    print(f"{added} messages added and analysed, waiting for review.")


if __name__ == "__main__":
    main(force="--force" in sys.argv)
