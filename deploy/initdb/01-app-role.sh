#!/bin/bash
# Runs once, when the Postgres volume is empty (docker-entrypoint-initdb.d).
# Creates the app's role and database: the role is not a superuser, can't
# create databases or roles, and owns the qalib database. The app and the
# migrations connect as this role; the POSTGRES_USER superuser is only for
# administration.
set -euo pipefail

: "${QALIB_DB_USER:?QALIB_DB_USER is not set}"
: "${QALIB_DB_PASSWORD:?QALIB_DB_PASSWORD is not set}"
: "${QALIB_DB_NAME:?QALIB_DB_NAME is not set}"

# psql variables quote the values (:"name" as an identifier, :'value' as a
# literal), so they can't break out of the statements.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_user="$QALIB_DB_USER" \
  -v app_password="$QALIB_DB_PASSWORD" \
  -v app_db="$QALIB_DB_NAME" <<'SQL'
CREATE ROLE :"app_user" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';
CREATE DATABASE :"app_db" OWNER :"app_user";
SQL
