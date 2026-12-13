# Contratto Dati – Progetto "Buby Solidale" (Solid7)
**Versione:** 4.0 (SAL 1 – Allineata allo Schema SQLite Reale da 11 Tabelle)  
**Data:** 2026-11-25  
**Database:** SQLite (`buby_solidale.db`) con `PRAGMA foreign_keys = ON`  
**Formato scambio API:** JSON (UTF-8)  
**Formato scambio Dataset:** CSV (separatore `,`, encoding UTF-8)  
**Standard Date:** ISO 8601 (`YYYY-MM-DD` / `YYYY-MM-DD HH:MM:SS`)

---

## 1. Domini Condivisi e Vincoli Globali

### 1.1 Categorie Merceologiche Ufficiali (7 Valori)
Valide sulle tabelle `giacenze`, `donazioni` e `distribuzioni`:
1. `'Pasta e Cereali'`
2. `'Frutta e Verdura'`
3. `'Latticini e Formaggi'`
4. `'Prodotti da Forno'`
5. `'Scatolame e Legumi'`
6. `'Prodotti Infanzia'`
7. `'Beni Prima Necessità (Igiene)'`

### 1.2 Indici Prestazionali Definizione Schema
- `idx_donazioni_data` su `donazioni(data_ricezione)`
- `idx_donazioni_stato_scad` su `donazioni(stato, data_scadenza)`
- `idx_distribuzioni_punto` su `distribuzioni(id_punto, data_distribuzione)`
- `idx_distribuzioni_benef` su `distribuzioni(id_beneficiario_anonimo)`
- `idx_turni_data_stato` su `turni(data_turno, stato)`

---

## 2. Schema del Database (11 Tabelle)

### 2.1 TABELLE ANAGRAFICHE (MVP)

**Tabella 1: `punti_ritiro`**
- `id_punto` (`TEXT`, PK): Identificativo univoco (es. `"PR_01"`).
- `nome` (`TEXT`, NOT NULL): Nome del punto di distribuzione/ritiro.
- `quartiere` (`TEXT`, NOT NULL): Quartiere o area cittadina di riferimento.
- `capacita_max_kg` (`REAL`, NOT NULL, DEFAULT `1000.0`, CHECK `capacita_max_kg > 0`): Capacità massima di stoccaggio in kg.
- `famiglie_assistite` (`INTEGER`, NOT NULL, DEFAULT `0`, CHECK `famiglie_assistite >= 0`): Numero nuclei familiari seguiti dal punto.

**Tabella 2: `donatori`**
- `id_donatore` (`TEXT`, PK): Identificativo univoco anonimizzato (es. `"DN_001"`).
- `nome_donatore` (`TEXT`, NOT NULL): Ragione sociale o nominativo donatore.
- `tipologia_donatore` (`TEXT`, NULLABLE): Tipologia attività (es. `"Panificio"`, `"Supermercato"`, `"Privato"`).

**Tabella 3: `volontari`**
- `id_volontario` (`TEXT`, PK): Identificativo univoco anonimizzato (es. `"VOL_01"`).
- `codice_accesso` (`TEXT`, NOT NULL, DEFAULT `'DA_ASSEGNARE'`): Credenziale personale per autenticazione volontario (`id_volontario` + `codice_accesso`). Nel dataset iniziale SAL 1 assume il valore predefinito `'DA_ASSEGNARE'`; la generazione dei codici individuali è pianificata in Fase 2.
- `data_registrazione` (`TEXT`, NOT NULL, DEFAULT `CURRENT_DATE`): Data di registrazione del volontario (`YYYY-MM-DD`).

**Tabella 4: `beneficiari`**
- `id_beneficiario_anonimo` (`TEXT`, PK): Identificativo univoco anonimizzato del nucleo familiare (es. `"BEN_001"`).
- `fascia_eta` (`TEXT`, NULLABLE, CHECK `fascia_eta IN ('18-30', '31-45', '46-64', '65+')`): Fascia anagrafica del referente del nucleo.
- `componenti_nucleo` (`INTEGER`, NULLABLE, CHECK `componenti_nucleo > 0`): Numero componenti del nucleo familiare.
- `quartiere_residenza` (`TEXT`, NULLABLE): Quartiere di residenza per analisi territoriali.

