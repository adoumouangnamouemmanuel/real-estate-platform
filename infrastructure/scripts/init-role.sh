#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v app_password="$APP_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE lumavok_app LOGIN PASSWORD %L', :'app_password') \gexec
GRANT CONNECT ON DATABASE lumavok TO lumavok_app;
GRANT USAGE ON SCHEMA public TO lumavok_app;
SQL
