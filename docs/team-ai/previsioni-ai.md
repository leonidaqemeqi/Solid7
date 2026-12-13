# Previsioni AI anti-spreco – report per il team AI

12 dicembre 2026 · versione modificabile: [doc condiviso](https://claude.ai/artifact/CKmVLQR3TK1hxbAoXSbBqA)

## In breve

La piattaforma fa due previsioni per ridurre lo spreco:
- il **fabbisogno a 7 giorni** di ogni punto di ritiro, con i kg che scadranno prima di essere distribuiti;
- le **tendenze dei prossimi mesi** (fabbisogno contro apporti).

Oggi entrambe sono modelli statistici semplici, scelti con un backtest. Con circa 6 settimane di dati puliti, un modello più complesso non batteva la media.

- **Funziona e si spiega**:
  - media di 28 giorni + ordine FEFO per il rischio;
  - Holt smorzato solo se batte la media sugli ultimi 14 giorni.
- **Precisione modesta**: errore medio 2,53 kg/giorno per punto×categoria. Serve a ordinare le priorità, non a promettere quantità.
- **Priorità per il team AI**:
  - misurare di nuovo con lo storico che cresce;
  - aggiungere la stagionalità settimanale e annuale;
  - usare le note degli operatori;
  - risolvere la non quadratura tra donazioni e giacenze.

## Cosa prevediamo e dove si vede

Le previsioni compaiono nella pagina **Anti-gaspillage** del coordinatore (permesso `waste.read`). Aiutano a decidere e non decidono: il coordinatore sceglie cosa fare.

| Previsione | Domanda a cui risponde | Endpoint | Codice |
| --- | --- | --- | --- |
| Fabbisogno e kg a rischio | Quanti kg servono nei prossimi 1–28 giorni (default 7) per punto e categoria? Quali lotti scadranno prima di uscire? Dove manca merce? | `GET /api/v1/anti-gaspillage?orizzonte&punto&data` | `backend/app/logistics/forecast.py` |
| Tendenze mensili | Quanto distribuiremo e quanto riceveremo nei prossimi 1–6 mesi? Ci sarà eccedenza o carenza? | `GET /api/v1/anti-gaspillage/tendenze?mesi&categoria&data` | `backend/app/logistics/trends.py` |

Le soglie di stato della giacenza (CARENZA, OTTIMALE, RISCHIO_SPRECO) e le notifiche `stock_changed` ai coordinatori sono regole fisse, non previsioni.

## Dati in ingresso

Le previsioni usano solo quantità, date, categorie e punti: nessun dato personale.

| Tabella SQLite | Colonne usate | A cosa serve |
| --- | --- | --- |
| `distribuzioni` | `id_punto`, `categoria`, `data_distribuzione`, `kg_distribuiti` | Fabbisogno storico (la serie da prevedere) |
| `giacenze` | `id_punto`, `categoria`, `quantita_disponibile_kg` | Giacenza attuale, un totale per punto e categoria |
| `donazioni` | `id_punto`, `categoria`, `quantita_kg`, `data_scadenza`, `stato` | Date di scadenza dei lotti (solo stato `RITIRATA_STOCCATA`) e apporti |
| `donazioni_accettate` | `accettata_il` | Data di entrata del lotto e data degli apporti |
| `audit_logs` | `action='donation.collect'`, `occurred_at` | Data di ritiro effettiva, se c'è |

**Storico disponibile**

- Dati puliti del cliente (`data-ai-engine/processed_data/`): dal 28 settembre al 12 novembre 2026, 46 giorni, 300 distribuzioni, 2 467,3 kg, 5 punti, 7 categorie.
- Database demo (`backend/demo.sqlite`, dati sintetici, non nel repository): 124 giorni fino al 12 dicembre 2026.
- Se negli ultimi 28 giorni non c'è nessuna distribuzione, la previsione parte dall'ultimo giorno con dati. La risposta lo segnala con `dati_storici: true`.

## Modello 1: fabbisogno a 7 giorni e kg a rischio

Per ogni coppia punto×categoria il modello prevede il fabbisogno giornaliero e simula come la giacenza verrà consumata. Ogni passo è una funzione in `forecast.py`.

1. **Fabbisogno** (`need_model`). Media dei kg distribuiti negli ultimi 28 giorni, giorni senza distribuzione inclusi (valgono 0).
2. **Fattore del giorno della settimana** (opzionale). Peso `WEEKDAY_WEIGHT = 0`: nel backtest la media semplice sbagliava meno.
3. **Previsione** (`forecast`). Lo stesso valore per ognuno dei giorni dell'orizzonte.
4. **Lotti in giacenza** (`stock_lots`).
   - La giacenza è solo un totale. La merce esce in ordine FIFO, quindi in giacenza restano le donazioni ritirate più di recente, fino al totale.
   - Ogni lotto prende la scadenza della sua donazione; la parte non coperta da una donazione resta senza data.
5. **Simulazione FEFO** (`project`). Giorno per giorno il fabbisogno si serve dal lotto che scade prima.
   - Ciò che resta di un lotto alla sua scadenza è **a rischio**.
   - Un lotto già scaduto alla data di riferimento è **scaduto**.
   - Il fabbisogno non coperto è **carenza prevista**.

Formula del fabbisogno, per il giorno d nell'orizzonte:

```latex
\hat{y}_d = \bar{y}_{28} \cdot \left(1 + w\left(\frac{\bar{y}_{\mathrm{dow}(d)}}{\bar{y}_{28}} - 1\right)\right), \qquad w = 0
```

**Uscite per punto×categoria**: `fabbisogno_giornaliero`, `fabbisogno_orizzonte`, `giorni_copertura` (giacenza ÷ fabbisogno), `kg_a_rischio`, `kg_scaduti`, `carenza_prevista_kg`, `previsione` giorno per giorno.

In più c'è la lista `lotti_a_rischio`, ordinata per data: prima ciò che si può ancora salvare.

## Modello 2: tendenze dei prossimi mesi

Per due serie giornaliere, per tutta la rete o per una categoria, il sistema sceglie da solo tra due modelli. Le serie sono:
- il **fabbisogno**: kg distribuiti;
- gli **apporti**: kg delle donazioni accettate e non scadute, alla data di accettazione.

- **Candidati**:
  - Holt con trend smorzato, ETS(A,Ad,N);
  - la media degli ultimi 28 giorni.

  I parametri di Holt si cercano su una griglia (α 0,05–0,50; β 0–0,2; φ 0,8–0,98), minimizzando l'errore quadratico a un passo.
- **Scelta** (`learn`):
  - si allena sullo storico meno gli ultimi 14 giorni, si prevedono quei 14 giorni, e vince il MAE più basso;
  - il vincitore si riallena su tutto lo storico;
  - con meno di 28 giorni di storico si usa sempre la media.
- **Fourchette all'80 %** sul totale di ogni settimana e mese (z = 1,2816):
  - per Holt, la varianza esatta di ETS(A,Ad,N), con gli errori dei giorni dello stesso periodo correlati;
  - per la media, rumore giornaliero più errore della media stimata.
- **Eccedenza** del mese = apporti previsti − fabbisogno previsto.
  - Positiva: merce da riorientare o raccolte da frenare.
  - Negativa: donatori da sollecitare.

La risposta dell'API riporta il modello scelto e i due MAE in `metodo`, così il team può controllare la scelta.

## Risultati misurati

Sui dati puliti la media di 28 giorni è il modello più preciso. L'errore resta però alto rispetto ai volumi, perché le serie per punto×categoria sono piccole e irregolari. Il backtest è stato rieseguito il 12 dicembre 2026 e dà gli stessi numeri.

**Backtest del fabbisogno a 7 giorni** (`data-ai-engine/analisi_sprechi.py`):
- ogni giorno dal 25 ottobre al 5 novembre 2026, previsione dei 7 giorni seguenti;
- 2 940 previsioni su 35 serie punto×categoria;
- errori in kg/giorno.

| Modello | MAE punto×categoria | Bias | MAE categoria (rete) | Bias |
| --- | --- | --- | --- | --- |
| Media 28 giorni (usata dall'app) | 2,53 | 0,01 | 6,36 | 0,04 |
| Media 28 giorni × giorno della settimana | 2,60 | 0,01 | 6,87 | 0,04 |
| Ingenuo (come la settimana prima) | 2,73 | −0,08 | 9,15 | −0,40 |

Per confronto, la rete distribuisce in media circa 54 kg al giorno (2 467,3 kg in 46 giorni).

**Scelta del modello delle tendenze** (MAE sugli ultimi 14 giorni, kg/giorno, tutta la rete):

| Dati | Serie | Holt | Media | Scelto |
| --- | --- | --- | --- | --- |
| Dati puliti (46 giorni) | Fabbisogno | 16,5 | 14,6 | Media |
| Dati puliti (46 giorni) | Apporti | 281 | 287 | Holt |
| Demo (124 giorni) | Fabbisogno | 19,63 | 19,25 | Media |
| Demo (124 giorni) | Apporti | 34,66 | 34,59 | Media |

I due modelli sono quasi pari: con questo storico Holt non trova un trend affidabile.

**Uscita attuale sul database demo** (riferimento 12 dicembre 2026, orizzonte 7 giorni):
- giacenza 3 397,4 kg;
- 20,4 kg a rischio in 1 punto;
- 107,8 kg di carenza prevista;
- 1 446,5 kg già oltre la data di scadenza ma non registrati come scarto.

## Limiti e problemi noti

Il limite principale è lo storico: 46 giorni di dati reali non permettono di apprendere stagionalità mensili o annuali.

| Problema | Effetto sulla previsione | Dove si vede |
| --- | --- | --- |
| Storico corto (46 giorni puliti) | Nessuna stagionalità mensile o annuale; fourchette molto larghe sugli apporti | `anti_spreco.md`, report §5 |
| Donazioni e giacenze non quadrano: 26 105,3 kg ritirati − 2 467,3 kg distribuiti = 23 638,0 kg attesi, ma le giacenze sommano 6 247,5 kg | I lotti si ricostruiscono usando la giacenza come verità; le date di scadenza dei lotti sono una stima | `report_sprechi.md` §4 |
| La giacenza è un solo totale per punto e categoria, senza lotti | FIFO e FEFO sono ipotesi, non movimenti registrati | `stock_lots` |
| Merce scaduta non registrata come scarto (1 446,5 kg nel demo) | Gonfia la giacenza e i giorni di copertura | Campo `kg_scaduti` dell'API anti-spreco |
| Serie punto×categoria con molti giorni a zero | Una media su 28 giorni reagisce lentamente ai cambi | Backtest |
| Note degli operatori (es. famiglie numerose) non usate | Il fabbisogno ignora eventi annunciati | Attività B3, opzionale |
| Nessun monitoraggio in produzione dell'errore | Non sappiamo se il modello peggiora nel tempo | – |

## Lavoro proposto per il team AI

Ogni modello nuovo entra nell'app solo se batte la media di 28 giorni nello stesso backtest. È la regola già seguita per scegliere il modello attuale.

| # | Lavoro | Criterio di accettazione | Priorità |
| --- | --- | --- | --- |
| 1 | Rendere il backtest uno strumento ripetibile su qualsiasi database (oggi legge solo i CSV puliti) e aggiungere la scala MASE | Uno script con `--db`, stesso output di `report_sprechi.md`, e un test | Alta |
| 2 | Rieseguire il backtest ogni mese con lo storico che cresce e aggiornare `WEEKDAY_WEIGHT` se conviene | Report datato in `processed_data/`; peso cambiato solo se il MAE scende | Alta |
| 3 | Gestire le serie con molti zeri (es. Croston o SBA) per punto×categoria | MAE e bias migliori della media sulle serie con più del 50 % di giorni a zero | Media |
| 4 | Stagionalità settimanale e, dopo 12 mesi di dati, annuale (Holt-Winters o ETS stagionale) | Vince la scelta automatica di `learn` su almeno una serie; fourchette tarate (copertura reale 75–85 %) | Media |
| 5 | Usare le note degli operatori (famiglie numerose, eventi) come correzione del fabbisogno | Le note già estratte dal motore messaggi alzano la previsione nei giorni giusti; spiegazione visibile al coordinatore | Media |
| 6 | Verificare la copertura delle fourchette all'80 % | Quota di valori reali dentro la fourchette misurata nel backtest | Media |
| 7 | Quadrare donazioni e giacenze con il team dati, e proporre lotti veri in giacenza | Differenza spiegata nel report qualità; proposta di schema discussa con il backend | Media |
| 8 | Monitorare l'errore in produzione | Errore della previsione di ieri contro i kg distribuiti, salvato ogni giorno e mostrato al coordinatore | Bassa |

## Come lavorare sul codice

Il team AI può lavorare in `data-ai-engine/` senza toccare l'app. Un modello passa nel backend solo dopo il backtest.

| File | Cosa contiene |
| --- | --- |
| `backend/app/logistics/forecast.py` | Modello 1, endpoint `/api/v1/anti-gaspillage` |
| `backend/app/logistics/trends.py` | Modello 2, endpoint `/api/v1/anti-gaspillage/tendenze` |
| `data-ai-engine/analisi_sprechi.py` | Backtest e report degli sprechi sui dati puliti |
| `data-ai-engine/anti_spreco.md` | Definizioni comuni (fabbisogno, kg a rischio, carenza…) |
| `data-ai-engine/processed_data/` | Dati puliti, `data_dictionary.md`, `report_sprechi.md` |
| `data-ai-engine/PuliziaDatiBuby_v3.ipynb` | Pulizia dei dati grezzi |

**Comandi** (dalla cartella del progetto, Windows):

```powershell
backend\.venv\Scripts\python.exe data-ai-engine\analisi_sprechi.py
```

```powershell
cd backend; $env:SOLID7_DB="demo.sqlite"; $env:SOLID7_DEMO="1"; .venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

```powershell
cd backend; .venv\Scripts\python.exe -m unittest discover -s tests -t .
```

**Regole da rispettare**

- Il contratto JSON degli endpoint resta uguale (nomi dei campi in italiano, kg arrotondati a 0,1): la pagina del coordinatore li legge così.
- Oggi i modelli usano solo la libreria standard di Python. Una dipendenza nuova (es. `statsmodels`) va aggiunta a `backend/requirements.txt` e discussa.
- Nessun dato personale nei modelli; ogni modello resta spiegabile in una riga al coordinatore.
- Ogni cambio di metodo aggiorna `anti_spreco.md` e il report del backtest.

## L'altra AI: estrazione dai messaggi

Il secondo componente AI non prevede: legge e-mail dei donatori, messaggi dei volontari e note degli operatori.
- Prima toglie i dati personali, poi estrae intento, categorie, kg, date, punti e urgenza.
- È un motore a regole (`regole-it-1.0`, in `backend/app/ai/`).
- Il coordinatore rivede ogni proposta nella pagina «Messaggi e IA» prima che diventi un'azione.

- Sul set di test (18 messaggi sintetici): 100 % dei dati personali oscurati, 94 % dei campi corretti, 83 % dei messaggi con tutti i campi giusti.
- Dalla chat interna arrivano all'AI solo i messaggi di lavoro (intento diverso da ALTRO), oppure quelli inviati a mano con «Analizza con AI».
- Dettagli: `docs/ai-messaggi.md`, `data-ai-engine/processed_data/report_estrazione.md`, valutazione con `data-ai-engine/valuta_estrazione.py`.

Il collegamento con le previsioni è il lavoro n. 5: le note già estratte (famiglie, kg, date) possono correggere il fabbisogno.
