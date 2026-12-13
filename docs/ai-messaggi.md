# AI sui messaggi: anonimizzazione, estrazione e revisione umana (compiti 20–23)

L'AI legge tre tipi di testo libero e propone i dati da registrare. Un coordinatore approva (eventualmente correggendo), oppure rifiuta con un motivo. **L'AI non modifica nulla da sola.**

| Tipo | Tabella | Intenti |
|---|---|---|
| E-mail dei donatori (`email`) | `email_donatori` | `OFFERTA_DONAZIONE`, `RICHIESTA_INFORMAZIONI`, `ANNULLAMENTO`, `ALTRO` |
| Messaggi dei volontari (`messaggio`) | `messaggi_volontari` | `DISPONIBILITA_TURNO`, `DISDETTA_TURNO`, `SEGNALAZIONE_RITARDO`, `ALTRO` |
| Note degli operatori (`nota`) | `note_operatori` | `FABBISOGNO`, `ECCEDENZA`, `ALTRO` |

## 1. Percorso di un messaggio

1. **Anonimizzazione** (`backend/app/ai/anonymizer.py`). Avviene sul server, prima di qualsiasi salvataggio. Il testo originale non viene mai scritto. Sono sostituiti:
   - e-mail → `[EMAIL_OSCURATA]`
   - IBAN → `[IBAN_OSCURATO]`
   - codici fiscali → `[CF_OSCURATO]`
   - telefoni (9–12 cifre) → `[TEL_OSCURATO]`
   - indirizzi con numero civico → `[INDIRIZZO_OSCURATO]`
   - nomi di persona dopo un segnale ("sig.", "signora", "famiglia", "mi chiamo", "sono", "chiamate"…) o in una firma finale ("grazie, Marco") → `[NOME_OSCURATO]`

   Del mittente di un'e-mail si conserva solo il dominio (`forno-mole.it`). I luoghi e i nomi dei punti di ritiro non vengono mai presi per nomi di persona. La regola è idempotente: un testo già oscurato non cambia.
2. **Estrazione** (`backend/app/ai/extractor.py`, versione `regole-it-1.0`). È fatta di regole, senza modelli esterni, quindi nessun testo lascia il server. Lo stesso messaggio dà sempre lo stesso risultato. Campi estratti:
   - **intento**;
   - **categorie** (le 7 categorie di magazzino), **kg** totali e per categoria, **scadenza** (date relative risolte rispetto alla data di ricezione: "tra 48 ore", "entro venerdì", "marzo 2027"), **urgenza** (solo e-mail), **punti** citati;
   - per i volontari: **giorno del turno**, **orari**, **minuti di ritardo**; per le note: **famiglie**.

   Ogni proposta ha una **confidenza** (0–1), i **controlli** da fare (`KG_MANCANTI`, `CATEGORIA_MANCANTE`, `KG_NON_RIPARTITI`, `DATA_MANCANTE`, `SCADENZA_APPROSSIMATA`, `INTENTO_AMBIGUO`, `INTENTO_NON_RICONOSCIUTO`, `PIU_PUNTI`, `DATI_PERSONALI_OSCURATI`), le parole che l'hanno guidata e un'**azione proposta**.
3. **Revisione umana** (pagina coordinatore *Messaggi e AI*, `/coordinator/messaggi`). Il coordinatore vede il testo anonimizzato, la proposta e i controlli. Poi:
   - **approva**, anche correggendo i campi: le correzioni sono salvate come "prima → dopo";
   - oppure **rifiuta** indicando un motivo.

   La decisione è unica: un secondo tentativo riceve 409. L'azione proposta si applica a mano dalla pagina indicata (donazioni, volontari, anti-spreco, scorte).

## 2. Regole di sicurezza

- Ogni proposta parte `DA_VALIDARE`.
- Un'analisi fallita resta visibile (esito `ERRORE` con il messaggio). Non si può approvare: si rilancia l'analisi o si rifiuta.
- I campi corretti sono validati come segue, altrimenti la risposta è 422:
  - intento previsto per il tipo;
  - categorie note;
  - punti esistenti;
  - date ISO e orari HH:MM;
  - nessun campo di un altro tipo.
