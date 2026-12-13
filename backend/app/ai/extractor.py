"""Reads an anonymised Italian message and proposes structured fields (task 21).

Rule-based and run inside the backend: no text leaves the server, the same message always gives the same
result, and every value can be traced back to the words that produced it. Nothing here changes data:
the result is a proposal that a coordinator approves, corrects or rejects (human in the loop).

Three kinds of message, each with its own intents (the volunteer ones are the CHECK of messaggi_volontari):
- email     (donor e-mails):   OFFERTA_DONAZIONE, RICHIESTA_INFORMAZIONI, ANNULLAMENTO, ALTRO
- messaggio (volunteers):      DISPONIBILITA_TURNO, DISDETTA_TURNO, SEGNALAZIONE_RITARDO, ALTRO
- nota      (operator notes):  FABBISOGNO, ECCEDENZA, ALTRO

Fields: categories (the 7 stock categories), kg (sum and detail), expiry date, urgency (e-mails), pickup
points mentioned, shift date and times, delay in minutes (volunteers), families (notes). Relative dates
("domani", "venerdì", "tra 48 ore") are resolved against the date the message was received.
Every result carries a confidence (0-1) and the checks a reviewer should look at.
"""
import calendar
import re
import unicodedata
from datetime import date, timedelta

VERSION = "regole-it-1.0"
KINDS = ("email", "messaggio", "nota")
INTENTS = {
    "email": ("OFFERTA_DONAZIONE", "RICHIESTA_INFORMAZIONI", "ANNULLAMENTO", "ALTRO"),
    "messaggio": ("DISPONIBILITA_TURNO", "DISDETTA_TURNO", "SEGNALAZIONE_RITARDO", "ALTRO"),
    "nota": ("FABBISOGNO", "ECCEDENZA", "ALTRO"),
}
CATEGORIES = ("Frutta e Verdura", "Latticini e Formaggi", "Pasta e Cereali", "Prodotti da Forno",
              "Scatolame e Legumi", "Prodotti Infanzia", "Beni Prima Necessità (Igiene)")
URGENCIES = ("BASSA", "NORMALE", "MEDIA", "ALTA")
ACTIONS = {
    "OFFERTA_DONAZIONE": "REGISTRARE_OFFERTA", "RICHIESTA_INFORMAZIONI": "RISPONDERE",
    "ANNULLAMENTO": "AGGIORNARE_OFFERTA", "DISPONIBILITA_TURNO": "ASSEGNARE_TURNO",
    "DISDETTA_TURNO": "TROVARE_SOSTITUTO", "SEGNALAZIONE_RITARDO": "AVVISARE_PUNTO",
    "FABBISOGNO": "SEGNALARE_FABBISOGNO", "ECCEDENZA": "TRASFERIRE_ECCEDENZA", "ALTRO": "NESSUNA",
}

# Words are matched on whole words of the lower-cased text, without accents. Multi-word entries win over
# the single words they contain ("latte in polvere" is a baby product, not a dairy one).
_LEXICON = {
    "Prodotti Infanzia": ["latte in polvere", "latte per infanzia", "latte artificiale", "omogeneizzat*", "pannolin*",
                          "neonat*", "infanzia", "biberon", "pappe", "prima infanzia"],
    "Frutta e Verdura": ["frutta", "verdur*", "ortaggi", "ortofrutta", "insalat*", "pomodor*", "zucchin*", "carot*",
                         "patat*", "cipoll*", "melanzan*", "peperon*", "spinaci", "finocchi", "cavol*", "zucc*",
                         "mel[ae]", "pere", "arance", "arancia", "banan*", "fragol*", "uva", "kiwi", "mandarin*",
                         "agrumi", "limon*", "pesche", "albicocch*", "prugn*", "lattuga"],
    "Latticini e Formaggi": ["latticini", "yogurt", "mozzarell*", "formagg*", "latte", "burro", "ricotta",
                             "stracchino", "parmigiano", "panna", "mascarpone"],
    "Pasta e Cereali": ["pasta", "riso", "cereali", "farina", "semola", "couscous", "orzo", "farro", "fiocchi d'avena"],
    "Prodotti da Forno": ["pane", "panin*", "focacc*", "pizz[ae]", "brioche", "cornett*", "biscott*", "grissini",
                          "torte", "torta", "dolci", "panettone", "fette biscottate", "crackers", "pasticceria"],
    "Scatolame e Legumi": ["legumi", "ceci", "fagioli", "lenticchie", "piselli", "scatolame", "scatolett*", "tonno",
                           "pelati", "passata", "conserve", "in latta"],
    "Beni Prima Necessità (Igiene)": ["igiene", "igienic*", "sapon*", "shampoo", "dentifric*", "assorbenti",
                                      "detersiv*", "bagnoschiuma", "salviette", "carta igienica", "spazzolin*"],
}
_DAYS = ["lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato", "domenica"]
_MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre",
           "novembre", "dicembre"]
