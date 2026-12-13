# Estrazione AI dai messaggi: risultati misurati (compito 21)

Motore: `regole-it-1.0` (regole, eseguito nel backend: `backend/app/ai/`). Corpus: `corpus_ai/corpus.json`, 38 messaggi sintetici (20 di sviluppo, 18 di test). Rigenerare con `backend/.venv/Scripts/python.exe data-ai-engine/valuta_estrazione.py`.

## Anonimizzazione

| Set | Dati personali oscurati | Luoghi e prodotti conservati |
|---|---|---|
| sviluppo | 100 % (12/12) | 100 % (24/24) |
| test | 100 % (10/10) | 100 % (19/19) |

Dati personali rimasti in chiaro: nessuno.

## Estrazione: campi corretti

| Tipo | Campo | Sviluppo | Test |
|---|---|---|---|
| E-mail donatori | intento | 100 % (8/8) | 100 % (6/6) |
| E-mail donatori | categorie | 100 % (8/8) | 83 % (5/6) |
| E-mail donatori | kg_totale | 100 % (8/8) | 100 % (6/6) |
| E-mail donatori | scadenza | 100 % (8/8) | 100 % (6/6) |
| E-mail donatori | urgenza | 100 % (8/8) | 100 % (6/6) |
| E-mail donatori | punti | 100 % (8/8) | 100 % (6/6) |
| Messaggi volontari | intento | 100 % (6/6) | 100 % (6/6) |
| Messaggi volontari | data_turno | 100 % (6/6) | 100 % (6/6) |
| Messaggi volontari | dalle | 100 % (6/6) | 83 % (5/6) |
| Messaggi volontari | alle | 100 % (6/6) | 100 % (6/6) |
| Messaggi volontari | ritardo_minuti | 100 % (6/6) | 83 % (5/6) |
| Messaggi volontari | punti | 100 % (6/6) | 100 % (6/6) |
| Note operatori | intento | 100 % (6/6) | 83 % (5/6) |
| Note operatori | categorie | 100 % (6/6) | 100 % (6/6) |
| Note operatori | kg_totale | 100 % (6/6) | 83 % (5/6) |
| Note operatori | scadenza | 100 % (6/6) | 83 % (5/6) |
| Note operatori | famiglie | 100 % (6/6) | 100 % (6/6) |
| Note operatori | punti | 100 % (6/6) | 100 % (6/6) |

| Set | Messaggi con tutti i campi corretti | Campi corretti |
|---|---|---|
| sviluppo | 100 % (20/20) | 100 % (120/120) |
| test | 83 % (15/18) | 94 % (102/108) |

Confidenza media: 0.77 sui messaggi interamente corretti, 0.60 su quelli con almeno un errore.

## Errori e casi ambigui

| Set | Messaggio | Campo | Atteso | Proposto |
|---|---|---|---|---|
| test | EML_T05 | categorie | ["Prodotti Infanzia"] | ["Prodotti Infanzia", "Frutta e Verdura"] |
| test | MSG_T06 | dalle | "14:00" | "15:00" |
| test | MSG_T06 | ritardo_minuti | 60 | null |
| test | NOT_T01 | intento | "ECCEDENZA" | "ALTRO" |
| test | NOT_T01 | kg_totale | 70 | 170.0 |
| test | NOT_T01 | scadenza | "2026-11-13" | null |

## Regole di revisione

- Ogni proposta resta `DA_VALIDARE`: il coordinatore la approva (anche correggendo i campi) o la rifiuta con un motivo. Nessun dato estratto modifica scorte, offerte o turni da solo.
- Una proposta in errore (analisi fallita) non si può approvare: si rilancia l'analisi o si rifiuta.
- I controlli segnalati (`KG_MANCANTI`, `CATEGORIA_MANCANTE`, `KG_NON_RIPARTITI`, `DATA_MANCANTE`, `SCADENZA_APPROSSIMATA`, `INTENTO_AMBIGUO`, `INTENTO_NON_RICONOSCIUTO`, `PIU_PUNTI`) indicano cosa verificare per primo; abbassano la confidenza.
- Il testo originale non viene salvato: si conserva solo il testo anonimizzato e il dominio del mittente.