- Permessi: `ai.read` (consultare) e `ai.review` (inviare, rilanciare, decidere), dati al ruolo coordinatore dalla migrazione 18. Ogni invio e decisione è registrato in `audit_logs`.

## 3. Dati salvati (migrazione 18)

- Nelle tabelle del contratto: `testo_anonimizzato`, `nlp_intent`, `nlp_extracted_json` (e-mail e note), `urgenza` (e-mail), `stato_validazione`, `data_validazione`. Dopo l'approvazione, `nlp_extracted_json` contiene i valori **validati**.
- `ai_analisi`: l'ultima proposta del motore per ogni messaggio (versione, data, esito, errore, confidenza, JSON completo, conteggio dei dati oscurati).
- `ai_revisioni`: ogni decisione con correzioni, motivo, revisore e data.
- All'avvio:
  - i messaggi già presenti ripassano dall'anonimizzatore;
  - i mittenti sono ridotti al dominio;
  - ogni messaggio non ancora analizzato viene analizzato.

## 4. API

Prefisso `/api/v1/comunicazioni`:

| Metodo | Percorso | Scopo |
|---|---|---|
| GET | `?tipo&stato&q` | Elenco (da validare prima, poi per urgenza e data), conteggi per stato, nomi dei punti |
| GET | `/{tipo}/{id}` | Dettaglio con storico delle revisioni |
| POST | `` | Nuovo messaggio: anonimizza, salva, analizza (201) |
| POST | `/{tipo}/{id}/analizza` | Rilancia l'analisi (solo `DA_VALIDARE`) |
| POST | `/{tipo}/{id}/revisione` | `{decisione: APPROVATA\|RIFIUTATA, correzioni?, motivo?}` |

## 5. Risultati misurati

Il corpus sintetico (`data-ai-engine/corpus_ai/corpus.json`) contiene 38 messaggi con i valori attesi scritti a mano. Sono divisi in due parti:
- **sviluppo**: 20 messaggi, usati per scrivere le regole;
- **test**: 18 messaggi, mai usati per regolarle.

Rapporto completo: [report_estrazione.md](../data-ai-engine/processed_data/report_estrazione.md). Si rigenera con `backend/.venv/Scripts/python.exe data-ai-engine/valuta_estrazione.py`.

- Anonimizzazione: 100 % dei dati personali oscurati e 100 % di luoghi e prodotti conservati, su entrambe le parti.
- Estrazione: 100 % dei campi corretti nello sviluppo. Nel test, 94 % dei campi corretti (102/108) e 83 % dei messaggi interamente corretti (15/18).
- Confidenza media: 0,77 sui messaggi corretti contro 0,60 su quelli con errori, quindi è un segnale utile per la revisione.

## 6. Limiti noti

- Le regole leggono solo l'italiano.
- I sei errori del set di test sono casi ambigui:
  - "omogeneizzati di frutta" viene letto anche come frutta;
  - "verso le 15 invece delle 14" (orario e ritardo);
  - una nota che descrive l'eccedenza come differenza ("120 kg arrivati, 50 distribuiti") senza parole di eccedenza.
- I nomi sono riconosciuti solo dopo un segnale o in firma: un nome isolato a metà frase resta in chiaro. Per questo il testo va sempre letto prima di approvare.
- Il corpus è piccolo e scritto dalla squadra stessa: le percentuali non valgono come garanzia su messaggi reali.

## 7. Da concordare con la squadra

- **#8**: etichette e campi. Questo documento è la proposta; da confermare con lCama05 e samuAIdeveloper.
- **#3**: percorsi API (vedi [contratto_dati.md](contratto_dati.md) §4).
- Quali azioni proposte potranno in futuro precompilare le pagine operative (per esempio un'offerta di donazione dall'e-mail approvata).
