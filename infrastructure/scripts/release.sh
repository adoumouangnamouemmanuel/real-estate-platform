#!/bin/sh
set -eu
[ "$#" -eq 2 ] || { echo 'Usage: release.sh IMAGE_TAG ENV_FILE' >&2; exit 1; }
case "$1" in *[!a-zA-Z0-9._-]*|'') echo 'Invalid image tag.' >&2; exit 1;; esac
export IMAGE_TAG=$1
export COMPOSE_ENV_FILE=$2
[ -f "$COMPOSE_ENV_FILE" ] || { echo 'Environment file not found.' >&2; exit 1; }
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
compose(){ docker compose --env-file "$COMPOSE_ENV_FILE" -f "$root/compose.yml" "$@"; }
compose config --quiet
compose build
compose up -d --wait db
# A maintenance window is intentional: freeze application writes for a matching DB/media backup.
compose stop api
mkdir -p "$root/backups"
prefix="$root/backups/$(date -u +%Y%m%dT%H%M%SZ)-$IMAGE_TAG"
sh "$root/scripts/backup.sh" "$prefix"
sh "$root/scripts/restore-test.sh" "$prefix.dump" "$prefix.media.tar.gz"
# Never force-reset a database or rewrite migration history.
compose run --rm migrate
compose run --rm -e NODE_ENV=production migrate npm --prefix ../database/full-database-design run seed
compose exec -T db sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /scripts/grants.sql'
compose up -d --wait api web proxy
echo 'Release containers are healthy. Run public smoke checks before ending maintenance.'