_MONTH_SHORT = {m[:3]: i + 1 for i, m in enumerate(_MONTHS)}
_NUMBERS = {"un": 1, "uno": 1, "una": 1, "due": 2, "tre": 3, "quattro": 4, "cinque": 5, "sei": 6, "sette": 7,
            "otto": 8, "nove": 9, "dieci": 10, "dodici": 12, "quindici": 15, "venti": 20, "trenta": 30}
_NUM = r"(\d+|" + "|".join(_NUMBERS) + r")"

_CUES = {
    "email": {
        "ANNULLAMENTO": [r"non e piu disponibile", r"non sono piu disponibili", r"annull\w*", r"non possiamo piu"],
        "OFFERTA_DONAZIONE": [r"abbiamo", r"avremo", r"mettiamo a disposizione", r"disponiamo", r"avanzat\w*",
                              r"invendut\w*", r"eccedenz\w*", r"da smaltire", r"vorremmo donare", r"possiamo donare",
                              r"doniamo", r"offriamo", r"disponibili per il ritiro"],
        "RICHIESTA_INFORMAZIONI": [r"vorrei sapere", r"vorremmo sapere", r"come funziona", r"come posso", r"informazioni",
                                   r"accettate", r"e possibile", r"potete dirmi"],
    },
    "messaggio": {
        "DISDETTA_TURNO": [r"disdire", r"disdico", r"annull\w*", r"non riesco a venire", r"non posso venire",
                           r"non ci saro", r"rinunciare", r"cancellare il turno", r"devo saltare"],
        "SEGNALAZIONE_RITARDO": [r"ritardo", r"in ritardo", r"piu tardi", r"arrivo tardi", r"arrivero tardi"],
        "DISPONIBILITA_TURNO": [r"disponibil\w*", r"sono liber[oa]", r"ci sono", r"confermo", r"posso aiutare",
                                r"posso dare una mano", r"posso venire", r"mi offro", r"serve una mano"],
    },
    "nota": {
        "FABBISOGNO": [r"mancan\w*", r"manca", r"carenz\w*", r"sotto (?:la )?soglia", r"esaurit\w*", r"finit[oaie]",
                       r"servono", r"servirebbero", r"richiesta crescente", r"lista d'attesa", r"hanno bisogno",
                       r"scarseggia\w*", r"non bastano"],
        "ECCEDENZA": [r"troppa", r"troppo", r"troppi", r"eccedenz\w*", r"in eccesso", r"buttare", r"li perdiamo",
                      r"rischiamo", r"scadono", r"avanzat\w*", r"da smaltire", r"surplus", r"al macero"],
    },
}
_EXPIRY_CUES = r"scad\w*|entro|consumar\w*|consumat\w*|smaltire|li perdiamo|buttare|al macero|prima di"
_HIGH_URGENCY = r"urgent\w*|al macero|cassonetto|buttare|li perdiamo"
_TODAY_PICKUP = r"\b(oggi|stasera|stamattina|in giornata)\b"


def _plain(text):
    """Lower case, accents removed, typographic apostrophes straightened: positions stay the same."""
    text = text.replace("’", "'").lower()
    return "".join(unicodedata.normalize("NFD", ch)[0] for ch in text)


def _pattern(entry):
    return r"\b" + entry.replace("*", r"\w*") + r"\b"


def _number(token):
    return int(token) if token.isdigit() else _NUMBERS[token]