---

### 2.2 TABELLE OPERATIVE (MVP)

**Tabella 5: `giacenze`**
- `id_giacenza` (`TEXT`, PK): Identificativo univoco della riga di giacenza.
- `id_punto` (`TEXT`, NOT NULL, FK -> `punti_ritiro.id_punto`): Punto di ritiro proprietario dello stock.
- `categoria` (`TEXT`, NOT NULL, CHECK sulle 7 categorie ufficiali).
- `quantita_disponibile_kg` (`REAL`, NOT NULL, DEFAULT `0`, CHECK `quantita_disponibile_kg >= 0`): Quantità attualmente presente in magazzino (kg).
- `soglia_minima_kg` (`REAL`, NOT NULL, DEFAULT `50.0`, CHECK `soglia_minima_kg >= 0`): Soglia minima di sicurezza (kg).
- `kg_in_scadenza_48h` (`REAL`, NOT NULL, DEFAULT `0`, CHECK `kg_in_scadenza_48h >= 0`): Quantità prossima alla scadenza entro 48 ore (kg).
- `stato_scorte` (`TEXT`, NOT NULL, DEFAULT `'OTTIMALE'`, CHECK `stato_scorte IN ('CARENZA', 'OTTIMALE', 'RISCHIO_SPRECO')`): Stato operativo delle scorte.
- `ultimo_aggiornamento` (`TEXT`, NOT NULL, DEFAULT `CURRENT_TIMESTAMP`): Timestamp ultimo aggiornamento.
- **Vincolo di unicità:** `UNIQUE (id_punto, categoria)`.

**Tabella 6: `donazioni`**
- `id_donazione` (`TEXT`, PK): Identificativo univoco della donazione.
- `id_donatore` (`TEXT`, NOT NULL, FK -> `donatori.id_donatore`): Donatore conferente.
- `id_punto` (`TEXT`, NULLABLE, FK -> `punti_ritiro.id_punto`): Punto assegnato al ritiro/stoccaggio (`NULL` consentito solo se `stato` è `'IN_ATTESA'` o `'SCADUTA'`).
- `categoria` (`TEXT`, NOT NULL, CHECK sulle 7 categorie ufficiali).
- `deperibilita` (`TEXT`, NOT NULL, CHECK `deperibilita IN ('Alta (Fresco)', 'Immediata', 'Lunga Conservazione', 'Media Conservazione', 'Non Deperibile')`): Classe di conservazione del lotto.
- `descrizione_prodotto` (`TEXT`, NULLABLE): Descrizione sintetica dei beni donati.
- `quantita_kg` (`REAL`, NOT NULL, CHECK `quantita_kg > 0`): Peso netto conferito (kg).
- `data_ricezione` (`TEXT`, NOT NULL, DEFAULT `CURRENT_DATE`): Data di registrazione/ricezione (`YYYY-MM-DD`).
- `data_scadenza` (`TEXT`, NULLABLE): Data di scadenza stimata o dichiarata (`YYYY-MM-DD`).
- `stato` (`TEXT`, NOT NULL, DEFAULT `'IN_ATTESA'`, CHECK `stato IN ('IN_ATTESA', 'RITIRATA_STOCCATA', 'DISTRIBUITA', 'SCADUTA')`): Stato del ciclo di vita.
- **Vincolo di coerenza:** `CHECK (stato NOT IN ('RITIRATA_STOCCATA', 'DISTRIBUITA') OR id_punto IS NOT NULL)`.

**Tabella 7: `distribuzioni`**
- `id_distribuzione` (`TEXT`, PK): Identificativo univoco dell'erogazione.
- `id_punto` (`TEXT`, NOT NULL, FK -> `punti_ritiro.id_punto`): Punto erogatore.
- `id_beneficiario_anonimo` (`TEXT`, NOT NULL, FK -> `beneficiari.id_beneficiario_anonimo`): Nucleo beneficiario.
- `categoria` (`TEXT`, NOT NULL, CHECK sulle 7 categorie ufficiali).
- `data_distribuzione` (`TEXT`, NOT NULL): Data di consegna (`YYYY-MM-DD`).
- `kg_distribuiti` (`REAL`, NOT NULL, CHECK `kg_distribuiti > 0`): Peso netto consegnato (kg).
- `pasti_equivalenti` (`INTEGER`, NOT NULL, CHECK `pasti_equivalenti >= 0`): Unità di supporto equivalente calcolata sulla consegna (vedi §5.2).

