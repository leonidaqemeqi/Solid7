"""Masks personal data in a free text before it is stored or analysed (task 20).

Runs on the server, on the raw text, and only the masked text is kept. Placeholders are the ones the data
team already uses in the cleaned files: [NOME_OSCURATO], [TEL_OSCURATO], [CF_OSCURATO], [EMAIL_OSCURATA],
plus [INDIRIZZO_OSCURATO] and [IBAN_OSCURATO].

Rules, in order (each one sees the text already masked by the previous ones):
1. e-mail addresses;            2. IBAN;            3. Italian tax codes (codice fiscale);
4. phone numbers: 9 to 12 digits, optional +39, spaces, dots or dashes between groups;
5. street addresses with a house number ("via Cigna 12"): a street without a number is a shop or a
   place, not a home, and stays;
6. person names: one to three capitalised words after a cue that introduces a person ("sig.", "signora",
   "famiglia", "mi chiamo", "sono", "chiamate"...) or after a closing formula at the very end of the text
   ("grazie, Marco", "Cordiali saluti, Paolo Bianchi").
Known places and pickup-point names are never taken for a person's name.
"""
import re

EMAIL = "[EMAIL_OSCURATA]"
PHONE = "[TEL_OSCURATO]"
TAX_CODE = "[CF_OSCURATO]"
NAME = "[NOME_OSCURATO]"
ADDRESS = "[INDIRIZZO_OSCURATO]"
IBAN = "[IBAN_OSCURATO]"

_WORD = r"[A-ZÀ-Ý][a-zà-ÿ']+"
_NAME = rf"{_WORD}(?:\s+{_WORD}){{0,2}}"
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_IBAN = re.compile(r"\bIT\s?\d{2}\s?[A-Z](?:\s?[0-9A-Z]){22}\b", re.I)
_TAX = re.compile(r"\b[A-Z]{6}\d{2}[A-EHLMPR-T]\d{2}[A-Z]\d{3}[A-Z]\b", re.I)
_PHONE = re.compile(r"(?<![\w/])(?:\+39[\s.-]?)?\d[\d\s.-]{7,14}\d(?![\w/])")
# Only the cue words are case-insensitive: a name must start with a capital letter.
_ADDRESS = re.compile(rf"\b(?i:via|corso|piazza|viale|largo|strada)\s+(?:{_WORD}\s+){{0,3}}?{_WORD}\s+\d+[a-z]?\b")
_TITLE = re.compile(rf"\b((?i:sig\.ra|sig\.na|sig\.|sigg\.|signora|signorina|signor|signore|dott\.ssa|dott\.|dottor|dottoressa"
                    rf"|prof\.ssa|prof\.|famiglia|mi chiamo|sono|chiamate|chiamare|contattate|contattare|chiedete di|chiedere di"
                    rf"|rivolgersi a|firmato))\s+({_NAME})")
_CLOSING = re.compile(rf"\b((?i:grazie|saluti|cordialmente|a presto|un saluto|buona giornata|buona serata))[,.!]?\s+({_NAME})"
                      rf"(?=[\s.,!()]*(?:\[[A-Z_]+\][\s.,!()]*)*$)")

# Capitalised words that follow "sono" or a title but are not people.
_NOT_NAMES = {"porta", "palazzo", "barriera", "milano", "mirafiori", "san", "salvario", "borgo", "aurora",
              "centro", "torino", "caat", "buby", "solidale", "emporio", "hub", "rete", "punto", "amico", "disponibile",
              "disponibili", "contento", "contenta", "felice", "spiacente", "qui", "io", "noi"}


def _phone(match):
    digits = re.sub(r"\D", "", match.group())
    return PHONE if 9 <= len(digits.removeprefix("39") if match.group().startswith("+") else digits) <= 12 else match.group()


def _person(match, cue_group, name_group, cue_lower=False):
    words = match.group(name_group).split()
    # Stop at the first word that is a place: "sono Porta Palazzo" keeps everything.
    kept = []
    for w in words:
        if w.lower().strip("'") in _NOT_NAMES:
            break
        kept.append(w)
    if not kept:
        return match.group()
    rest = match.group(name_group)[len(" ".join(kept)):]
    return f"{match.group(cue_group)}{match.group()[len(match.group(cue_group)):match.start(name_group) - match.start()]}{NAME}{rest}"


def anonymize(text):
    """(masked text, {placeholder kind: count})."""
    if not text:
        return text, {}
    found = {}

    def sub(pattern, replacement, value, kind):
        def repl(m):
            out = replacement(m) if callable(replacement) else replacement
            if out != m.group():
                found[kind] = found.get(kind, 0) + 1
            return out
        return pattern.sub(repl, value)

    text = sub(_EMAIL, EMAIL, text, "email")
    text = sub(_IBAN, IBAN, text, "iban")
    text = sub(_TAX, TAX_CODE, text, "codice_fiscale")
    text = sub(_PHONE, _phone, text, "telefono")
    text = sub(_ADDRESS, ADDRESS, text, "indirizzo")
    text = sub(_TITLE, lambda m: _person(m, 1, 2), text, "nome")
    text = sub(_CLOSING, lambda m: _person(m, 1, 2), text, "nome")
    return text, found


def sender_reference(address):
    """Keep only the organisation part of a sender's e-mail address ("esselunga-sim.it")."""
    if not address:
        return None
    return address.rsplit("@", 1)[-1].strip().lower() if "@" in address else anonymize(address)[0]