# ---------------------------------------------------------------- dates
def _add_months(day, months):
    month = day.month - 1 + months
    year, month = day.year + month // 12, month % 12 + 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def _dates(plain, ref):
    """[(start, end, date, precision)] for every date expression, in text order."""
    found = []

    def add(m, value, precision="giorno"):
        if value and not any(s <= m.start() < e for s, e, *_ in found):
            found.append((m.start(), m.end(), value, precision))

    for m in re.finditer(rf"\btra {_NUM} (ore|giorni|settimane|mesi)\b", plain):
        n, unit = _number(m.group(1)), m.group(2)
        add(m, {"ore": ref + timedelta(days=-(-n // 24)), "giorni": ref + timedelta(days=n),
                "settimane": ref + timedelta(weeks=n), "mesi": _add_months(ref, n)}[unit])
    for m in re.finditer(r"\b(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?\b", plain):
        try:
            year = int(m.group(3)) if m.group(3) else ref.year
            value = date(year + (2000 if year < 100 else 0), int(m.group(2)), int(m.group(1)))
            add(m, value if m.group(3) or value >= ref - timedelta(days=7) else date(value.year + 1, value.month, value.day))
        except ValueError:
            pass
    months = "|".join(_MONTHS + list(_MONTH_SHORT))
    for m in re.finditer(rf"\b(\d{{1,2}}) ({months})\.?(?: (\d{{4}}))?\b", plain):
        month = _MONTH_SHORT[m.group(2)[:3]]
        try:
            value = date(int(m.group(3) or ref.year), month, int(m.group(1)))
        except ValueError:
            continue
        add(m, value if m.group(3) or value >= ref - timedelta(days=7) else date(value.year + 1, month, value.day))
    for m in re.finditer(rf"\b({'|'.join(_MONTHS)}) (\d{{4}})\b", plain):
        year, month = int(m.group(2)), _MONTHS.index(m.group(1)) + 1
        add(m, date(year, month, calendar.monthrange(year, month)[1]), "mese")
    for m in re.finditer(rf"\b({'|'.join(_DAYS)})(?: prossim[oa])?(?: (\d{{1,2}}))?\b", plain):
        if m.group(2):
            day = int(m.group(2))
            value = date(ref.year, ref.month, day) if day >= ref.day else _add_months(date(ref.year, ref.month, 1), 1).replace(day=day)
        else:
            ahead = (_DAYS.index(m.group(1)) - ref.weekday()) % 7 or 7
            value = ref + timedelta(days=ahead)
        add(m, value)
    for m in re.finditer(r"\b(dopodomani|domattina|domani|oggi|stasera|stamattina|stanotte|ieri)\b", plain):
        add(m, ref + timedelta(days={"dopodomani": 2, "domattina": 1, "domani": 1, "ieri": -1}.get(m.group(1), 0)))
    return sorted(found, key=lambda f: f[0])


def _years(plain):
    return [(m.start(), m.end(), date(int(m.group(1)), 12, 31), "anno")
            for m in re.finditer(r"\(?\b(20[2-4]\d)\b\)?", plain)]


def _expiry(plain, ref):
    """First date written shortly after an expiry cue, in the same sentence."""
    dates = _dates(plain, ref)
    years = [y for y in _years(plain) if not any(s <= y[0] < e for s, e, *_ in dates)]
    for cue in re.finditer(rf"\b({_EXPIRY_CUES})\b", plain):
        end = re.search(r"[.!?;](\s|$)", plain[cue.end():])
        stop = cue.end() + min(60, end.start() if end else 60)
        for start, _end, value, precision in sorted(dates + years, key=lambda f: f[0]):
            if cue.start() <= start < stop:
                return value, precision, plain[cue.start():_end]
    return None, None, None


# ---------------------------------------------------------------- quantities, categories, places
def _categories(plain):
    """[(start, category)]: longest entries first, and words after "senza" (a diet, not a product) skipped."""
    taken, hits = [], []
    entries = sorted(((e, c) for c, words in _LEXICON.items() for e in words), key=lambda x: -len(x[0]))
    for entry, category in entries:
        for m in re.finditer(_pattern(entry), plain):
            if any(s < m.end() and m.start() < e for s, e in taken) or re.search(r"\bsenza\s+$", plain[max(0, m.start() - 6):m.start()]):
                continue
            taken.append((m.start(), m.end()))
            hits.append((m.start(), category))
    return sorted(hits)


def _quantities(plain, hits):
    """[(kg, category or None)]: each kg is given to the nearest category after it in the same clause,
    else the nearest one before it ("40 scatole di ceci (circa 20 kg)")."""
    out = []
    marks = [(m.start(), m.end(), float(m.group(1).replace(",", ".")))
             for m in re.finditer(r"(\d+(?:[.,]\d+)?)\s*(?:kg|chili|chilogrammi|kili)\b", plain)]
    for i, (start, end, kg) in enumerate(marks):
        nxt = marks[i + 1][0] if i + 1 < len(marks) else len(plain)
        after = [c for s, c in hits if end <= s < nxt and not re.search(r"[.;!?]", plain[end:s])]
        prev = marks[i - 1][1] if i else 0
        before = [c for s, c in hits if prev <= s < start and not re.search(r"[.;!?](\s|$)", plain[s:start])]
        out.append((kg, after[0] if after else (before[-1] if before else None)))
    return out


def _point_aliases(points):
    aliases = []
    generic = r"^(centro solidale|emporio|punto amico|rete|hub|polo|pole de|pôle de)\s+"
    for pid, name, district in points:
        names = {re.sub(generic, "", _plain(name)).strip()}
        for part in (district or "").split("/"):
            part = _plain(part).strip()
            if part and part != "centro":
                names |= {part, re.sub(r"\s+(sud|nord|est|ovest)$", "", part)}
        names |= {n.split(" di ")[0] for n in names if " di " in n}   # "barriera di milano" -> "barriera"
        aliases += [(n, pid) for n in names if len(n) > 3]
    return sorted(aliases, key=lambda a: -len(a[0]))


def _points(plain, points):
    found, taken = [], []
    for alias, pid in _point_aliases(points):
        for m in re.finditer(rf"\b{re.escape(alias)}\b", plain):
            if not any(s < m.end() and m.start() < e for s, e in taken):
                taken.append((m.start(), m.end()))
                found.append((m.start(), pid))
    seen = []
    for _, pid in sorted(found):
        if pid not in seen:
            seen.append(pid)
    return seen


def _time(h, m=None):
    return f"{int(h):02d}:{int(m or 0):02d}"


def _times(plain):
    """(from, to) of the first time range: "dalle 8:30 alle 12:30", "dalle 9", "alle 10", "delle 14", "entro le 18"."""
    hh = r"(\d{1,2})(?:[:.](\d{2}))?"
    m = re.search(rf"\bdalle (?:ore )?{hh}(?: alle (?:ore )?{hh})?\b", plain)
    if m:
        return _time(m.group(1), m.group(2)), _time(m.group(3), m.group(4)) if m.group(3) else None
    m = re.search(rf"\b(?:alle|delle|verso le|per le) (?:ore )?{hh}\b(?! ?kg)", plain)
    if m and int(m.group(1)) < 24:
        return _time(m.group(1), m.group(2)), None
    m = re.search(rf"\bentro le (?:ore )?{hh}\b", plain)       # a deadline: "entro le 16:30"
    return (None, _time(m.group(1), m.group(2))) if m and int(m.group(1)) < 24 else (None, None)


def _delay(plain):
    m = re.search(rf"\b{_NUM} minuti\b", plain)
    if m:
        return _number(m.group(1))
    if re.search(r"\bmezz'?ora\b", plain):
        return 30
    if re.search(r"\bun'?ora\b", plain):
        return 60
    return None


def _families(plain):
    m = re.search(rf"\b{_NUM} (?:nuov[ie] |altr[ie] )?(?:famiglie|nuclei)\b", plain)
    return _number(m.group(1)) if m else None


# ---------------------------------------------------------------- intent
def _intent(kind, plain):
    """(intent, cue phrases found, competing intents also cued)."""
    scores = {}
    for intent, cues in _CUES[kind].items():
        hits = [m.group() for c in cues for m in re.finditer(rf"\b{c}\b", plain)]
        if hits:
            scores[intent] = hits
    for intent in _CUES[kind]:           # dictionary order is the priority order
        if intent in scores:
            return intent, list(dict.fromkeys(scores[intent])), [i for i in scores if i != intent]
    return "ALTRO", [], []


# ---------------------------------------------------------------- main entry
def analyse(kind, text, received, points=(), subject=None):
    """Proposal for one anonymised message. `received` is a date or an ISO date/datetime string."""
    if kind not in KINDS:
        raise ValueError(f"tipo sconosciuto: {kind}")
    if not text or not text.strip():
        raise ValueError("testo vuoto")
    ref = received if isinstance(received, date) else date.fromisoformat(str(received)[:10])
    plain = _plain(f"{subject}. {text}" if subject else text)
    intent, cues, others = _intent(kind, plain)
    hits = _categories(plain)
    categories = list(dict.fromkeys(c for _, c in hits))
    quantities = _quantities(plain, hits)
    per_category = {}
    for kg, category in quantities:
        per_category[category or "?"] = per_category.get(category or "?", 0) + kg
    total = round(sum(kg for kg, _ in quantities), 1) if quantities else None
    result = dict(intento=intento_ok(kind, intent), segnali=cues, punti=_points(plain, points))
    checks = []

    if kind in ("email", "nota"):
        result.update(categorie=categories, kg_totale=total,
                      kg_per_categoria={k: round(v, 1) for k, v in per_category.items()})
        expiry = (None, None, None)
        if kind == "email" or intent == "ECCEDENZA":
            expiry = _expiry(plain, ref)
        result.update(scadenza=expiry[0].isoformat() if expiry[0] else None, scadenza_precisione=expiry[1],
                      scadenza_testo=expiry[2])
        if intent in ("OFFERTA_DONAZIONE", "ECCEDENZA"):
            if total is None:
                checks.append("KG_MANCANTI")
            if not categories:
                checks.append("CATEGORIA_MANCANTE")
            if "?" in per_category or (len(categories) > 1 and len(quantities) < len(categories)):
                checks.append("KG_NON_RIPARTITI")
        if expiry[1] in ("mese", "anno"):
            checks.append("SCADENZA_APPROSSIMATA")
    if kind == "email":
        days = (expiry[0] - ref).days if expiry[0] else None
        reasons = []
        if re.search(rf"\b({_HIGH_URGENCY})\b", plain):
            reasons.append("parole_di_urgenza")
        if days is not None and days <= 2:
            reasons.append("scadenza_entro_2_giorni")
        if intent == "OFFERTA_DONAZIONE" and re.search(_TODAY_PICKUP, plain):
            reasons.append("ritiro_in_giornata")
        if reasons:
            urgency = "ALTA"
        elif days is not None and days <= 7:
            urgency, reasons = "MEDIA", ["scadenza_entro_7_giorni"]
        elif days is not None and days >= 60:
            urgency, reasons = "BASSA", ["scadenza_lunga"]
        else:
            urgency = "NORMALE"
        start, end = _times(plain)
        result.update(urgenza=urgency, motivi_urgenza=reasons, ritiro=dict(dalle=start, alle=end) if start or end else None)
    if kind == "messaggio":
        dates = _dates(plain, ref)
        shift = dates[0][2] if dates else (ref if intent == "SEGNALAZIONE_RITARDO" else None)
        start, end = _times(plain)
        result.update(data_turno=shift.isoformat() if shift else None, dalle=start, alle=end,
                      ritardo_minuti=_delay(plain) if intent == "SEGNALAZIONE_RITARDO" else None)
        if intent in ("DISPONIBILITA_TURNO", "DISDETTA_TURNO") and not shift:
            checks.append("DATA_MANCANTE")
    if kind == "nota":
        result["famiglie"] = _families(plain)

    if intent == "ALTRO":
        checks.append("INTENTO_NON_RICONOSCIUTO")
    elif others:
        checks.append("INTENTO_AMBIGUO")
    if len(result["punti"]) > 1:
        checks.append("PIU_PUNTI")
    if "[" in text and "OSCURAT" in text:
        checks.append("DATI_PERSONALI_OSCURATI")

    confidence = 0.5 if intent == "ALTRO" else (0.9 if len(cues) > 1 else 0.75)
    confidence -= 0.2 * len(others)
    confidence -= 0.15 * sum(c in ("KG_MANCANTI", "CATEGORIA_MANCANTE", "DATA_MANCANTE") for c in checks)
    confidence -= 0.1 * sum(c in ("KG_NON_RIPARTITI", "PIU_PUNTI") for c in checks)
    result.update(confidenza=round(min(0.95, max(0.2, confidence)), 2), controlli=checks,
                  azione_proposta=ACTIONS[intent], versione=VERSION)
    return result


def intento_ok(kind, intent):
    assert intent in INTENTS[kind], (kind, intent)
    return intent