**Tabella 8: `turni`**
- `id_turno` (`TEXT`, PK): Identificativo univoco del turno.
- `id_punto` (`TEXT`, NOT NULL, FK -> `punti_ritiro.id_punto`): Punto operativo del turno.
- `id_volontario` (`TEXT`, NULLABLE, FK -> `volontari.id_volontario`): Volontario assegnato.
- `data_turno` (`TEXT`, NOT NULL): Data del turno (`YYYY-MM-DD`).
- `fascia_oraria` (`TEXT`, NOT NULL): Fascia oraria (es. `"09:00-13:00"`).
- `ore_durata` (`REAL`, NOT NULL, CHECK `ore_durata > 0`): Durata in ore.
- `mansione` (`TEXT`, NOT NULL): Attività prevista (es. `"Ritiro Donazioni"`, `"Distribuzione"`, `"Smistamento Magazzino"`).
- `stato` (`TEXT`, NOT NULL, DEFAULT `'SCOPERTO'`, CHECK `stato IN ('SCOPERTO', 'COPERTO', 'COMPLETATO', 'ANNULLATO')`): Stato operativo del turno.
- **Vincoli di integrità:**
  - `UNIQUE (id_volontario, data_turno, fascia_oraria)` (impedisce allo stesso volontario due turni con la stessa identica fascia; le sovrapposizioni parziali sono controllate dal backend, vedi §5.2).
  - `CHECK ((stato IN ('SCOPERTO', 'ANNULLATO') AND id_volontario IS NULL) OR (stato IN ('COPERTO', 'COMPLETATO') AND id_volontario IS NOT NULL))`.

---

### 2.3 TABELLE COMUNICAZIONI E AI / NLP (Fase 2)

**Tabella 9: `email_donatori`**
- `id_email` (`TEXT`, PK): Identificativo univoco comunicazione.
- `id_donatore` (`TEXT`, NULLABLE, FK -> `donatori.id_donatore`): Donatore associato (se riconosciuto).
- `mittente` (`TEXT`, NULLABLE): Indirizzo o riferimento mittente anonimizzato.
- `oggetto` (`TEXT`, NULLABLE): Oggetto dell'email.
- `data_ricezione` (`TEXT`, NOT NULL): Timestamp/data di ricezione.
- `testo_anonimizzato` (`TEXT`, NOT NULL): Corpo email ripulito da PII.
- `nlp_intent` (`TEXT`, NULLABLE): Intento rilevato dal motore NLP (es. `'OFFERTA_DONAZIONE'`).
- `urgenza` (`TEXT`, NOT NULL, DEFAULT `'NORMALE'`, CHECK `urgenza IN ('BASSA', 'NORMALE', 'MEDIA', 'ALTA')`): Priorità operativa.
- `nlp_extracted_json` (`TEXT`, NULLABLE): Entità strutturate estratte in JSON (categoria, quantità, scadenza).
- `stato_validazione` (`TEXT`, NOT NULL, DEFAULT `'DA_VALIDARE'`, CHECK `stato_validazione IN ('DA_VALIDARE', 'APPROVATA', 'RIFIUTATA')`): Stato revisione umana (Human-in-the-loop).
- `data_validazione` (`TEXT`, NULLABLE): Data/ora della validazione da parte dell'operatore.

