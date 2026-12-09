"""Checklist task 08: check the structured input files before any import.

For each CSV: required columns, numbers and units (kg ≥ 0, whole meals and household sizes), ISO dates,
the 7 official categories, and foreign keys towards the pickup points of the stock file.
Nothing is imported: the script only reports. Exit code 1 when a file has errors.

    python validate_inputs.py                 # checks processed_data/
    python validate_inputs.py path/to/folder  # checks another folder with the same file names
"""
from datetime import date
from pathlib import Path
import csv
import sys

CATEGORIES = {
    "Prodotti da Forno", "Latticini e Formaggi", "Frutta e Verdura", "Scatolame e Legumi",
    "Pasta e Cereali", "Beni Prima Necessità (Igiene)", "Prodotti Infanzia",
}
# file → (required columns, kg columns, whole-number columns, date columns, category column)
FILES = {
    "giacenze_clean.csv": (
        ["id_giacenza", "id_punto_ritiro", "nome_punto_ritiro", "categoria_bene", "quantita_disponibile_kg",
         "soglia_minima_kg", "kg_in_scadenza_48h", "stato_scorte"],
        ["quantita_disponibile_kg", "soglia_minima_kg", "kg_in_scadenza_48h"], [], [], "categoria_bene"),
    "donazioni_clean.csv": (
        ["id_donazione", "id_donatore", "id_punto_ritiro", "categoria_bene", "deperibilita", "quantita_kg",
         "data_ricezione", "data_scadenza", "stato"],
        ["quantita_kg"], [], ["data_ricezione", "data_scadenza"], "categoria_bene"),
    "distribuzioni_clean.csv": (
        ["id_distribuzione", "id_beneficiario_anonimo", "componenti_nucleo_familiare", "id_punto_ritiro",
         "categoria_ritirata", "kg_distribuiti", "pasti_equivalenti", "data_distribuzione"],
        ["kg_distribuiti"], ["pasti_equivalenti", "componenti_nucleo_familiare"], ["data_distribuzione"], "categoria_ritirata"),
    "turni_clean.csv": (
        ["id_turno", "id_punto_ritiro", "data_turno", "fascia_oraria", "mansione", "stato_copertura"],
        [], [], ["data_turno"], None),
}
POINTS_FROM = "giacenze_clean.csv"


def read(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        return reader.fieldnames or [], list(reader)


def check_file(name, columns, rows, points):
    required, kg, whole, dates, category = FILES[name]
    errors = [f"{name}: colonne mancanti {missing}" for missing in [sorted(set(required) - set(columns))] if missing]
    if errors:
        return errors
    ids = set()
    for line, row in enumerate(rows, start=2):  # line 1 is the header
        where = f"{name}:{line}"
        key = row[required[0]]
        if not key:
            errors.append(f"{where}: {required[0]} vuoto")
        elif key in ids:
            errors.append(f"{where}: {required[0]} duplicato ({key})")
        ids.add(key)
        for col in required:
            if row.get(col, "").strip() == "":
                errors.append(f"{where}: {col} obbligatorio")
        for col in kg:
            try:
                if float(row[col]) < 0:
                    errors.append(f"{where}: {col} negativo ({row[col]} kg)")
            except ValueError:
                errors.append(f"{where}: {col} non numerico ({row[col]!r}), atteso un valore in kg")
        for col in whole:
            if not row[col].isdigit() or int(row[col]) <= 0:
                errors.append(f"{where}: {col} deve essere un intero positivo ({row[col]!r})")
        for col in dates:
            try:
                date.fromisoformat(row[col])
            except ValueError:
                errors.append(f"{where}: {col} non è una data AAAA-MM-GG ({row[col]!r})")
        if category and row[category] not in CATEGORIES:
            errors.append(f"{where}: categoria sconosciuta ({row[category]!r})")
        if points is not None and name != POINTS_FROM and row["id_punto_ritiro"] not in points:
            errors.append(f"{where}: id_punto_ritiro {row['id_punto_ritiro']!r} assente da {POINTS_FROM}")
        if name == "donazioni_clean.csv" and not errors[-1:] and row["data_scadenza"] < row["data_ricezione"]:
            errors.append(f"{where}: data_scadenza precedente a data_ricezione")
    return errors


def validate(folder):
    folder = Path(folder)
    report, points = {}, None
    for name in [POINTS_FROM, *[n for n in FILES if n != POINTS_FROM]]:
        path = folder / name
        if not path.exists():
            report[name] = (0, [f"{name}: file mancante"])
            continue
        columns, rows = read(path)
        if name == POINTS_FROM:
            points = {r.get("id_punto_ritiro") for r in rows}
        report[name] = (len(rows), check_file(name, columns, rows, points))
    return report


def main(argv):
    folder = argv[1] if len(argv) > 1 else Path(__file__).parent / "processed_data"
    report = validate(folder)
    failed = False
    for name, (count, errors) in report.items():
        print(f"{'OK ' if not errors else 'ERR'} {name}: {count} righe, {len(errors)} errori")
        for e in errors[:20]:
            print("    " + e)
        failed |= bool(errors)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
