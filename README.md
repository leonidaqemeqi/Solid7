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
docker compose exec api python seed_demo.py      # ~4 mesi di attività demo, account @bubby.test
docker compose exec api python seed_admin.py     # aggiunge admin@bubby.test (back office /admin)
docker compose exec api python seed_images.py    # foto profilo e copertine illustrate
```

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
