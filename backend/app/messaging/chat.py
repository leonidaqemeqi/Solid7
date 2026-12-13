"""In-app chat between donors or volunteers and the coordination (migration 19).

Each donor or volunteer has one conversation with the coordination team; any coordinator can answer.
- The chat is a conversation between known people: messages are stored and shown as written (a member may give
  a phone number on purpose). Only the member and coordinators can read them (permissions chat.write/chat.manage).
- The AI never reads that text. When a member's message is about the work (an offer, a cancellation, a shift,
  a delay...), an anonymised copy enters the AI review: a donor's message as a donor e-mail, a volunteer's as a
  volunteer message (channel "chat"). Small talk ("ciao", "grazie": intent ALTRO) stays in the chat only.
  A coordinator can still send any member message to the AI by hand (POST .../messaggi/{id}/analizza).
  The proposal waits for a coordinator's decision, like every communication (app.ai.communications).
- Coordinators get an in-app notification and, when SMTP is configured, an e-mail alert (app.shared.mailer).
  The e-mail leaves the platform, so it carries the anonymised text only.
- Unread state is the id of the last message each side has read.
"""
from contextlib import closing
import json

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field

from app.accounts.photos import photo_sql
from app.ai import extractor
from app.ai.anonymizer import anonymize
from app.ai.communications import _points, store_email, store_volunteer_message
from app.core.clock import turin_now
from app.security.rbac import require_permission
from app.shared import mailer
from app.shared.notifications import coordinators, notify

MEMBER_LINKS = {"donor": "/donor/messaggi", "volunteer": "/volunteer/messaggi"}
COORDINATOR_LINK = "/coordinator/chat"
AI_KIND = {"donor": "email", "volunteer": "messaggio"}
AI_TABLE = {"email": ("email_donatori", "id_email"), "messaggio": ("messaggi_volontari", "id_messaggio")}


def install(db):
    if db.execute("SELECT 1 FROM auth_migrations WHERE version=19").fetchone():
        return
    db.execute("""CREATE TABLE chat_conversazioni(
        id INTEGER PRIMARY KEY,
        account_id INTEGER NOT NULL UNIQUE REFERENCES accounts(id),
        creata_il TEXT NOT NULL,
        aggiornata_il TEXT NOT NULL,
        letto_utente INTEGER NOT NULL DEFAULT 0,
        letto_coordinamento INTEGER NOT NULL DEFAULT 0)""")
    db.execute("""CREATE TABLE chat_messaggi(
        id INTEGER PRIMARY KEY,
        id_conversazione INTEGER NOT NULL REFERENCES chat_conversazioni(id),
        autore INTEGER NOT NULL REFERENCES accounts(id),
        lato TEXT NOT NULL CHECK (lato IN ('UTENTE','COORDINAMENTO')),
        testo TEXT NOT NULL,
        inviato_il TEXT NOT NULL,
        dati_oscurati_json TEXT NOT NULL DEFAULT '{}',
        ai_tipo TEXT CHECK (ai_tipo IS NULL OR ai_tipo IN ('email','messaggio')),
        ai_id INTEGER)""")
    db.execute("CREATE INDEX chat_messaggi_conversazione ON chat_messaggi(id_conversazione, id)")
    for code, roles in (("chat.write", ("donor", "volunteer")), ("chat.manage", ("coordinator",))):
        key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
        for role in roles:
            db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code=?", (key, role))
    db.execute("INSERT INTO auth_migrations VALUES(19)")


class NewChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    testo: str = Field(min_length=1, max_length=2000)


def _excerpt(text, size=140):
    text = " ".join(text.split())
    return text if len(text) <= size else text[:size - 1].rstrip() + "…"


def _messages(db, conversation, after, staff):
    rows = db.execute("""SELECT m.*, p.display_name AS autore_nome FROM chat_messaggi m
                         LEFT JOIN profiles p ON p.account_id = m.autore
                         WHERE m.id_conversazione=? AND m.id>? ORDER BY m.id""", (conversation, after)).fetchall()
    out = []
    for r in rows:
        item = dict(id=r["id"], lato=r["lato"], autore=r["autore"], autore_nome=r["autore_nome"], testo=r["testo"],
                    inviato_il=r["inviato_il"], dati_oscurati=json.loads(r["dati_oscurati_json"] or "{}"))
        if staff and r["ai_tipo"]:
            table, key = AI_TABLE[r["ai_tipo"]]
            source = db.execute(f"SELECT nlp_intent, stato_validazione FROM {table} WHERE {key}=?",
                                (r["ai_id"],)).fetchone()
            item["analisi"] = dict(tipo=r["ai_tipo"], id=r["ai_id"], intento=source and source["nlp_intent"],
                                   stato=source and source["stato_validazione"])
        out.append(item)
    return out


