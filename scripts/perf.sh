#!/bin/bash
# How fast the heavy screens are with 10 thousand people and 100 thousand posts. It uses a database of
# its own, on this computer, and erases it at the end: never the one of the app. Usage: npm run db:perf
# PLAN=1 also writes the plan of each query.
set -e
in_db() { docker exec -i supabase_db_zella "$@"; }
new() { in_db psql -q -v ON_ERROR_STOP=1 -U supabase_admin -d "$1" "${@:2}"; }
trap "in_db psql -q -U supabase_admin -d postgres -c 'drop database if exists perf' ; in_db rm -f /tmp/perf.dump" EXIT
in_db pg_dump -U supabase_admin -d postgres -Fc -s -n public -n app -n rpc -n health -n auth -n storage -f /tmp/perf.dump
new postgres -c 'drop database if exists perf' -c 'create database perf'
new perf -c 'drop schema public' -c 'create schema extensions' \
  -c 'create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions; create extension pg_trgm schema extensions; create extension unaccent schema extensions; create extension btree_gist schema extensions;'
in_db pg_restore -U supabase_admin -d perf --exit-on-error /tmp/perf.dump
in_db psql -q -U supabase_admin -d postgres -At -c "select format('insert into app.settings values (%L, %L);', key, value) from app.settings" | new perf
new perf -v plan="${PLAN:-0}" < scripts/perf.sql
