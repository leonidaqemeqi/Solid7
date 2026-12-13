"""Task 21: measure the anonymizer and the extractor on the synthetic corpus.

    backend/.venv/Scripts/python.exe data-ai-engine/valuta_estrazione.py

Reads corpus_ai/corpus.json, runs the same code the API uses (backend/app/ai), and writes
processed_data/report_estrazione.md. The 'sviluppo' set was used to write the rules; the 'test' set was
written at the same time but never used to adjust them, so its figures are the honest ones.
A field is correct when it equals the hand-written value exactly (lists compared as sets; both empty = correct).
"""
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend"))

from app.ai.anonymizer import anonymize          # noqa: E402
from app.ai.extractor import VERSION, analyse    # noqa: E402

FIELDS = {"email": ["intento", "categorie", "kg_totale", "scadenza", "urgenza", "punti"],
          "messaggio": ["intento", "data_turno", "dalle", "alle", "ritardo_minuti", "punti"],
          "nota": ["intento", "categorie", "kg_totale", "scadenza", "famiglie", "punti"]}
KIND_LABEL = {"email": "E-mail donatori", "messaggio": "Messaggi volontari", "nota": "Note operatori"}


def same(expected, got):
    if isinstance(expected, list):
        return sorted(expected) == sorted(got or [])
    if isinstance(expected, (int, float)) and isinstance(got, (int, float)):
        return abs(expected - got) < 0.05
    return expected == got


def evaluate(corpus):
    rows, errors = [], []
    for m in corpus["messaggi"]:
        masked, found = anonymize(m["testo"])
        leaked = [p for p in m["dati_personali"] if p in masked]
        lost = [k for k in m["da_conservare"] if k not in masked]
        result = analyse(m["tipo"], masked, m["data"], corpus["punti"], m.get("oggetto"))
        fields = {f: same(m["atteso"][f], result.get(f)) for f in FIELDS[m["tipo"]]}
        rows.append(dict(id=m["id"], set=m["set"], tipo=m["tipo"], fields=fields, leaked=leaked, lost=lost,
                         pii=len(m["dati_personali"]), keep=len(m["da_conservare"]), found=found,
                         confidence=result["confidenza"], checks=result["controlli"]))
        for f, ok in fields.items():
            if not ok:
                errors.append((m["set"], m["id"], f, m["atteso"][f], result.get(f), m["testo"]))
    return rows, errors


def pct(n, d):
    return f"{100 * n / d:.0f} % ({n}/{d})" if d else "–"


def report(rows, errors):
    out = [f"# Estrazione AI dai messaggi: risultati misurati (compito 21)", "",
           f"Motore: `{VERSION}` (regole, eseguito nel backend: `backend/app/ai/`). Corpus: "
           f"`corpus_ai/corpus.json`, {len(rows)} messaggi sintetici ({sum(r['set'] == 'sviluppo' for r in rows)} "
           f"di sviluppo, {sum(r['set'] == 'test' for r in rows)} di test). Rigenerare con "
           "`backend/.venv/Scripts/python.exe data-ai-engine/valuta_estrazione.py`.", "",
           "## Anonimizzazione", "",
           "| Set | Dati personali oscurati | Luoghi e prodotti conservati |", "|---|---|---|"]
    for s in ("sviluppo", "test"):
        part = [r for r in rows if r["set"] == s]
        pii = sum(r["pii"] for r in part)
        out.append(f"| {s} | {pct(pii - sum(len(r['leaked']) for r in part), pii)} | "
                   f"{pct(sum(r['keep'] for r in part) - sum(len(r['lost']) for r in part), sum(r['keep'] for r in part))} |")
    leaks = [(r["id"], p) for r in rows for p in r["leaked"]]
    out += ["", "Dati personali rimasti in chiaro: " + (", ".join(f"{i} ({p})" for i, p in leaks) if leaks else "nessuno.")]

    out += ["", "## Estrazione: campi corretti", "",
            "| Tipo | Campo | Sviluppo | Test |", "|---|---|---|---|"]
    for kind, fields in FIELDS.items():
        for f in fields:
            cells = []
            for s in ("sviluppo", "test"):
                part = [r for r in rows if r["set"] == s and r["tipo"] == kind]
                cells.append(pct(sum(r["fields"][f] for r in part), len(part)))
            out.append(f"| {KIND_LABEL[kind]} | {f} | {cells[0]} | {cells[1]} |")
    out += ["", "| Set | Messaggi con tutti i campi corretti | Campi corretti |", "|---|---|---|"]
    for s in ("sviluppo", "test"):
        part = [r for r in rows if r["set"] == s]
        n_fields = sum(len(r["fields"]) for r in part)
        out.append(f"| {s} | {pct(sum(all(r['fields'].values()) for r in part), len(part))} | "
                   f"{pct(sum(sum(r['fields'].values()) for r in part), n_fields)} |")

    by_ok = defaultdict(list)
    for r in rows:
        by_ok[all(r["fields"].values())].append(r["confidence"])
    if by_ok[True] and by_ok[False]:
        out += ["", f"Confidenza media: {sum(by_ok[True]) / len(by_ok[True]):.2f} sui messaggi interamente corretti, "
                    f"{sum(by_ok[False]) / len(by_ok[False]):.2f} su quelli con almeno un errore."]

    out += ["", "## Errori e casi ambigui", "", "| Set | Messaggio | Campo | Atteso | Proposto |", "|---|---|---|---|---|"]
    for s, mid, f, exp, got, _ in errors:
        out.append(f"| {s} | {mid} | {f} | {json.dumps(exp, ensure_ascii=False)} | {json.dumps(got, ensure_ascii=False)} |")
    if not errors:
        out.append("| – | – | – | – | – |")
    out += ["", "## Regole di revisione", "",
            "- Ogni proposta resta `DA_VALIDARE`: il coordinatore la approva (anche correggendo i campi) o la rifiuta "
            "con un motivo. Nessun dato estratto modifica scorte, offerte o turni da solo.",
            "- Una proposta in errore (analisi fallita) non si può approvare: si rilancia l'analisi o si rifiuta.",
            "- I controlli segnalati (`KG_MANCANTI`, `CATEGORIA_MANCANTE`, `KG_NON_RIPARTITI`, `DATA_MANCANTE`, "
            "`SCADENZA_APPROSSIMATA`, `INTENTO_AMBIGUO`, `INTENTO_NON_RICONOSCIUTO`, `PIU_PUNTI`) indicano cosa "
            "verificare per primo; abbassano la confidenza.",
            "- Il testo originale non viene salvato: si conserva solo il testo anonimizzato e il dominio del mittente.", ""]
    return "\n".join(out)


def main():
    corpus = json.loads((HERE / "corpus_ai" / "corpus.json").read_text(encoding="utf-8"))
    rows, errors = evaluate(corpus)
    text = report(rows, errors)
    (HERE / "processed_data" / "report_estrazione.md").write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