**Tabella 10: `messaggi_volontari`**
- `id_messaggio` (`TEXT`, PK): Identificativo univoco messaggio.
- `id_volontario` (`TEXT`, NOT NULL, FK -> `volontari.id_volontario`): Volontario mittente.
- `canale` (`TEXT`, NULLABLE): Canale di provenienza (es. `"Telegram"`, `"WhatsApp"`, `"SMS"`).
- `data_messaggio` (`TEXT`, NOT NULL): Timestamp/data invio.
- `testo_anonimizzato` (`TEXT`, NOT NULL): Contenuto anonimizzato.
- `nlp_intent` (`TEXT`, NULLABLE, CHECK `nlp_intent IS NULL OR nlp_intent IN ('DISPONIBILITA_TURNO', 'DISDETTA_TURNO', 'SEGNALAZIONE_RITARDO', 'ALTRO')`): Intento classificato.
- `stato_validazione` (`TEXT`, NOT NULL, DEFAULT `'DA_VALIDARE'`, CHECK `stato_validazione IN ('DA_VALIDARE', 'APPROVATA', 'RIFIUTATA')`): Stato revisione umana.
- `data_validazione` (`TEXT`, NULLABLE): Data/ora validazione.

**Tabella 11: `note_operatori`**
- `id_nota` (`TEXT`, PK): Identificativo univoco nota.
- `id_punto` (`TEXT`, NOT NULL, FK -> `punti_ritiro.id_punto`): Punto di ritiro oggetto della nota.
- `operatore` (`TEXT`, NULLABLE): Identificativo operatore autore della nota.
- `data_nota` (`TEXT`, NOT NULL): Data inserimento nota.
- `testo_anonimizzato` (`TEXT`, NOT NULL): Testo operativo anonimizzato.
- `nlp_intent` (`TEXT`, NULLABLE): Intento/categoria operativa estratta.
- `nlp_extracted_json` (`TEXT`, NULLABLE): Dettagli strutturati estratti in JSON.
- `stato_validazione` (`TEXT`, NOT NULL, DEFAULT `'DA_VALIDARE'`, CHECK `stato_validazione IN ('DA_VALIDARE', 'APPROVATA', 'RIFIUTATA')`): Stato revisione umana.
- `data_validazione` (`TEXT`, NULLABLE): Data/ora validazione.

---

## 3. Specifiche API ed Esempi JSON

### Endpoint 1: Dashboard KPI e Alert Scorte
- **Metodo:** `GET /api/v1/kpi`
- **Esempio Risposta (`200 OK`):**
```json
{
  "kpi_impatto": {
    "kg_recuperati_totali": 2467.3,
    "pasti_equivalenti_distribuiti": 4929,
    "famiglie_beneficiarie_attive": 251,
    "ore_volontariato_completate": 124.0
  },
  "alert_scorte": [
    {
      "id_giacenza": "GIAC_003",
      "id_punto": "PR_01",
      "categoria": "Latticini e Formaggi",
      "stato_scorte": "RISCHIO_SPRECO",
      "quantita_disponibile_kg": 42.0,
      "soglia_minima_kg": 20.0,
      "kg_in_scadenza_48h": 18.5
    },
    {
      "id_giacenza": "GIAC_011",
      "id_punto": "PR_02",
      "categoria": "Prodotti da Forno",
      "stato_scorte": "CARENZA",
      "quantita_disponibile_kg": 12.0,
      "soglia_minima_kg": 30.0,
      "kg_in_scadenza_48h": 0.0
    }
  ]
}
```

---

## 4. Elenco Endpoint API (MVP)

Prefisso comune: `/api/v1`. **Versione concordata (9 dicembre 2026): questo elenco segue il codice servito da `backend/app/main.py`** (verificato con `/openapi.json`); i test HTTP in `backend/test_*.py` ne fissano payload ed errori. Ogni rotta richiede una sessione (cookie `solid7_session`) salvo indicazione contraria e controlla una permission ([RBAC.md](RBAC.md)). Errori comuni: 401 senza sessione, 403 senza permission, 404 risorsa assente, 409 stato incompatibile, 422 payload non valido (`detail` FastAPI con `loc` per campo).

