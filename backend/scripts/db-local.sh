#!/usr/bin/env bash
set -euo pipefail

PG_BIN="${PG_BIN:-$HOME/Applications/Postgres.app/Contents/Versions/16/bin}"
DATA_DIR="${DATA_DIR:-$HOME/.postgres/16/data}"
LOG_FILE="${LOG_FILE:-/tmp/postgres_dev_tracker.log}"

usage() {
  echo "Usage: $0 {init|start|stop|status|reset}"
}

ensure_bin() {
  if [ ! -x "$PG_BIN/pg_ctl" ]; then
    echo "Postgres binaries not found at: $PG_BIN"
    exit 1
  fi
}

cmd_init() {
  ensure_bin
  mkdir -p "$(dirname "$DATA_DIR")"
  if [ ! -f "$DATA_DIR/PG_VERSION" ]; then
    "$PG_BIN/initdb" -D "$DATA_DIR"
  fi
  "$PG_BIN/pg_ctl" -D "$DATA_DIR" -l "$LOG_FILE" -o "-p 5432" start || true
  "$PG_BIN/psql" -v ON_ERROR_STOP=1 -d postgres <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
    CREATE ROLE postgres LOGIN SUPERUSER PASSWORD 'postgres';
  ELSE
    ALTER ROLE postgres WITH LOGIN SUPERUSER PASSWORD 'postgres';
  END IF;
END$$;
SQL
  DB_EXISTS=$("$PG_BIN/psql" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='dev_tracker'")
  if [ "$DB_EXISTS" != "1" ]; then
    "$PG_BIN/createdb" -O postgres dev_tracker
  fi
  "$PG_BIN/psql" "postgresql://postgres:postgres@127.0.0.1:5432/dev_tracker" -f "$(cd "$(dirname "$0")/.." && pwd)/sql/schema.sql"
  "$PG_BIN/psql" "postgresql://postgres:postgres@127.0.0.1:5432/dev_tracker" -f "$(cd "$(dirname "$0")/.." && pwd)/sql/seed.sql"
  echo "Initialized and seeded dev_tracker"
}

cmd_start() {
  ensure_bin
  "$PG_BIN/pg_ctl" -D "$DATA_DIR" -l "$LOG_FILE" -o "-p 5432" start
}

cmd_stop() {
  ensure_bin
  "$PG_BIN/pg_ctl" -D "$DATA_DIR" stop
}

cmd_status() {
  ensure_bin
  "$PG_BIN/pg_isready" -h 127.0.0.1 -p 5432
}

cmd_reset() {
  ensure_bin
  "$PG_BIN/psql" "postgresql://postgres:postgres@127.0.0.1:5432/postgres" -c "DROP DATABASE IF EXISTS dev_tracker;"
  "$PG_BIN/createdb" -O postgres dev_tracker
  "$PG_BIN/psql" "postgresql://postgres:postgres@127.0.0.1:5432/dev_tracker" -f "$(cd "$(dirname "$0")/.." && pwd)/sql/schema.sql"
  "$PG_BIN/psql" "postgresql://postgres:postgres@127.0.0.1:5432/dev_tracker" -f "$(cd "$(dirname "$0")/.." && pwd)/sql/seed.sql"
  echo "Reset dev_tracker"
}

case "${1:-}" in
  init) cmd_init ;;
  start) cmd_start ;;
  stop) cmd_stop ;;
  status) cmd_status ;;
  reset) cmd_reset ;;
  *) usage; exit 1 ;;
esac
