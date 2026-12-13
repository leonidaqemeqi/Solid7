# Report sprechi e previsione del fabbisogno

Generato da `analisi_sprechi.py` sui file di `processed_data/`. Definizioni in `../anti_spreco.md`.

## 1. Giorni tra ricezione e scadenza

Quanto tempo c'è per distribuire una donazione: le categorie fresche sono quelle a rischio.

| Categoria | Donazioni | Minimo | Mediana | Massimo |
|---|---|---|---|---|
| Prodotti da Forno | 30 | 1 | 2,0 | 3 |
| Frutta e Verdura | 33 | 2 | 4,0 | 7 |
| Latticini e Formaggi | 24 | 3 | 9,5 | 15 |
| Prodotti Infanzia | 29 | 37 | 100,0 | 174 |
| Pasta e Cereali | 30 | 95 | 253,5 | 362 |
| Scatolame e Legumi | 29 | 126 | 449,0 | 718 |
| Beni Prima Necessità (Igiene) | 25 | 386 | 863,0 | 1079 |

## 2. Kg distribuiti per giorno della settimana (tutta la rete)

Periodo 2026-09-28 – 2026-11-12, 300 distribuzioni, 2 467,3 kg.

| lun | mar | mer | gio | ven | sab | dom |
|---|---|---|---|---|---|---|
| 343,8 | 414,8 | 425,7 | 356,2 | 307,5 | 340,6 | 278,7 |

## 3. Giacenze: stato e giorni di copertura

Giorni di copertura = giacenza ÷ kg distribuiti in media al giorno nel periodo. Oltre 60 giorni la merce
fresca scade prima di uscire; sotto 7 giorni il punto rischia la carenza.

| Punto | Categoria | Giacenza kg | In scadenza 48 h | Stato | Giorni di copertura |
|---|---|---|---|---|---|
| Punto Amico Mirafiori | Frutta e Verdura | 274,5 | 13,2 | OTTIMALE | 342 |
| Centro Solidale Porta Palazzo | Frutta e Verdura | 221,8 | 49,7 | RISCHIO_SPRECO | 276 |
| Centro Solidale Porta Palazzo | Prodotti Infanzia | 288,7 | 0,0 | OTTIMALE | 265 |
| Rete San Salvario | Frutta e Verdura | 278,2 | 97,4 | RISCHIO_SPRECO | 246 |
| Punto Amico Mirafiori | Prodotti Infanzia | 267,3 | 0,0 | OTTIMALE | 243 |
| Rete San Salvario | Prodotti da Forno | 241,0 | 90,3 | RISCHIO_SPRECO | 220 |
| Hub San Paolo | Pasta e Cereali | 258,6 | 0,0 | OTTIMALE | 215 |
| Rete San Salvario | Scatolame e Legumi | 289,9 | 0,0 | OTTIMALE | 203 |
| Rete San Salvario | Latticini e Formaggi | 311,8 | 127,8 | RISCHIO_SPRECO | 198 |
| Rete San Salvario | Prodotti Infanzia | 250,5 | 0,0 | OTTIMALE | 165 |
| Centro Solidale Porta Palazzo | Prodotti da Forno | 207,8 | 43,0 | RISCHIO_SPRECO | 161 |
| Emporio Barriera | Latticini e Formaggi | 303,0 | 134,7 | RISCHIO_SPRECO | 135 |
| Punto Amico Mirafiori | Pasta e Cereali | 319,8 | 0,0 | OTTIMALE | 131 |
| Emporio Barriera | Scatolame e Legumi | 224,0 | 0,0 | OTTIMALE | 121 |
| Hub San Paolo | Beni Prima Necessità (Igiene) | 204,5 | 0,0 | OTTIMALE | 120 |
| Emporio Barriera | Frutta e Verdura | 179,4 | 6,0 | OTTIMALE | 112 |
| Centro Solidale Porta Palazzo | Pasta e Cereali | 128,6 | 0,0 | OTTIMALE | 112 |
| Hub San Paolo | Prodotti da Forno | 247,9 | 76,0 | RISCHIO_SPRECO | 110 |
| Emporio Barriera | Prodotti Infanzia | 151,6 | 0,0 | OTTIMALE | 105 |
| Centro Solidale Porta Palazzo | Scatolame e Legumi | 216,7 | 0,0 | OTTIMALE | 103 |
| Emporio Barriera | Pasta e Cereali | 99,2 | 0,0 | OTTIMALE | 103 |
| Centro Solidale Porta Palazzo | Beni Prima Necessità (Igiene) | 154,2 | 0,0 | OTTIMALE | 99 |
| Emporio Barriera | Beni Prima Necessità (Igiene) | 103,7 | 0,0 | OTTIMALE | 96 |
| Punto Amico Mirafiori | Beni Prima Necessità (Igiene) | 132,7 | 0,0 | OTTIMALE | 84 |
| Centro Solidale Porta Palazzo | Latticini e Formaggi | 190,8 | 19,9 | OTTIMALE | 82 |
| Hub San Paolo | Latticini e Formaggi | 87,7 | 29,8 | RISCHIO_SPRECO | 66 |
| Rete San Salvario | Beni Prima Necessità (Igiene) | 81,3 | 0,0 | OTTIMALE | 63 |
| Punto Amico Mirafiori | Latticini e Formaggi | 128,2 | 20,7 | OTTIMALE | 56 |
| Hub San Paolo | Frutta e Verdura | 77,9 | 6,7 | OTTIMALE | 55 |
| Punto Amico Mirafiori | Prodotti da Forno | 101,7 | 32,0 | RISCHIO_SPRECO | 53 |
| Emporio Barriera | Prodotti da Forno | 102,7 | 44,5 | RISCHIO_SPRECO | 50 |
| Hub San Paolo | Scatolame e Legumi | 52,4 | 0,0 | OTTIMALE | 34 |
| Punto Amico Mirafiori | Scatolame e Legumi | 16,8 | 0,0 | CARENZA | 28 |
| Hub San Paolo | Prodotti Infanzia | 40,1 | 0,0 | CARENZA | 18 |
| Rete San Salvario | Pasta e Cereali | 12,5 | 0,0 | CARENZA | 8 |

