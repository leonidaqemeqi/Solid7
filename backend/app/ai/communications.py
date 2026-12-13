"""Communications and their AI analysis, with human review (task 22, API #32 and #34).

The three source tables of the data contract (email_donatori, messaggi_volontari, note_operatori) keep the
anonymised text and, once a coordinator has decided, the validated intent and fields. Migration 18 adds:
- ai_analisi:   the latest proposal of the extractor for each message (or the error if it failed);
- ai_revisioni: every human decision, with the fields the reviewer changed and the reason.

Rules (human in the loop):
- a new text is anonymised before it is stored; the raw text is never written anywhere;
- every proposal starts DA_VALIDARE; approving or rejecting it is the coordinator's decision, recorded once;
- a failed analysis cannot be approved; approval changes no stock, offer or shift by itself: the
  coordinator applies the proposed action from the usual screens.
"""
import json
from contextlib import closing
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ai import extractor
from app.ai.anonymizer import anonymize, sender_reference
from app.core.clock import turin_now
from app.security.rbac import require_permission

Kind = Literal["email", "messaggio", "nota"]
STATES = ("DA_VALIDARE", "APPROVATA", "RIFIUTATA")
SOURCES = {
    "email": dict(table="email_donatori", key="id_email", date="data_ricezione", json=True),
    "messaggio": dict(table="messaggi_volontari", key="id_messaggio", date="data_messaggio", json=False),
    "nota": dict(table="note_operatori", key="id_nota", date="data_nota", json=True),
}
FIELDS = {"email": {"intento", "categorie", "kg_totale", "scadenza", "urgenza", "punti"},
          "messaggio": {"intento", "data_turno", "dalle", "alle", "ritardo_minuti", "punti"},
          "nota": {"intento", "categorie", "kg_totale", "scadenza", "famiglie", "punti"}}


def install(db):
    """Migration 18: analysis and review tables, AI permissions, existing senders reduced to their
    organisation and existing texts passed through the anonymizer again."""
    if not db.execute("SELECT 1 FROM auth_migrations WHERE version=18").fetchone():
        db.execute("""CREATE TABLE ai_analisi(
            tipo TEXT NOT NULL CHECK (tipo IN ('email','messaggio','nota')),
            id_sorgente INTEGER NOT NULL,
            versione TEXT NOT NULL,
            analizzata_il TEXT NOT NULL,
            esito TEXT NOT NULL CHECK (esito IN ('OK','ERRORE')),
            errore TEXT,
            confidenza REAL CHECK (confidenza IS NULL OR confidenza BETWEEN 0 AND 1),
            risultato_json TEXT,
            dati_oscurati_json TEXT NOT NULL DEFAULT '{}',
            PRIMARY KEY (tipo, id_sorgente))""")
        db.execute("""CREATE TABLE ai_revisioni(
            id_revisione INTEGER PRIMARY KEY,
            tipo TEXT NOT NULL CHECK (tipo IN ('email','messaggio','nota')),
            id_sorgente INTEGER NOT NULL,
            decisione TEXT NOT NULL CHECK (decisione IN ('APPROVATA','RIFIUTATA')),
            correzioni_json TEXT NOT NULL DEFAULT '{}',
            motivo TEXT,
            revisore INTEGER NOT NULL REFERENCES accounts(id),
            revisionata_il TEXT NOT NULL)""")
        db.execute("CREATE INDEX ai_revisioni_sorgente ON ai_revisioni(tipo, id_sorgente)")
        for code in ("ai.read", "ai.review"):
            key = db.execute("INSERT INTO permissions(code) VALUES(?)", (code,)).lastrowid
            db.execute("INSERT INTO role_permissions SELECT id,? FROM roles WHERE code='coordinator'", (key,))
        for row in db.execute("SELECT id_email, mittente FROM email_donatori").fetchall():
            db.execute("UPDATE email_donatori SET mittente=? WHERE id_email=?", (sender_reference(row[1]), row[0]))
        for kind, src in SOURCES.items():
            for key, text in db.execute(f"SELECT {src['key']}, testo_anonimizzato FROM {src['table']}").fetchall():
                db.execute(f"UPDATE {src['table']} SET testo_anonimizzato=? WHERE {src['key']}=?", (anonymize(text)[0], key))
        db.execute("INSERT INTO auth_migrations VALUES(18)")
    # Messages imported or written without the API get their first analysis at startup.
    for kind, src in SOURCES.items():
        for (key,) in db.execute(f"""SELECT {src['key']} FROM {src['table']} WHERE {src['key']} NOT IN
                                     (SELECT id_sorgente FROM ai_analisi WHERE tipo=?)""", (kind,)).fetchall():
            run_analysis(db, kind, key)


