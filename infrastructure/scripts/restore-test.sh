#!/bin/sh
set -eu
[ "$#" -eq 2 ] || { echo 'Usage: restore-test.sh DATABASE.dump MEDIA.tar.gz' >&2; exit 1; }
expected_counts=${1%.dump}.counts
expected_media=${2%.media.tar.gz}.media.sha256
for file in "$1" "$2" "$expected_counts" "$expected_media"; do [ -f "$file" ] || { echo 'Backup and both verification manifests are required.' >&2; exit 1; }; done
# Never restore over an existing database; the disposable container exposes no host port.
name=lumavok-restore-$$
created=0
counts_file=
cleanup(){ if [ "$created" -eq 1 ]; then docker rm -f -v "$name" >/dev/null; fi; if [ -n "$counts_file" ]; then rm -f "$counts_file"; fi; }
trap cleanup EXIT HUP INT TERM
if docker inspect "$name" >/dev/null 2>&1; then echo 'Restore container already exists; refusing reuse.' >&2; exit 1; fi
docker run -d --name "$name" -e POSTGRES_USER=restore_test -e POSTGRES_PASSWORD=synthetic-restore-only -e POSTGRES_DB=lumavok_restore_test postgres:16 >/dev/null
created=1
attempt=0
# Initialization temporarily accepts socket connections before restarting PostgreSQL.
# TCP readiness waits for the final server rather than that temporary instance.
until docker exec "$name" pg_isready -h 127.0.0.1 -U restore_test -d lumavok_restore_test >/dev/null; do attempt=$((attempt+1)); [ "$attempt" -lt 30 ] || exit 1; sleep 1; done
docker exec -i "$name" pg_restore -U restore_test -d lumavok_restore_test --exit-on-error --no-owner --no-privileges < "$1"
# Reject archive entries that could escape the isolated extraction directory.
if tar -tzf "$2" | grep -E '(^/|(^|/)\.\.(/|$))' >/dev/null; then echo 'Unsafe media archive.' >&2; exit 1; fi
docker exec "$name" mkdir /tmp/restored-media
docker exec -i "$name" tar -xzf - -C /tmp/restored-media < "$2"
counts_file=$(mktemp)
docker exec -i "$name" psql -qAt -F '|' -U restore_test -d lumavok_restore_test -v ON_ERROR_STOP=1 > "$counts_file" <<'SQL'
SELECT format('SELECT %L,count(*) FROM %I.%I',schemaname||'.'||tablename,schemaname,tablename) FROM pg_tables WHERE schemaname NOT LIKE 'pg_%' AND schemaname <> 'information_schema' ORDER BY schemaname,tablename \gexec
SQL
cmp -s "$expected_counts" "$counts_file" || { echo 'Restored row counts differ from the backup manifest.' >&2; exit 1; }
docker exec "$name" sh -c 'cd /tmp/restored-media && find . -type f -exec sha256sum {} \; | LC_ALL=C sort' > "$counts_file"
cmp -s "$expected_media" "$counts_file" || { echo 'Restored media differs from the checksum manifest.' >&2; exit 1; }
echo 'Isolated restore passed: all table row counts and media checksums match.'