| Metodo | Percorso | Scopo | Attore | Caso d'uso | Riferimento |
|---|---|---|---|---|---|
| GET | `/kpi?dal&al&punto` | KPI di impatto, alert scorte, confronto periodo precedente, trend settimanale | Coordinatore | UC1, UC2 | §3, `test_reports.py` |
| GET | `/anti-gaspillage?orizzonte&punto&data` | Previsione del fabbisogno per punto e categoria, lotti che scadranno prima di essere distribuiti (kg a rischio), carenza prevista; permesso `waste.read` (migrazione 17). Metodo in `data-ai-engine/anti_spreco.md` | Coordinatore | UC1, UC2 | `test_forecast.py` |
| GET | `/anti-gaspillage/tendenze?mesi&categoria&data` | Previsione dei prossimi 1–6 mesi: fabbisogno e apporti per settimana (storico + previsione con fourchette 80 %), eccedenza per mese; modello appreso (Holt smorzato o media 28 giorni, scelto su 14 giorni di test) | Coordinatore | UC1, UC2 | `test_trends.py` |
| GET | `/comunicazioni?tipo&stato&q` | Messaggi anonimizzati (e-mail donatori, messaggi volontari, note operatori) con proposta AI e stato di revisione; permesso `ai.read` (migrazione 18). Dettagli in [ai-messaggi.md](ai-messaggi.md) | Coordinatore | Fase 2 (#32) | `test_communications.py` |
| GET | `/comunicazioni/{tipo}/{id}` | Dettaglio con storico delle revisioni | Coordinatore | Fase 2 | `test_communications.py` |
| POST | `/comunicazioni` | Nuovo messaggio: anonimizzato sul server, salvato, analizzato; il testo originale non è conservato. Sostituisce `POST /ai/analizza-testo` di #34: l'analisi è legata al messaggio salvato | Coordinatore | Fase 2 (#34) | `test_communications.py` |
| POST | `/comunicazioni/{tipo}/{id}/analizza` | Rilancia l'analisi (solo `DA_VALIDARE`) | Coordinatore | Fase 2 | `test_communications.py` |
| POST | `/comunicazioni/{tipo}/{id}/revisione` | Approva (con correzioni) o rifiuta (con motivo); decisione unica, 409 al secondo tentativo; nessun effetto operativo automatico | Coordinatore | Fase 2 (HITL) | `test_communications.py` |
| GET, POST | `/chat`, `/chat/messaggi`, `/chat/letti` | Conversazione del donatore o volontario con il coordinamento: testo anonimizzato, inviato anche alla revisione AI; permesso `chat.write` (migrazione 19). Dettagli in [chat.md](chat.md) | Donatore, Volontario | Fase 2 | `test_chat.py` |
| GET, POST | `/chat/conversazioni`, `/chat/conversazioni/{id}`, `…/messaggi`, `…/letti` | Casella del coordinamento: elenco con non letti, thread con analisi AI, risposta; permesso `chat.manage` | Coordinatore | Fase 2 | `test_chat.py` |
| GET | `/punti-ritiro` | Punti con giacenze per categoria, capacità, kg in arrivo, turni 7 g, équipe | Coordinatore | UC2 | [pickup-assignment.md](pickup-assignment.md) |
| POST, PUT | `/punti-ritiro`, `/punti-ritiro/{id}`, `/punti-ritiro/{id}/soglie` | Creare e modificare punti e soglie minime | Coordinatore | UC2 | `test_settings.py` |
| GET, POST | `/giacenze/rettifiche` | Storico e registrazione di rettifiche (scarto, inventario) | Coordinatore | UC2 | [offer-lifecycle.md](offer-lifecycle.md) |
| POST | `/donazioni` e `/donazioni/batch` | Offerta di un prodotto o di più prodotti (idempotente via `request_id`) | Donatore | UC8 | [donation-batch.md](donation-batch.md) |
| GET | `/donazioni` | Storico (donatore: le proprie; coordinatore: tutte, con filtri) | Donatore, Coordinatore | UC9, UC3 | `test_donations.py` |
| POST | `/donazioni/{id}/accetta`, `/rifiuta` | Accettare o rifiutare con motivo (`/donazioni/motivi-rifiuto`) | Coordinatore | UC3 | [offer-lifecycle.md](offer-lifecycle.md) |
| PATCH | `/donazioni/{id}/assegna` | Assegnare una donazione accettata a un punto | Coordinatore | UC3 | [pickup-assignment.md](pickup-assignment.md) |
| POST | `/donazioni/{id}/ritira` | Ricezione al punto: la donazione entra in giacenza | Coordinatore | UC4 | `test_distributions.py` |
| GET | `/donazioni/{id}/percorso` | Percorso del dono fino alle famiglie | Donatore | UC9 | [donation-journey.md](donation-journey.md) |
| GET | `/beneficiari` | Nuclei anonimi registrati | Coordinatore | UC5 | `test_distributions.py` |
| GET, POST | `/distribuzioni` | Storico e registrazione di una distribuzione (2 pasti/kg); un nuovo nucleo anonimo si censisce nello stesso POST | Coordinatore | UC4, UC5 | `test_distributions.py` |
| GET, POST | `/turni` | Consultare e pianificare i turni | Coordinatore | UC6 | `test_volunteer_planning.py` |
| PATCH | `/turni/{id}/assegna`, `/completa`, `/annulla` | Assegnare un volontario, validare le ore, annullare | Coordinatore | UC6 | `test_volunteer_planning.py` |
| GET | `/volunteer/missions` | Turni aperti visti dal volontario | Volontario | UC10 | [volunteer-dashboard.md](volunteer-dashboard.md) |
| POST | `/volunteer/missions/{id}/booking` | Prenotare un turno scoperto | Volontario | UC10 | `test_missions.py` |
| GET | `/volunteer/bookings` | Le mie prenotazioni | Volontario | UC10 | `test_bookings.py` |
| POST | `/volunteer/bookings/{id}/cancel` | Disdire una prenotazione entro la scadenza | Volontario | UC11 | `test_bookings.py` |
| GET | `/volunteer/dashboard` | Riepilogo del volontario | Volontario | UC10 | [volunteer-dashboard.md](volunteer-dashboard.md) |

Rotte di supporto (account, profilo, notifiche, foto, back-office, spazio demo) sono descritte in [RBAC.md](RBAC.md), [profile-contract.md](profile-contract.md), [notifications.md](notifications.md) e [admin-back-office.md](admin-back-office.md). `/demo` risponde solo se `SOLID7_DEMO=1`.

**Differenze rispetto alla versione SAL 1 e motivo**
- `/turni/{id}/prenota` e `/turni/{id}/disdici` → `/volunteer/missions/{id}/booking` e `/volunteer/bookings/{id}/cancel`: le azioni del volontario agiscono solo sulla sessione corrente, mentre `/turni` resta lo spazio del coordinatore.
- `GET /giacenze` → giacenze incluse in `GET /punti-ritiro` (una sola lettura per la pagina Stocks e Points).
- `POST /beneficiari` → censimento dentro `POST /distribuzioni`, così un nucleo non esiste senza una distribuzione.
- Aggiunte rispetto ai 12 endpoint iniziali: accettazione, rifiuto, ricezione, rettifiche, annullamento e assegnazione turni (operazioni del task 19).

**Stati del ciclo di vita.** Donazione: `IN_ATTESA → ACCETTATA → (assegnata) → RITIRATA_STOCCATA → DISTRIBUITA`, oppure `RIFIUTATA` / `SCADUTA`. Turno: `SCOPERTO → COPERTO → COMPLETATO`, oppure `ANNULLATO`.

**Perimetro demo.** Tre ruoli operativi (donatore, volontario, coordinatore) con dati sintetici di `scripts/seed_demo.py`; l'amministratore resta fuori dallo spazio demo. Gli endpoint di Fase 2 (messaggi volontari, email donatori, note operatori, validazione AI / HITL) sono in §4 (`/comunicazioni`, 11 dicembre 2026) e descritti in [ai-messaggi.md](ai-messaggi.md). Responsabili per issue: vedere [SUIVI-ISSUES.md](SUIVI-ISSUES.md).

---|---|---|---|---|
| GET | `/kpi` | KPI di impatto e alert scorte (già definito al §3) | Coordinatore | UC1, UC2 |
| GET | `/giacenze` | Giacenze per punto di ritiro e stato scorte | Coordinatore | UC2 |
| POST | `/donazioni` | Inserire un'offerta di donazione | Donatore | UC8 |
| GET | `/donazioni` | Storico donazioni e kg salvati (filtro per donatore) | Donatore | UC9 |
| PATCH | `/donazioni/{id}/assegna` | Assegnare una donazione a un punto di ritiro | Coordinatore | UC3 |
| POST | `/beneficiari` | Censire un beneficiario anonimizzato | Coordinatore | UC5 |
| POST | `/distribuzioni` | Registrare una distribuzione e i pasti equivalenti | Coordinatore | UC4 |
| GET | `/turni` | Consultare i turni (filtro per stato e data) | Volontario, Coordinatore | UC10, UC6 |
| POST | `/turni` | Pianificare un nuovo turno | Coordinatore | UC6 |
| POST | `/turni/{id}/prenota` | Prenotare un turno scoperto | Volontario | UC10 |
| POST | `/turni/{id}/disdici` | Disdire un turno prenotato | Volontario | UC11 |
| PATCH | `/turni/{id}/completa` | Segnare un turno come completato (rendicontazione) | Coordinatore | UC6 |

Gli endpoint di Fase 2 (messaggi volontari, email donatori, note operatori, validazione AI / HITL) sono ora in §4 sotto `/comunicazioni`.

---

## 5. Decisioni e Limiti Noti (SAL 1)

### 5.1 Decisioni prese
- **SQLite** come database: semplice, file singolo, adatto a un MVP con pochi utenti concorrenti.
- **MVP prima, AI dopo**: 8 tabelle operative/anagrafiche ora, 3 tabelle NLP/AI in Fase 2.
- **Human-in-the-loop** su tutto ciò che estrae l'AI: nessun dato estratto entra nel flusso operativo senza validazione di un operatore.
- **Anonimizzazione** di beneficiari e volontari tramite identificativi non riconducibili alla persona.

### 5.2 Semplificazioni accettate nell'MVP
- **Autenticazione**: account con password (scrypt) e sessioni server di 8 ore; ruoli e permission verificati su ogni rotta ([RBAC.md](RBAC.md)).
- **Aggiornamento giacenze e stati**: `quantita_disponibile_kg`, `kg_in_scadenza_48h` e `stato_scorte` sono aggiornati dal backend quando una donazione diventa `RITIRATA_STOCCATA` o quando si registra una distribuzione. Non c'è FK diretta tra donazioni, giacenze e distribuzioni.
- **Sovrapposizione turni**: il vincolo `UNIQUE` blocca solo fasce orarie identiche; le sovrapposizioni parziali sono controllate dal backend.
- **Dati derivati** (`famiglie_assistite`, KPI aggregati): calcolati o aggiornati dal backend, non da trigger.
- **Pasti equivalenti**: nel dataset attuale `pasti_equivalenti = 2 × kg_distribuiti`, uguale per tutte le 7 categorie. Regola da validare con il cliente, in particolare per le categorie non alimentari (Prodotti Infanzia, Beni Prima Necessità).

### 5.3 Da rifinire in Fase 2
- Uniformare i valori di `deperibilita` ("Alta (Fresco)" e "Immediata" si sovrappongono).
- Aggiungere CHECK sui valori di `nlp_intent` anche in `email_donatori` e `note_operatori`.
- ~~Definire chi anonimizza i testi a runtime e come la pipeline AI scrive nel database~~ Deciso (11 dic.): il backend anonimizza prima di salvare e scrive da solo; tabelle `ai_analisi` e `ai_revisioni` (migrazione 18), vedi [ai-messaggi.md](ai-messaggi.md).
- Chiarire i canali esterni (Telegram, WhatsApp, SMS, email) nel diagramma C4.
- Framework frontend: Angular 22 con PrimeNG (deciso e in uso).

Per lo schema identità e profili, consultare il [dizionario profili e relazioni](profile-contract.md). I dati personali non fanno parte dei dataset analitici operativi.

### Migration 4 — identifiants numériques de la base applicative
Dans backend/demo.sqlite, les identifiants applicatifs et leurs références sont des INTEGER. profiles.created_by et updated_by référencent accounts.id. NULL indique un acteur système ou inconnu. user_roles.role_id et role_permissions.permission_id référencent les tables de catalogue. Les codes lisibles des rôles et permissions restent stables. Les API renvoient les identifiants sous forme de nombres JSON. Les jetons restent opaques et secrets, distincts des clés de ligne. Les anciens exports et jeux de données sources conservent leurs identifiants historiques.
