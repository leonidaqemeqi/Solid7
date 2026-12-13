# Anti-spreco: definizioni, metodo e risultati

Obiettivo della commessa (caso 2): *prevedere fabbisogni ed eccedenze per ridurre gli sprechi*.
Questo documento fissa le definizioni comuni ai due team. Il backend le applica in
`backend/app/logistics/forecast.py` (`GET /api/v1/anti-gaspillage`). Lo script `analisi_sprechi.py` le
calcola sui dati puliti e scrive i risultati in `processed_data/report_sprechi.md`.

Stato: **bozza da confermare** con il team dati e con il docente.

## Definizioni

| Termine | Definizione | Unità |
|---|---|---|
| Data di riferimento | Il giorno da cui parte la previsione. È oggi; se negli ultimi 28 giorni non c'è nessuna distribuzione (dati storici), è l'ultimo giorno con una distribuzione | data |
| Fabbisogno giornaliero | Kg distribuiti in media al giorno negli ultimi 28 giorni, per punto e categoria | kg/giorno |
| Previsione | Fabbisogno giornaliero, per ognuno dei giorni dell'orizzonte (7 di default) | kg/giorno |
| Fattore del giorno della settimana *(opzionale)* | `1 + peso × (media di quel giorno ÷ fabbisogno − 1)`. Oggi peso 0: nel backtest la media semplice sbaglia meno (report, §5) | numero |
| Lotto in giacenza | Parte della giacenza attribuita a una donazione ritirata. La merce esce in ordine FIFO, quindi in giacenza restano le donazioni ritirate più di recente, fino al totale della giacenza. Ogni lotto ha la data di scadenza della sua donazione | kg |
| Kg a rischio (eccedenza) | Kg di un lotto ancora presenti alla sua data di scadenza, servendo ogni giorno la previsione dal lotto che scade prima (FEFO) | kg |
| Kg già scaduti | Kg di lotti con scadenza uguale o precedente alla data di riferimento: andrebbero registrati come scarto | kg |
| Carenza prevista | Kg della previsione che la giacenza non riesce a coprire nell'orizzonte | kg |
| Giorni di copertura | Giacenza ÷ fabbisogno giornaliero (vuoto se il fabbisogno è zero) | giorni |
| Kg sprecati *(fase 3)* | Rettifiche con motivo `perime` + donazioni scadute senza ritiro | kg |
| Tasso di spreco *(fase 3)* | Kg sprecati ÷ kg ritirati nel periodo | % |
| Kg salvati *(fase 2)* | Kg a rischio trasferiti o distribuiti prima della scadenza | kg |

## Perché questo metodo

- **Scelto con un backtest.** Su 2 940 previsioni (12 date di riferimento × 35 serie punto×categoria × 7 giorni)
  la media dei 28 giorni ha l'errore più basso (MAE 2,53 kg/giorno), davanti alla media con il giorno della
  settimana (2,60) e alla previsione ingenua "come la settimana prima" (2,73). Rifare il backtest quando lo storico cresce.
- **Spiegabile.** Una media si spiega in una riga a un coordinatore, e con circa 6 settimane di storico un modello
  più complesso non avrebbe dati per imparare.
- **FIFO per la giacenza, FEFO per la previsione.** La giacenza registra solo un totale per punto e categoria.
  Le date di scadenza stanno sulle donazioni, quindi la giacenza si ricostruisce con le ultime entrate.
  Per la previsione si assume che il punto dia prima ciò che scade prima, la regola che vogliamo suggerire.
- **Uso responsabile.** La previsione aiuta a decidere e non decide: il coordinatore sceglie cosa fare.
  Si usano solo quantità, date e categorie, nessun dato personale.

## Tendenze dei prossimi mesi (modello appreso)

`backend/app/logistics/trends.py`, `GET /api/v1/anti-gaspillage/tendenze?mesi&categoria`, grafici nella pagina Anti-gaspillage.

- Due serie giornaliere per categoria (o tutte): **fabbisogno** = kg distribuiti, **apporti** = kg ritirati (donazioni accettate).
- Due modelli candidati per serie: **Holt con trend smorzato** (livello + trend che si attenua; parametri α, β, φ
  appresi minimizzando l'errore a un passo sullo storico) e **media degli ultimi 28 giorni**.
- **Scelta automatica.** Si impara sullo storico meno gli ultimi 14 giorni, si prevedono quei 14 giorni e si tiene
  il modello con l'errore assoluto medio più basso; poi lo si riallena su tutto lo storico.
- **Fourchette all'80 %** sul totale di ogni settimana e mese. Per Holt si usa la varianza esatta del modello ETS(A,Ad,N),
  con gli errori dei giorni dello stesso periodo correlati. Per la media si sommano il rumore giornaliero e l'errore della
  media stimata, comune a tutti i giorni. La fourchette si allarga con l'orizzonte.
- **Eccedenza prevista** del mese = apporti previsti − fabbisogno previsto: positiva = merce da riorientare o collette
  da frenare; negativa = donatori da sollecitare.

Sui dati puliti (46 giorni): per il fabbisogno totale vince la media (errore 14,6 kg/giorno contro 16,5);
per gli apporti totali vince Holt, di poco (281 contro 287), con un trend in calo e una fourchette molto larga.
Con 6 settimane di storico **non si può apprendere nessuna stagionalità mensile o annuale**: va letta la fourchette,
non il numero centrale. Con più mesi di dati si potrà aggiungere la stagionalità (Holt-Winters).

## Limiti noti

- I dati puliti finiscono il 12 novembre 2026: l'app parte da quella data e lo segnala ("dati storici").
- La giacenza (`giacenze_clean.csv`) e le donazioni ritirate non quadrano (vedi il report): la ricostruzione dei lotti
  usa la giacenza come verità e le donazioni solo per le date di scadenza.
- Le note degli operatori (es. famiglie numerose) non sono ancora usate nella previsione (attività B3, opzionale).