def _conversation_row(db, where, params):
    return db.execute(f"""SELECT c.*, a.role, p.display_name AS nome, {photo_sql('a.id', 'p.avatar')} AS avatar_url,
                             (SELECT MAX(id) FROM chat_messaggi m WHERE m.id_conversazione=c.id) AS ultimo_id
                          FROM chat_conversazioni c JOIN accounts a ON a.id=c.account_id
                          LEFT JOIN profiles p ON p.account_id=a.id WHERE {where}""", params)


def _summary(db, row):
    last = db.execute("SELECT lato, testo, inviato_il FROM chat_messaggi WHERE id_conversazione=? ORDER BY id DESC LIMIT 1",
                      (row["id"],)).fetchone()
    unread = db.execute("""SELECT COUNT(*) FROM chat_messaggi WHERE id_conversazione=? AND lato='UTENTE' AND id>?""",
                        (row["id"], row["letto_coordinamento"])).fetchone()[0]
    return dict(id=row["id"], utente=dict(id=row["account_id"], nome=row["nome"], ruolo=row["role"],
                                         avatar_url=row["avatar_url"]),
                aggiornata_il=row["aggiornata_il"], non_letti=unread,
                ultimo=dict(lato=last["lato"], testo=_excerpt(last["testo"]), inviato_il=last["inviato_il"]) if last else None)


def _to_ai(db, account_id, role, email, text, when, force=False):
    """Send an anonymised copy of a member's message to the AI review, when it is about the work (or `force`).
    Returns (kind, id) of the new communication, or (None, None) when the message stays in the chat only."""
    kind = AI_KIND[role]
    masked_text, masked = anonymize(text)
    if not force:
        try:
            relevant = extractor.analyse(kind, masked_text, when, _points(db))["intento"] != "ALTRO"
        except ValueError:
            relevant = False
        if not relevant:
            return None, None
    if kind == "email":
        return kind, store_email(db, email, "Messaggio dalla chat", masked_text, when, masked, donor=account_id)
    return kind, store_volunteer_message(db, account_id, "chat", masked_text, when, masked)