def _points(db):
    return [tuple(r) for r in db.execute("SELECT id_punto, nome, quartiere FROM punti_ritiro ORDER BY id_punto")]


def _source(db, kind, key):
    src = SOURCES[kind]
    row = db.execute(f"SELECT * FROM {src['table']} WHERE {src['key']}=?", (key,)).fetchone()
    if not row:
        raise HTTPException(404, "Comunicazione non trovata.")
    return row


def run_analysis(db, kind, key, masked=None):
    """Analyse one stored message and save the proposal (or the error). While the message is still to be
    reviewed, the proposal is also copied into the contract columns (nlp_intent, nlp_extracted_json, urgenza)."""
    row = _source(db, kind, key)
    src = SOURCES[kind]
    now = turin_now().isoformat()
    try:
        result = extractor.analyse(kind, row["testo_anonimizzato"], row[src["date"]], _points(db),
                                   row["oggetto"] if kind == "email" else None)
    except Exception as error:   # a failure is stored and shown, never hidden
        db.execute("""INSERT OR REPLACE INTO ai_analisi(tipo,id_sorgente,versione,analizzata_il,esito,errore,confidenza,
                      risultato_json,dati_oscurati_json) VALUES (?,?,?,?, 'ERRORE', ?, NULL, NULL,
                      COALESCE((SELECT dati_oscurati_json FROM ai_analisi WHERE tipo=? AND id_sorgente=?), ?))""",
                   (kind, key, extractor.VERSION, now, str(error)[:300] or type(error).__name__, kind, key,
                    json.dumps(masked or {})))
        return
    db.execute("""INSERT OR REPLACE INTO ai_analisi(tipo,id_sorgente,versione,analizzata_il,esito,errore,confidenza,
                  risultato_json,dati_oscurati_json) VALUES (?,?,?,?, 'OK', NULL, ?, ?,
                  COALESCE(?, (SELECT dati_oscurati_json FROM ai_analisi WHERE tipo=? AND id_sorgente=?), '{}'))""",
               (kind, key, result["versione"], now, result["confidenza"], json.dumps(result, ensure_ascii=False),
                json.dumps(masked) if masked is not None else None, kind, key))
    if row["stato_validazione"] == "DA_VALIDARE":
        _write_contract_columns(db, kind, key, result)


def store_email(db, sender, subject, text, when, masked, donor=None):
    """Store one donor e-mail whose subject and text are already anonymised, then analyse it.
    Shared by the coordinator's form and the in-app chat (app.messaging.chat). Returns the new id."""
    key = db.execute("SELECT COALESCE(MAX(id_email),0)+1 FROM email_donatori").fetchone()[0]
    if donor is not None and not db.execute("SELECT 1 FROM donatori WHERE id_donatore=?", (donor,)).fetchone():
        donor = None
    db.execute("""INSERT INTO email_donatori(id_email,id_donatore,mittente,oggetto,data_ricezione,testo_anonimizzato)
                  VALUES (?,?,?,?,?,?)""", (key, donor, sender_reference(sender), subject, when, text))
    run_analysis(db, "email", key, masked)
    return key


def store_volunteer_message(db, volunteer, channel, text, when, masked):
    """Store one volunteer message whose text is already anonymised, then analyse it. Returns the new id."""
    key = db.execute("SELECT COALESCE(MAX(id_messaggio),0)+1 FROM messaggi_volontari").fetchone()[0]
    db.execute("INSERT OR IGNORE INTO volontari(id_volontario) VALUES (?)", (volunteer,))
    db.execute("""INSERT INTO messaggi_volontari(id_messaggio,id_volontario,canale,data_messaggio,testo_anonimizzato)
                  VALUES (?,?,?,?,?)""", (key, volunteer, channel, when, text))
    run_analysis(db, "messaggio", key, masked)
    return key


