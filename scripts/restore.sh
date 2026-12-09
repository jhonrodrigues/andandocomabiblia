#!/bin/sh
# Restaura um backup em um banco VAZIO ou de teste. Nunca aponte para o banco de produção em uso sem antes
# parar o app e confirmar que é isso mesmo que você quer. Usa --clean --if-exists (apaga os objetos do destino).
# Uso: TARGET_DATABASE_URL=postgresql://... sh scripts/restore.sh arquivo.dump
# Com Docker local: RESTORE_DOCKER_CONTAINER=acb-postgres RESTORE_DB_USER=acb RESTORE_DB_NAME=acb_restore sh scripts/restore.sh arquivo.dump
set -eu
FILE="${1:?informe o arquivo .dump}"
if [ -n "${RESTORE_DOCKER_CONTAINER:-}" ]; then
  docker exec -i "$RESTORE_DOCKER_CONTAINER" pg_restore -U "${RESTORE_DB_USER:?}" -d "${RESTORE_DB_NAME:?}" --clean --if-exists --no-owner < "$FILE"
else
  pg_restore -d "${TARGET_DATABASE_URL:?defina TARGET_DATABASE_URL}" --clean --if-exists --no-owner "$FILE"
fi
echo "Restauração concluída."
