#!/bin/bash
# Proves that a copy of the database can be opened: copies the local one, restores it in another
# database, and compares the number of rows of every table. Usage: scripts/restore-test.sh
set -e
in_db() { docker exec -i supabase_db_zella "$@"; }
SCHEMAS='-n public -n app -n rpc -n health -n auth -n storage'
count() {
  in_db psql -qAt -U supabase_admin -d "$1" -c "
    select format('select %L, count(*) from %I.%I;', schemaname || '.' || tablename, schemaname, tablename)
    from pg_tables where schemaname in ('public','app','health','auth','storage') order by 1" |
    in_db psql -qAt -U supabase_admin -d "$1" 
}
in_db pg_dump -U supabase_admin -d postgres -Fc $SCHEMAS -f /tmp/copy.dump
in_db psql -q -U supabase_admin -d postgres -c 'drop database if exists restore_test' -c 'create database restore_test'
# The copy has our tables; the extensions belong to the server that receives it.
in_db psql -q -U supabase_admin -d restore_test -c 'drop schema public' -c 'create schema extensions' \
  -c 'create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions; create extension pg_trgm schema extensions; create extension unaccent schema extensions; create extension btree_gist schema extensions;'
in_db pg_restore -U supabase_admin -d restore_test --exit-on-error /tmp/copy.dump
diff <(count postgres) <(count restore_test) > /dev/null || { echo 'The copy is different'; exit 1; }
test "$(count restore_test | wc -l)" -gt 50 || { echo 'Too few tables were compared'; exit 1; }
echo "Restored: $(count restore_test | wc -l) tables, $(count restore_test | awk -F'|' '{s+=$2} END {print s}') rows, all equal"
in_db psql -q -U supabase_admin -d postgres -c 'drop database restore_test'
in_db rm /tmp/copy.dump
