# Piano di containerizzazione (Docker)

Branch di lavoro: `migration-container`. Obiettivo: avviare Buby Solidale **in locale** con un solo comando (`docker compose up`), senza installare Python o Node sul PC.
Lo sviluppo quotidiano con ricaricamento automatico resta su `start-dev.bat`; Docker serve per provare e mostrare l'app.

## Analisi del progetto

| Parte | Tecnologia | Note per Docker |
|---|---|---|
| `backend/` | Python, FastAPI + uvicorn | Dipendenze: solo `fastapi` e `uvicorn` (resto stdlib). Legge `../database/buby_solidale.sql` all'avvio, quindi l'immagine deve contenere anche `database/`. |
| `frontend/` | Angular 22, PrimeNG, Tailwind 4 | `ng build` produce file statici in `dist/buby-solidale/browser`. Chiama sempre `/api/...` (nessun URL fisso). |
| `database/` | SQLite | Il file DB è indicato da `SOLID7_DB`; se vuoto, lo schema viene creato all'avvio. |
| `data-ai-engine/` | Notebook e script di pulizia | Non serve a runtime: escluso dalle immagini. |

Variabili d'ambiente realmente lette dal codice (verificato con ricerca nel sorgente):

| Variabile | Uso |
|---|---|
| `SOLID7_DB` | Percorso del database SQLite |
| `SOLID7_DEMO` | `1` attiva la pagina `/demo` (accesso in un clic agli account finti `@bubby.test`). Solo per uso locale. |
| `SOLID7_SECURE_COOKIE` | `1` forza il cookie `Secure` (solo dietro HTTPS; in locale resta vuoto) |
| `SEED_PASSWORD` | Password comune degli account demo creati da `scripts/seed_demo.py` / `scripts/seed_admin.py` |

`AI_API_KEY` e `DATABASE_URL` presenti nel vecchio `.env.example` non sono usate da nessuna parte.

Verifiche fatte prima di iniziare (9 dicembre 2026): backend avviato su DB vuoto, `/health` = ok, test `test_donations test_demo_access test_public_site` 9/9 OK; `npm ci` + `ng build` OK (solo avvisi di budget CSS).

## Architettura

```
browser ──► 127.0.0.1:7840  [web: nginx]
                ├─ /        → file Angular compilati (fallback a index.html)
                └─ /api/*   → [api: uvicorn :8000] ──► volume solid7_buby-data (/data/buby.sqlite)
```

- Sito e API sullo **stesso indirizzo**: niente CORS, il cookie di sessione (`path=/api`) funziona senza modifiche al codice.
- Solo la porta del sito è pubblicata, e solo su `127.0.0.1` (non visibile dalla rete).

## Convivenza con altri progetti Docker

Sul PC girano container di altri progetti (es. `skillbuy_pro` su porte 80, 8000, 8081). Regole:

- Nome progetto compose fisso: `solid7` → container, rete e volume hanno prefisso `solid7`.
- Porta pubblicata: **7840** (modificabile con `WEB_PORT` nel `.env`; scelta lontana da 80, 8000, 8080, 8081 usate o tipiche di altri progetti).
- Mai usare comandi globali (`docker system prune`, `docker stop $(docker ps -q)`, `docker volume prune`...). Solo `docker compose` dentro questa cartella.

## Fasi

### Fase 1 – Immagine backend
- [x] `backend/Dockerfile`: `python:3.13-slim`, contesto di build = radice del repo.
- [x] Copia `backend/` e `database/`, installa `requirements.txt`, utente non-root.
- [x] `SOLID7_DB=/data/buby.sqlite`, avvio `uvicorn app.main:app --host 0.0.0.0 --port 8000`, healthcheck su `/health`.
- [x] `.dockerignore` anticipato dalla fase 4 (serve per non inviare `node_modules` al build).
- Verifica (9 dic): immagine `solid7-api` 201 MB; avvio isolato senza porte pubblicate → stato *healthy*, `/health` = ok, `/docs` = 200, utente `buby` (uid 10001), DB creato in `/data/buby.sqlite` (446 KB). Container di test rimosso; container `skillbuy_pro` intatti.

### Fase 2 – Immagine frontend
- [x] `frontend/Dockerfile` multi-stage: `node:22-slim` (`npm ci` + `ng build`) → `nginx:1.29-alpine` con i soli file statici.
- [x] `frontend/nginx.conf`: fallback SPA verso `index.html`, proxy `/api/` → `api:8000`, cache lunga per i file con hash, `index.html` senza cache, upload fino a 5 MB (le copertine arrivano a 1 MB, limite nginx predefinito = 1 MB).
- Verifica (9 dic): immagine `solid7-web` 116 MB, build in ~3 min (solo avvisi di budget già noti). Avvio isolato: `nginx -t` OK, *healthy*; `/`, `/demo`, `/admin` e rotte inesistenti → 200 con l'app Angular; `main-*.js` → `Cache-Control: public, immutable`; `/api/...` → 502 atteso (backend non presente nel test: il proxy è attivo). Container di test rimosso; `skillbuy_pro` intatto.

