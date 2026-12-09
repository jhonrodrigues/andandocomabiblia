#!/bin/sh
# Backup lógico do PostgreSQL (formato custom, restaurável com pg_restore).
# Uso: DATABASE_URL=postgresql://... sh scripts/backup.sh [arquivo.dump]
# Com Docker local: BACKUP_DOCKER_CONTAINER=acb-postgres BACKUP_DB_USER=acb BACKUP_DB_NAME=acb sh scripts/backup.sh
set -eu
OUT="${1:-backup-$(date +%Y%m%d-%H%M%S).dump}"
if [ -n "${BACKUP_DOCKER_CONTAINER:-}" ]; then
  docker exec "$BACKUP_DOCKER_CONTAINER" pg_dump -U "${BACKUP_DB_USER:?}" -Fc "${BACKUP_DB_NAME:?}" > "$OUT"
else
  pg_dump "${DATABASE_URL:?defina DATABASE_URL}" -Fc > "$OUT"
fi
echo "Backup salvo em $OUT ($(wc -c < "$OUT") bytes). Guarde fora do servidor."
