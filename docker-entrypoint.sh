#!/bin/sh
set -e
# Aplica as migrações versionadas antes de subir o app (migrate deploy é idempotente e não destrutivo).
npx prisma migrate deploy
exec "$@"
