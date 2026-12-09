# Immagine del frontend Buby Solidale: build Angular + nginx.
# Contesto di build: radice del repository (stesso .dockerignore del backend).
#   docker build -f frontend/Dockerfile -t solid7-web .

# --- Fase 1: compilazione Angular ---
FROM node:22-slim AS build
WORKDIR /src

# Dipendenze prima del codice, così restano in cache se cambia solo il codice.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY frontend/ ./
RUN npx ng build --configuration production

# --- Fase 2: solo file statici serviti da nginx ---
FROM nginx:1.29-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist/buby-solidale/browser /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
    CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
