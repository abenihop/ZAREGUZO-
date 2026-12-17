#!/usr/bin/env bash
# Applies all migrations to a throwaway local Postgres database and runs the
# business-rule tests. Needs a local PostgreSQL superuser (psql on PATH).
#   PGUSER=postgres ./supabase/tests/run-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${TEST_DB:-zareguzo_test}"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)
dropdb --if-exists "$DB" >/dev/null
createdb "$DB"
"${PSQL[@]}" -d "$DB" -f tests/supabase-stub.sql
for f in migrations/*.sql; do
  echo "→ $f"
  "${PSQL[@]}" -d "$DB" -f "$f"
done
echo "→ seed.sql"
"${PSQL[@]}" -d "$DB" -f seed.sql
echo "→ rules.test.sql"
"${PSQL[@]}" -d "$DB" -o /dev/null -f tests/rules.test.sql
echo "✓ All database tests passed"
