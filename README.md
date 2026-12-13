# Solid7
Progetto integrato WSA-DAI

[Project delivery checklist and page designs](docs/PROJECT-CHECKLIST.md) · [GitHub issue inventory](docs/SUIVI-ISSUES.md)

## Avvio con Docker (uso locale)

Serve solo [Docker Desktop](https://www.docker.com/products/docker-desktop/) avviato; non servono Python né Node.

```bash
docker compose up -d --build        # costruisce e avvia (la prima volta qualche minuto)
```

Il sito è su **http://localhost:7840** (raggiungibile solo da questo PC). L'API non ha porte proprie: il sito la inoltra su `/api`.

Dati di prova, una volta sola (il database vive nel volume `solid7_buby-data` e resta tra un avvio e l'altro):

```bash
docker compose exec api python -m scripts.seed_demo      # ~4 mesi di attività demo, account @bubby.test
docker compose exec api python -m scripts.seed_admin     # aggiunge admin@bubby.test (back office /admin)
docker compose exec api python -m scripts.seed_images    # foto profilo e copertine illustrate
```

Oppure, per usare i **dati puliti del team dati** (`data-ai-engine/processed_data`: 200 donazioni, 300 distribuzioni, 120 turni, 5 punti) al posto dei dati demo:

```bash
docker compose exec api python -m scripts.import_clean_data --db /data/clean.sqlite
DB_FILE=clean.sqlite docker compose up -d     # riavvia l'API su quel database
```

Senza Docker, da `backend/`: `python -m scripts.import_clean_data` crea `backend/clean.sqlite`; poi avviare l'API con `SOLID7_DB=clean.sqlite`.
Ogni donatore e volontario dei dati ha un account `@bubby.test` (es. `don.06@bubby.test`, `vol.105@bubby.test`), più `coordination@bubby.test` per tutti i punti.

Gli script chiedono la password comune degli account demo, oppure la leggono da `SEED_PASSWORD` nel file `.env`.
Con i dati caricati, la pagina `/demo` permette di entrare in un clic come donatore, volontario o coordinatore.

| Comando | Effetto |
|---|---|
| `docker compose ps` | stato dei servizi |
| `docker compose logs -f api` | log del backend |
| `docker compose up -d --build` | ricostruisce dopo una modifica al codice |
| `docker compose down` | ferma tutto, i dati restano |
| `docker compose down -v` | ferma e **cancella** il database di questo progetto |

Configurazione opzionale: copia `.env.example` in `.env` (porta, modalità demo, password demo).
Per sviluppare con ricaricamento automatico resta `start-dev.bat`. Dettagli e scelte: [docs/docker-plan.md](docs/docker-plan.md).
