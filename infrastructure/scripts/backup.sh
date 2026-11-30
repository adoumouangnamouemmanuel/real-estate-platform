#!/bin/sh
set -eu
umask 077
[ "$#" -eq 1 ] || { echo 'Usage: backup.sh NEW_BACKUP_PREFIX' >&2; exit 1; }
prefix=$1
for suffix in dump media.tar.gz counts media.sha256; do [ ! -e "$prefix.$suffix" ] || { echo 'Refusing to overwrite a backup.' >&2; exit 1; }; done
compose_file=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)/compose.yml
env_file=${COMPOSE_ENV_FILE:-$(dirname "$compose_file")/.env}
compose(){ docker compose --env-file "$env_file" -f "$compose_file" "$@"; }
# All application writers must be paused by the caller before this sequence.
compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$prefix.dump"
compose run --rm --no-deps --entrypoint tar api -czf - -C /data/uploads . > "$prefix.media.tar.gz"
compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" exec psql -qAt -F "|" -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$prefix.counts" <<'SQL'
SELECT format('SELECT %L,count(*) FROM %I.%I',schemaname||'.'||tablename,schemaname,tablename) FROM pg_tables WHERE schemaname NOT LIKE 'pg_%' AND schemaname <> 'information_schema' ORDER BY schemaname,tablename \gexec
SQL
compose run --rm --no-deps --entrypoint sh api -c 'cd /data/uploads && find . -type f -exec sha256sum {} \; | LC_ALL=C sort' > "$prefix.media.sha256"
echo 'Database, media, row-count and checksum manifests written. Restore-test before relying on them.'