### Fase 3 – docker-compose
- [x] `docker-compose.yml` nella radice: servizi `api` e `web`, volume `buby-data`, porta `127.0.0.1:${WEB_PORT:-7840}:80`.
- [x] `web` parte quando `api` è sano (healthcheck).
- [x] Variabili da `.env` (opzionale), `SOLID7_DEMO=1` di default.
- Verifica (9 dic): `docker compose config` OK; `docker compose up -d --build` → `solid7-api-1` e `solid7-web-1` *healthy*. Da host su http://localhost:7840: `/` e `/demo` → 200 HTML, `/api/v1/demo` → 200 JSON `{"enabled":true,"roles":[]}` (ruoli vuoti: database ancora senza dati demo, si popolano in fase 5). `skillbuy_pro` intatto.

### Fase 4 – File di contorno
- [x] `.dockerignore` (esclude `node_modules`, `dist`, `.venv`, database locali, `.git`, `data-ai-engine`) — fatto in fase 1.
- [x] `.env.example` aggiornato con le variabili reali (`WEB_PORT`, `SOLID7_DEMO`, `SOLID7_SECURE_COOKIE`, `SEED_PASSWORD`, `SOLID7_DB` commentata); rimosse `AI_API_KEY` e `DATABASE_URL`, non lette dal codice.
- [x] Sezione "Avvio con Docker" nel `README.md`.
- Verifica (9 dic): `docker compose --env-file .env.example config` → porta 7840 su 127.0.0.1, `SOLID7_DEMO=1`; con un file di prova `WEB_PORT=7999` / `SOLID7_DEMO=0` i valori cambiano di conseguenza.

### Fase 5 – Prove end-to-end
- [x] Entrambe le immagini si costruiscono senza errori.
- [x] `api` risulta *healthy*, http://localhost:7840 mostra il sito.
- [x] Ricaricando una rotta interna (`/demo`, `/admin`) non si ottiene 404.
- [x] `/api/...` dal sito risponde il backend.
- [x] `scripts/seed_demo.py`, `scripts/seed_admin.py`, `scripts/seed_images.py` nel container (30 account + admin, 338 donazioni, 1 232 distribuzioni, 799 turni, 31 foto). Login via http://localhost:7840/api/v1/auth/login con admin, donatore e coordinatore → 200 e `/me` corretto (cookie attraverso nginx); password errata → 401; `/api/v1/demo` elenca i ruoli.
- [x] Dopo `docker compose restart` i dati sono ancora presenti (31 account, 338 donazioni).
- [x] Test del backend nel container: 34 test (16 moduli) OK.
- [x] I container di altri progetti risultano intatti; immagini di prova `:test` rimosse.

## Nota sui dati

Il database non è nel repository (`*.sqlite` in `.gitignore`), e nemmeno `.env`: un clone parte sempre da un database vuoto.
I dati demo si rigenerano con `scripts/seed_demo.py`, che è deterministico (`random.Random(2026)`): stessi nomi, account e quantità su ogni PC; cambiano solo le date, calcolate rispetto a oggi.
Il codice non legge alcun file `.env` (nessun `dotenv`): con Docker lo legge `docker compose`, senza Docker le variabili vanno impostate nel terminale.
Per usare esattamente il database di un compagno serve il suo file `backend/demo.sqlite`, non il `.env`.

### Importare un database esistente nel container

Dalla cartella `Solid7`, con il file `demo.sqlite` fuori dal repository (es. `..\demo.sqlite`):

```bash
docker compose cp api:/data/buby.sqlite ../backup-db/backup.sqlite   # 1. backup del DB attuale
docker compose stop web api                                           # 2. ferma i servizi
docker compose cp ../demo.sqlite api:/data/buby.sqlite                # 3. copia il nuovo DB nel volume
docker compose run --rm --no-deps --user root --entrypoint sh api \
  -c 'rm -f /data/buby.sqlite-journal; chown buby:buby /data/buby.sqlite'  # 4. permessi per l'utente del container
docker compose up -d                                                  # 5. riavvia (le migrazioni mancanti si applicano da sole)
```

Il passo 4 serve perché `docker compose cp` crea il file come `root` e il backend (utente `buby`) non potrebbe scriverci.
Verificato il 9 dic con il database del team: 41 account, 345 donazioni, integrità OK, login funzionante.

## Comandi (riferimento)

```bash
docker compose up -d --build                     # costruisce e avvia
docker compose ps                                # stato dei servizi
docker compose logs -f api                       # log del backend
docker compose exec api python -m scripts.seed_demo      # dati demo (una volta)
docker compose exec api python -m scripts.seed_admin     # account admin demo
docker compose down                              # ferma (i dati restano nel volume)
docker compose down -v                           # ferma e cancella il database di questo progetto
```

## Avanzamento

Ogni fase viene spuntata qui con l'esito della verifica.