def _add(db, conversation, author, side, text, when, masked=None, ai=(None, None)):
    key = db.execute("""INSERT INTO chat_messaggi(id_conversazione,autore,lato,testo,inviato_il,dati_oscurati_json,ai_tipo,ai_id)
                        VALUES (?,?,?,?,?,?,?,?)""",
                     (conversation, author, side, text, when, json.dumps(masked or {}), *ai)).lastrowid
    db.execute("UPDATE chat_conversazioni SET aggiornata_il=?, " +
               ("letto_utente" if side == "UTENTE" else "letto_coordinamento") + "=? WHERE id=?", (when, key, conversation))
    return key


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/chat", tags=["chat"])

    # --- Donor or volunteer: their own conversation -------------------------------------------------

    def member(account):
        require_permission(account, "chat.write")
        if account["role"] not in MEMBER_LINKS:
            raise HTTPException(403, "Solo donatori e volontari scrivono in questa chat.")
        return account

    @router.get("")
    def my_conversation(account=Depends(current), dopo: int = Query(0, ge=0)):
        member(account)
        with closing(connect()) as db:
            row = db.execute("SELECT * FROM chat_conversazioni WHERE account_id=?", (account["id"],)).fetchone()
            if not row:
                return dict(id=None, messaggi=[], non_letti=0, email_attiva=mailer.enabled())
            unread = db.execute("""SELECT COUNT(*) FROM chat_messaggi WHERE id_conversazione=? AND lato='COORDINAMENTO'
                                   AND id>?""", (row["id"], row["letto_utente"])).fetchone()[0]
            return dict(id=row["id"], messaggi=_messages(db, row["id"], dopo, staff=False), non_letti=unread,
                        email_attiva=mailer.enabled())

    @router.post("/messaggi", status_code=201)
    def send_as_member(data: NewChatMessage, account=Depends(current)):
        member(account)
        text = data.testo
        when = turin_now().isoformat()
        with closing(connect()) as db, db:
            db.execute("INSERT OR IGNORE INTO chat_conversazioni(account_id,creata_il,aggiornata_il) VALUES (?,?,?)",
                       (account["id"], when, when))
            conversation = db.execute("SELECT id FROM chat_conversazioni WHERE account_id=?", (account["id"],)).fetchone()[0]
            ai = _to_ai(db, account["id"], account["role"], account["email"], text, when)
            key = _add(db, conversation, account["id"], "UTENTE", text, when, ai=ai)
            role = "Donatore" if account["role"] == "donor" else "Volontario"
            notify(db, coordinators(db), "chat.message", f"Nuovo messaggio da {account['name']}",
                   f"{role} · {_excerpt(text, 100)}", f"{COORDINATOR_LINK}?c={conversation}", actor=account["id"])
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)", (account["id"], "chat.send", key))
            message = _messages(db, conversation, key - 1, staff=False)[0]
        mailer.alert(f"[Buby Solidale] Nuovo messaggio in chat da {account['name']}",
                     f"{role}: {account['name']}\n\n{anonymize(text)[0]}\n\n"
                     f"I dati personali sono oscurati in questa e-mail: il testo completo è nella piattaforma.\n"
                     f"{mailer.public_url(COORDINATOR_LINK)}?c={conversation}\n")
        return message

    @router.post("/letti")
    def mark_read_as_member(account=Depends(current)):
        member(account)
        with closing(connect()) as db, db:
            db.execute("""UPDATE chat_conversazioni SET letto_utente=COALESCE((SELECT MAX(id) FROM chat_messaggi m
                          WHERE m.id_conversazione=chat_conversazioni.id), 0) WHERE account_id=?""", (account["id"],))
        return dict(ok=True)

    # --- Coordination: every conversation ----------------------------------------------------------

    def staff(account):
        require_permission(account, "chat.manage")
        return account

    def conversation_or_404(db, key):
        row = _conversation_row(db, "c.id=?", (key,)).fetchone()
        if not row:
            raise HTTPException(404, "Conversazione non trovata.")
        return row

    @router.get("/conversazioni")
    def conversations(account=Depends(current), q: str | None = Query(None, max_length=80)):
        staff(account)
        with closing(connect()) as db:
            where, params = "1=1", ()
            if q and q.strip():
                where, params = "p.display_name LIKE ?", (f"%{q.strip()}%",)
            rows = _conversation_row(db, where + " ORDER BY c.aggiornata_il DESC, c.id DESC", params).fetchall()
            items = [_summary(db, r) for r in rows]
            return dict(elementi=items, non_letti=sum(i["non_letti"] for i in items), email_attiva=mailer.enabled())

    @router.get("/conversazioni/{key}")
    def conversation(key: int, account=Depends(current), dopo: int = Query(0, ge=0)):
        staff(account)
        with closing(connect()) as db:
            row = conversation_or_404(db, key)
            return dict(**_summary(db, row), messaggi=_messages(db, key, dopo, staff=True))

    @router.post("/conversazioni/{key}/messaggi", status_code=201)
    def answer(key: int, data: NewChatMessage, account=Depends(current)):
        staff(account)
        when = turin_now().isoformat()
        with closing(connect()) as db, db:
            row = conversation_or_404(db, key)
            message_id = _add(db, key, account["id"], "COORDINAMENTO", data.testo, when)
            notify(db, [row["account_id"]], "chat.answer", "Nuova risposta dal coordinamento",
                   _excerpt(data.testo, 100), MEMBER_LINKS.get(row["role"]), actor=account["id"])
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                       (account["id"], "chat.answer", message_id))
            return _messages(db, key, message_id - 1, staff=True)[0]

    @router.post("/conversazioni/{key}/messaggi/{message_id}/analizza")
    def send_to_ai(key: int, message_id: int, account=Depends(current)):
        """A coordinator sends a member's message the automatic filter kept out of the AI review."""
        staff(account)
        require_permission(account, "ai.review")
        with closing(connect()) as db, db:
            row = conversation_or_404(db, key)
            message = db.execute("SELECT * FROM chat_messaggi WHERE id=? AND id_conversazione=?", (message_id, key)).fetchone()
            if not message:
                raise HTTPException(404, "Messaggio non trovato.")
            if message["lato"] != "UTENTE":
                raise HTTPException(422, "Solo i messaggi di donatori e volontari vanno all'AI.")
            if message["ai_tipo"]:
                raise HTTPException(409, "Messaggio già inviato all'AI.")
            member_row = db.execute("SELECT email FROM accounts WHERE id=?", (row["account_id"],)).fetchone()
            ai = _to_ai(db, row["account_id"], row["role"], member_row["email"], message["testo"],
                        message["inviato_il"], force=True)
            db.execute("UPDATE chat_messaggi SET ai_tipo=?, ai_id=? WHERE id=?", (*ai, message_id))
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                       (account["id"], "chat.to_ai", message_id))
            return _messages(db, key, message_id - 1, staff=True)[0]

    @router.post("/conversazioni/{key}/letti")
    def mark_read_as_staff(key: int, account=Depends(current)):
        staff(account)
        with closing(connect()) as db, db:
            conversation_or_404(db, key)
            db.execute("""UPDATE chat_conversazioni SET letto_coordinamento=COALESCE((SELECT MAX(id) FROM chat_messaggi
                          WHERE id_conversazione=?), 0) WHERE id=?""", (key, key))
        return dict(ok=True)

    return router
