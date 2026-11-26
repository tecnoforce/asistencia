#!/bin/sh
set -e

echo "[entrypoint] Aplicando migraciones de PostgreSQL..."
./node_modules/.bin/prisma migrate deploy

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "[entrypoint] Ejecutando seed idempotente..."
  ./node_modules/.bin/tsx prisma/seed.ts
fi

echo "[entrypoint] Iniciando aplicación en el puerto ${PORT:-3000}..."
exec node server.js
