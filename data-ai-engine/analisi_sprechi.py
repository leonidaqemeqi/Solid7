"""Analisi degli sprechi sui dati puliti e backtest della previsione del fabbisogno.

Solo libreria standard. Legge processed_data/*.csv e scrive processed_data/report_sprechi.md.
    python analisi_sprechi.py
Definizioni e metodo: anti_spreco.md (le stesse formule di backend/app/logistics/forecast.py).
"""
import csv
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from statistics import mean, median

DATA = Path(__file__).resolve().parent / "processed_data"
WINDOW, HORIZON = 28, 7
WEEKDAY_WEIGHT = 0.5  # peso del fattore giorno della settimana nel modello alternativo
WEEKDAYS = ["lun", "mar", "mer", "gio", "ven", "sab", "dom"]


def rows(name):
    with open(DATA / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def d(text):
    return date.fromisoformat(text[:10])


def fmt(v, digits=1):
    return f"{v:,.{digits}f}".replace(",", " ").replace(".", ",")


def table(head, body):
    lines = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    lines += ["| " + " | ".join(str(c) for c in r) + " |" for r in body]
    return "\n".join(lines)


# --- modelli di previsione ------------------------------------------------------------------------------------------

def model_weekday(history, ref):
    """Media 28 giorni × fattore del giorno della settimana, smorzato a metà verso 1."""
    window = [(day, kg) for day, kg in history.items() if ref - timedelta(days=WINDOW - 1) <= day <= ref]
    base = sum(kg for _, kg in window) / WINDOW
    if base == 0:
        return lambda day: 0.0
    by_weekday = [0.0] * 7
    for day, kg in window:
        by_weekday[day.weekday()] += kg
    factors = [1 + WEEKDAY_WEIGHT * (t / (WINDOW // 7) / base - 1) for t in by_weekday]
    return lambda day: base * factors[day.weekday()]


def model_flat(history, ref):
    """Media dei 28 giorni: il modello usato dall'app (backend/app/logistics/forecast.py)."""
    base = sum(kg for day, kg in history.items() if ref - timedelta(days=WINDOW - 1) <= day <= ref) / WINDOW
    return lambda day: base


def model_naive(history, ref):
    """Ingenuo: lo stesso giorno della settimana precedente (già osservato alla data di riferimento)."""
    return lambda day: history.get(day - timedelta(days=7 * ((day - ref).days // 7 + 1)), 0.0)


MODELS = {"Media 28 g (usata dall'app)": model_flat, "Media 28 g × giorno sett.": model_weekday,
          "Ingenuo (sett. prima)": model_naive}


def backtest(series, first, last):
    """MAE e bias (kg/giorno) di ogni modello: per ogni data di riferimento, i 7 giorni seguenti."""
    errors = {name: [] for name in MODELS}
    signed = {name: [] for name in MODELS}
    ref = first
    while ref + timedelta(days=HORIZON) <= last:
        for history in series.values():
            for name, build in MODELS.items():
                predict = build(history, ref)
                for i in range(1, HORIZON + 1):
                    day = ref + timedelta(days=i)
                    e = predict(day) - history.get(day, 0.0)
                    errors[name].append(abs(e))
                    signed[name].append(e)
        ref += timedelta(days=1)
    return {name: (mean(errors[name]), mean(signed[name]), len(errors[name])) for name in MODELS}


def main():
    donations, given, stock = rows("donazioni_clean.csv"), rows("distribuzioni_clean.csv"), rows("giacenze_clean.csv")
    out = ["# Report sprechi e previsione del fabbisogno",
           "", "Generato da `analisi_sprechi.py` sui file di `processed_data/`. Definizioni in `../anti_spreco.md`.", ""]

    # 1. Durata di conservazione per categoria
    shelf = defaultdict(list)
    for r in donations:
        if r["data_scadenza"]:
            shelf[r["categoria_bene"]].append((d(r["data_scadenza"]) - d(r["data_ricezione"])).days)
    out += ["## 1. Giorni tra ricezione e scadenza", "",
            "Quanto tempo c'è per distribuire una donazione: le categorie fresche sono quelle a rischio.", "",
            table(["Categoria", "Donazioni", "Minimo", "Mediana", "Massimo"],
                  [[c, len(v), min(v), fmt(median(v)), max(v)] for c, v in sorted(shelf.items(), key=lambda kv: median(kv[1]))]), ""]

    # 2. Distribuzioni per giorno della settimana
    series = defaultdict(lambda: defaultdict(float))
    by_weekday = [0.0] * 7
    for r in given:
        day, kg = d(r["data_distribuzione"]), float(r["kg_distribuiti"])
        series[(r["id_punto_ritiro"], r["categoria_ritirata"])][day] += kg
        by_weekday[day.weekday()] += kg
    days = sorted({d(r["data_distribuzione"]) for r in given})
    out += ["## 2. Kg distribuiti per giorno della settimana (tutta la rete)", "",
            f"Periodo {days[0]} – {days[-1]}, {len(given)} distribuzioni, {fmt(sum(by_weekday))} kg.", "",
            table(WEEKDAYS, [[fmt(v) for v in by_weekday]]), ""]

    # 3. Giacenze e squilibri tra punti
    rate = {k: sum(v.values()) / ((days[-1] - days[0]).days + 1) for k, v in series.items()}
    lines, by_category = [], defaultdict(list)
    for r in stock:
        key = (r["id_punto_ritiro"], r["categoria_bene"])
        kg, per_day = float(r["quantita_disponibile_kg"]), rate.get(key, 0.0)
        cover = kg / per_day if per_day else None
        by_category[r["categoria_bene"]].append((r["nome_punto_ritiro"], r["stato_scorte"], kg, cover))
        lines.append((r["nome_punto_ritiro"], r["categoria_bene"], kg, float(r["kg_in_scadenza_48h"]), r["stato_scorte"], cover))
    out += ["## 3. Giacenze: stato e giorni di copertura", "",
            "Giorni di copertura = giacenza ÷ kg distribuiti in media al giorno nel periodo. Oltre 60 giorni la merce",
            "fresca scade prima di uscire; sotto 7 giorni il punto rischia la carenza.", "",
            table(["Punto", "Categoria", "Giacenza kg", "In scadenza 48 h", "Stato", "Giorni di copertura"],
                  [[p, c, fmt(kg), fmt(s48), st, "—" if cov is None else fmt(cov, 0)]
                   for p, c, kg, s48, st, cov in sorted(lines, key=lambda x: -(x[5] or 1e9))]), ""]
    imbalances = []
    for category, points in sorted(by_category.items()):
        short = [p for p, st, _, cov in points if st == "CARENZA" or (cov is not None and cov < 7)]
        over = [p for p, st, _, cov in points if st == "RISCHIO_SPRECO" or (cov is not None and cov > 60)]
        if short and over:
            imbalances.append([category, ", ".join(over), ", ".join(short)])
    out += ["### Squilibri: la stessa categoria in eccesso in un punto e scarsa in un altro", "",
            table(["Categoria", "In eccesso / a rischio", "In carenza"], imbalances) if imbalances else "Nessuno.", ""]

    # 4. Coerenza giacenze ↔ movimenti
    collected = defaultdict(float)
    for r in donations:
        if r["stato"] != "In Attesa di Ritiro" and r["id_punto_ritiro"]:
            collected[(r["id_punto_ritiro"], r["categoria_bene"])] += float(r["quantita_kg"])
    gap = sum(collected.values()) - sum(sum(v.values()) for v in series.values())
    out += ["## 4. Coerenza tra movimenti e giacenze", "",
            f"Kg ritirati {fmt(sum(collected.values()))} − kg distribuiti {fmt(sum(sum(v.values()) for v in series.values()))}"
            f" = {fmt(gap)} kg, mentre le giacenze sommano {fmt(sum(float(r['quantita_disponibile_kg']) for r in stock))} kg.",
            "I file non quadrano: la previsione usa la giacenza come verità e le donazioni solo per le date di scadenza.", ""]

    # 5. Backtest
    first = days[0] + timedelta(days=WINDOW - 1)
    result = backtest(series, first, days[-1])
    network = defaultdict(lambda: defaultdict(float))
    for (point, category), history in series.items():
        for day, kg in history.items():
            network[category][day] += kg
    result_net = backtest(network, first, days[-1])
    out += ["## 5. Backtest della previsione", "",
            f"Ogni giorno dal {first} al {days[-1] - timedelta(days=HORIZON)}, previsione dei {HORIZON} giorni seguenti",
            "confrontata con i kg distribuiti davvero. MAE = errore assoluto medio, bias = errore medio con segno (kg/giorno).", "",
            table(["Modello", "MAE punto×categoria", "Bias", "MAE categoria (rete)", "Bias", "Previsioni"],
                  [[name, fmt(result[name][0], 2), fmt(result[name][1], 2), fmt(result_net[name][0], 2),
                    fmt(result_net[name][1], 2), result[name][2]] for name in MODELS]), ""]
    best = min(MODELS, key=lambda n: result[n][0])
    out += [f"Modello con l'errore più basso per punto e categoria: **{best}**.",
            "Con circa 6 settimane di storico e poche distribuzioni per serie l'errore resta alto: la previsione serve a",
            "ordinare le priorità (cosa scade prima di uscire), non a promettere quantità esatte.", ""]

    (DATA / "report_sprechi.md").write_text("\n".join(out), encoding="utf-8")
    print(f"Scritto {DATA / 'report_sprechi.md'}")


if __name__ == "__main__":
    main()