def _write_contract_columns(db, kind, key, values):
    src = SOURCES[kind]
    sets, params = ["nlp_intent=?"], [values["intento"]]
    if src["json"]:
        sets.append("nlp_extracted_json=?")
        params.append(json.dumps({k: v for k, v in values.items() if k in FIELDS[kind] | {"kg_per_categoria", "motivi_urgenza", "ritiro"}},
                                 ensure_ascii=False))
    if kind == "email":
        sets.append("urgenza=?")
        params.append(values["urgenza"])
    db.execute(f"UPDATE {src['table']} SET {', '.join(sets)} WHERE {src['key']}=?", (*params, key))


def _item(db, kind, row, analysis, point_names):
    src = SOURCES[kind]
    origin = {"email": lambda: dict(mittente=row["mittente"], oggetto=row["oggetto"]),
              "messaggio": lambda: dict(canale=row["canale"], id_volontario=row["id_volontario"]),
              "nota": lambda: dict(id_punto=row["id_punto"], nome_punto=point_names.get(row["id_punto"]),
                                   operatore=row["operatore"])}[kind]()
    validated = None
    if row["stato_validazione"] == "APPROVATA":
        validated = dict(intento=row["nlp_intent"])
        if src["json"] and row["nlp_extracted_json"]:
            validated.update(json.loads(row["nlp_extracted_json"]))
    return dict(
        tipo=kind, id=row[src["key"]], data=row[src["date"]], origine=origin, testo=row["testo_anonimizzato"],
        stato=row["stato_validazione"], data_validazione=row["data_validazione"], validato=validated,
        analisi=None if not analysis else dict(
            esito=analysis["esito"], errore=analysis["errore"], versione=analysis["versione"],
            analizzata_il=analysis["analizzata_il"], confidenza=analysis["confidenza"],
            proposta=json.loads(analysis["risultato_json"]) if analysis["risultato_json"] else None,
            dati_oscurati=json.loads(analysis["dati_oscurati_json"] or "{}")))


def _list(db, kinds, state, q):
    point_names = {r[0]: r[1] for r in db.execute("SELECT id_punto, nome FROM punti_ritiro")}
    analyses = {(r["tipo"], r["id_sorgente"]): r for r in db.execute("SELECT * FROM ai_analisi")}
    items = []
    for kind in kinds:
        src = SOURCES[kind]
        for row in db.execute(f"SELECT * FROM {src['table']}"):
            items.append(_item(db, kind, row, analyses.get((kind, row[src["key"]])), point_names))
    counts = {s: sum(i["stato"] == s for i in items) for s in STATES}
    if state:
        items = [i for i in items if i["stato"] == state]
    if q:
        needle = q.lower()
        items = [i for i in items if needle in (i["testo"] or "").lower()
                 or needle in json.dumps(i["origine"], ensure_ascii=False).lower()]
    # To review first, most urgent first, then newest.
    rank = {"ALTA": 0, "MEDIA": 1, "NORMALE": 2, "BASSA": 3}
    items.sort(key=lambda i: i["data"] or "", reverse=True)
    items.sort(key=lambda i: (i["stato"] != "DA_VALIDARE",
                              rank.get(((i["analisi"] or {}).get("proposta") or {}).get("urgenza"), 2)))
    return dict(elementi=items, conteggi=counts,
                punti=[dict(id_punto=k, nome=v) for k, v in sorted(point_names.items())])


