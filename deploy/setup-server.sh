#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/crediruta"
DOMAIN="dccrediruta.dcasesoriaslatam.com"

echo "=== Desplegando CrediRuta en Netcup ($DOMAIN) ==="

if ! command -v docker >/dev/null 2>&1; then
  echo "Instalando Docker..."
  curl -fsSL https://get.docker.com | sh
fi

mkdir -p "$APP_DIR"
cd "$APP_DIR"

if [ -f "$APP_DIR/crediruta-deploy.tar.gz" ]; then
  echo "Extrayendo crediruta-deploy.tar.gz..."
  tar -xzf crediruta-deploy.tar.gz
fi

if [ ! -f "$APP_DIR/.env" ]; then
  SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')
  WEB_PORT=80
  if ss -tulpn 2>/dev/null | grep -q ':80 '; then
    WEB_PORT=8085
    echo "AVISO: El puerto 80 ya está en uso en este servidor. Se configurará WEB_PORT=8085."
  fi
  cat > "$APP_DIR/.env" <<EOF
JWT_SECRET=$SECRET
WEB_PORT=$WEB_PORT
EOF
  echo "Archivo .env generado (WEB_PORT=$WEB_PORT)."
fi

echo "Construyendo y levantando contenedores Docker..."
docker compose -f docker-compose.prod.yml up -d --build

echo "Inicializando datos base (si la BD está vacía)..."
sleep 4
docker exec crediruta-backend npx tsx prisma/seed.ts || true

source "$APP_DIR/.env"
echo ""
echo "=== ¡Despliegue completado! ==="
echo "Contenedores activos:"
docker ps --filter "name=crediruta" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo ""
if [ "${WEB_PORT:-80}" = "80" ]; then
  echo "Listo en: http://159.195.210.174 y https://$DOMAIN (al activar DNS en Cloudflare)."
else
  echo "CrediRuta está escuchando en el puerto local $WEB_PORT (http://127.0.0.1:$WEB_PORT)."
  echo "Agrega un proxy_pass en tu Nginx/Caddy/Traefik existente para $DOMAIN -> http://127.0.0.1:$WEB_PORT"
fi