### Squilibri: la stessa categoria in eccesso in un punto e scarsa in un altro

| Categoria | In eccesso / a rischio | In carenza |
|---|---|---|
| Pasta e Cereali | Centro Solidale Porta Palazzo, Emporio Barriera, Punto Amico Mirafiori, Hub San Paolo | Rete San Salvario |
| Prodotti Infanzia | Centro Solidale Porta Palazzo, Emporio Barriera, Punto Amico Mirafiori, Rete San Salvario | Hub San Paolo |
| Scatolame e Legumi | Centro Solidale Porta Palazzo, Emporio Barriera, Rete San Salvario | Punto Amico Mirafiori |

## 4. Coerenza tra movimenti e giacenze

Kg ritirati 26 105,3 − kg distribuiti 2 467,3 = 23 638,0 kg, mentre le giacenze sommano 6 247,5 kg.
I file non quadrano: la previsione usa la giacenza come verità e le donazioni solo per le date di scadenza.

## 5. Backtest della previsione

Ogni giorno dal 2026-10-25 al 2026-11-05, previsione dei 7 giorni seguenti
confrontata con i kg distribuiti davvero. MAE = errore assoluto medio, bias = errore medio con segno (kg/giorno).

| Modello | MAE punto×categoria | Bias | MAE categoria (rete) | Bias | Previsioni |
|---|---|---|---|---|---|
| Media 28 g (usata dall'app) | 2,53 | 0,01 | 6,36 | 0,04 | 2940 |
| Media 28 g × giorno sett. | 2,60 | 0,01 | 6,87 | 0,04 | 2940 |
| Ingenuo (sett. prima) | 2,73 | -0,08 | 9,15 | -0,40 | 2940 |

Modello con l'errore più basso per punto e categoria: **Media 28 g (usata dall'app)**.
Con circa 6 settimane di storico e poche distribuzioni per serie l'errore resta alto: la previsione serve a
ordinare le priorità (cosa scade prima di uscire), non a promettere quantità esatte.