class NewMessage(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    tipo: Kind
    testo: str = Field(min_length=3, max_length=4000)
    oggetto: str | None = Field(None, max_length=200)
    mittente: str | None = Field(None, max_length=200)
    canale: str | None = Field(None, max_length=40)
    id_volontario: int | None = None
    id_punto: int | None = None
    data: datetime | None = None


HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class Corrections(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intento: str | None = None
    categorie: list[str] | None = Field(None, max_length=7)
    kg_totale: float | None = Field(None, ge=0, le=100000)
    scadenza: str | None = None
    urgenza: Literal["BASSA", "NORMALE", "MEDIA", "ALTA"] | None = None
    punti: list[int] | None = Field(None, max_length=10)
    data_turno: str | None = None
    dalle: str | None = Field(None, pattern=HHMM)
    alle: str | None = Field(None, pattern=HHMM)
    ritardo_minuti: int | None = Field(None, ge=0, le=600)
    famiglie: int | None = Field(None, ge=0, le=1000)

    @field_validator("scadenza", "data_turno")
    @classmethod
    def iso_date(cls, value):
        if value is not None:
            datetime.strptime(value, "%Y-%m-%d")
        return value

    @field_validator("categorie")
    @classmethod
    def known_categories(cls, value):
        unknown = [c for c in value or [] if c not in extractor.CATEGORIES]
        if unknown:
            raise ValueError(f"categorie sconosciute: {unknown}")
        return list(dict.fromkeys(value)) if value is not None else value


class Review(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    decisione: Literal["APPROVATA", "RIFIUTATA"]
    correzioni: Corrections | None = None
    motivo: str | None = Field(None, max_length=300)


def routes(connect, current):
    router = APIRouter(prefix="/api/v1/comunicazioni", tags=["ai"])

    @router.get("")
    def list_communications(account=Depends(current), tipo: Kind | None = None,
                            stato: Literal["DA_VALIDARE", "APPROVATA", "RIFIUTATA"] | None = None,
                            q: str = Query("", max_length=80)):
        require_permission(account, "ai.read")
        with closing(connect()) as db:
            return _list(db, [tipo] if tipo else list(SOURCES), stato, q.strip())

    @router.get("/{tipo}/{key}")
    def detail(tipo: Kind, key: int, account=Depends(current)):
        require_permission(account, "ai.read")
        with closing(connect()) as db:
            return _detail(db, tipo, key)

    @router.post("", status_code=201)
    def submit(data: NewMessage, account=Depends(current)):
        require_permission(account, "ai.review")
        text, masked = anonymize(data.testo)
        subject, masked_subject = anonymize(data.oggetto) if data.oggetto else (None, {})
        for k, v in masked_subject.items():
            masked[k] = masked.get(k, 0) + v
        when = (data.data.replace(tzinfo=None) if data.data else turin_now()).isoformat(timespec="seconds")
        with closing(connect()) as db, db:
            src = SOURCES[data.tipo]
            key = db.execute(f"SELECT COALESCE(MAX({src['key']}),0)+1 FROM {src['table']}").fetchone()[0]
            if data.tipo == "email":
                key = store_email(db, data.mittente, subject, text, when, masked)
            elif data.tipo == "messaggio":
                if data.id_volontario is None or not db.execute(
                        "SELECT 1 FROM volontari WHERE id_volontario=?", (data.id_volontario,)).fetchone():
                    raise HTTPException(422, "Volontario sconosciuto.")
                key = store_volunteer_message(db, data.id_volontario, data.canale, text, when, masked)
            else:
                if data.id_punto is None or not db.execute(
                        "SELECT 1 FROM punti_ritiro WHERE id_punto=?", (data.id_punto,)).fetchone():
                    raise HTTPException(422, "Punto di ritiro sconosciuto.")
                db.execute("""INSERT INTO note_operatori(id_nota,id_punto,operatore,data_nota,testo_anonimizzato)
                              VALUES (?,?,?,?,?)""", (key, data.id_punto, f"ACC_{account['id']}", when[:10], text))
            if data.tipo == "nota":
                run_analysis(db, data.tipo, key, masked)
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                       (account["id"], f"ai.submit.{data.tipo}", key))
            return _detail(db, data.tipo, key)

    @router.post("/{tipo}/{key}/analizza")
    def reanalyse(tipo: Kind, key: int, account=Depends(current)):
        require_permission(account, "ai.review")
        with closing(connect()) as db, db:
            if _source(db, tipo, key)["stato_validazione"] != "DA_VALIDARE":
                raise HTTPException(409, "Comunicazione già revisionata.")
            run_analysis(db, tipo, key)
            return _detail(db, tipo, key)

    @router.post("/{tipo}/{key}/revisione")
    def review(tipo: Kind, key: int, data: Review, account=Depends(current)):
        require_permission(account, "ai.review")
        corrections = data.correzioni.model_dump(exclude_unset=True) if data.correzioni else {}
        if data.decisione == "RIFIUTATA":
            if not data.motivo or len(data.motivo) < 3:
                raise HTTPException(422, "Indicare il motivo del rifiuto.")
            if corrections:
                raise HTTPException(422, "Un rifiuto non porta correzioni.")
        extra = set(corrections) - FIELDS[tipo]
        if extra:
            raise HTTPException(422, f"Campi non previsti per {tipo}: {sorted(extra)}")
        if "intento" in corrections and corrections["intento"] not in extractor.INTENTS[tipo]:
            raise HTTPException(422, "Intento non previsto per questo tipo.")
        with closing(connect()) as db, db:
            row = _source(db, tipo, key)
            if row["stato_validazione"] != "DA_VALIDARE":
                raise HTTPException(409, "Comunicazione già revisionata.")
            analysis = db.execute("SELECT * FROM ai_analisi WHERE tipo=? AND id_sorgente=?", (tipo, key)).fetchone()
            if data.decisione == "APPROVATA" and (not analysis or analysis["esito"] != "OK"):
                raise HTTPException(409, "L'analisi non è disponibile: rilanciarla o rifiutare.")
            unknown = [p for p in corrections.get("punti") or []
                       if not db.execute("SELECT 1 FROM punti_ritiro WHERE id_punto=?", (p,)).fetchone()]
            if unknown:
                raise HTTPException(422, f"Punti sconosciuti: {unknown}")
            now = turin_now().isoformat()
            changed = {}
            if data.decisione == "APPROVATA":
                proposal = json.loads(analysis["risultato_json"])
                changed = {k: dict(da=proposal.get(k), a=v) for k, v in corrections.items() if proposal.get(k) != v}
                final = {**proposal, **corrections}
                if {"kg_totale", "categorie"} & set(changed):   # the AI's split no longer matches
                    final.pop("kg_per_categoria", None)
                _write_contract_columns(db, tipo, key, final)
            src = SOURCES[tipo]
            updated = db.execute(f"""UPDATE {src['table']} SET stato_validazione=?, data_validazione=?
                                     WHERE {src['key']}=? AND stato_validazione='DA_VALIDARE'""",
                                 (data.decisione, now, key)).rowcount
            if not updated:
                raise HTTPException(409, "Comunicazione già revisionata.")
            review_id = db.execute("""INSERT INTO ai_revisioni(tipo,id_sorgente,decisione,correzioni_json,motivo,revisore,
                                      revisionata_il) VALUES (?,?,?,?,?,?,?)""",
                                   (tipo, key, data.decisione, json.dumps(changed, ensure_ascii=False), data.motivo,
                                    account["id"], now)).lastrowid
            db.execute("INSERT INTO audit_logs(actor_id,action,target_id) VALUES(?,?,?)",
                       (account["id"], f"ai.review.{data.decisione.lower()}", review_id))
            return _detail(db, tipo, key)

    return router


def _detail(db, kind, key):
    row = _source(db, kind, key)
    analysis = db.execute("SELECT * FROM ai_analisi WHERE tipo=? AND id_sorgente=?", (kind, key)).fetchone()
    point_names = {r[0]: r[1] for r in db.execute("SELECT id_punto, nome FROM punti_ritiro")}
    item = _item(db, kind, row, analysis, point_names)
    item["revisioni"] = [dict(decisione=r["decisione"], correzioni=json.loads(r["correzioni_json"]), motivo=r["motivo"],
                              revisore=r["nome"] or f"#{r['revisore']}", revisionata_il=r["revisionata_il"])
                         for r in db.execute("""SELECT v.*, p.display_name AS nome FROM ai_revisioni v
                                                LEFT JOIN profiles p ON p.account_id=v.revisore
                                                WHERE v.tipo=? AND v.id_sorgente=? ORDER BY v.id_revisione""", (kind, key))]
    return item
