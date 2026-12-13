# Immagine del backend Buby Solidale (FastAPI + SQLite).
# Contesto di build: radice del repository, perché serve anche database/buby_solidale.sql.
#   docker build -f backend/Dockerfile -t solid7-api .
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    SOLID7_DB=/data/buby.sqlite

WORKDIR /app

# Dipendenze prima del codice, così restano in cache se cambia solo il codice.
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt

# app/core/config.py risolve lo schema come <radice>/database/buby_solidale.sql: manteniamo la stessa struttura.
COPY database/ database/
COPY data-ai-engine/processed_data/ data-ai-engine/processed_data/
COPY backend/ backend/

# Utente non-root proprietario della cartella dati (montata come volume).
RUN useradd --system --uid 10001 --no-create-home buby \
    && mkdir -p /data \
    && chown buby /data
USER buby

WORKDIR /app/backend
EXPOSE 8000
VOLUME ["/data"]

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
