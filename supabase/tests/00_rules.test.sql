-- Rules that hold for every table and function, whatever comes later.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public', 'app', 'health') and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'every table has row level security'
);
select is_empty(
  $$ select table_name, privilege_type from information_schema.role_table_grants
     where table_schema = 'public' and grantee = 'anon' $$,
  'a visitor has no direct access to any table'
);
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef $$,
  'no public function runs with the rights of its owner'
);
select is_empty(
  $$ select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('app', 'rpc') and p.prosecdef
       and not coalesce(p.proconfig @> array['search_path=""'], false) $$,
  'functions with the rights of their owner have an empty search path'
);

select results_eq(
  $$ select distinct table_name::text collate "default" from information_schema.column_privileges
     where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'SELECT' order by 1 $$,
  array['hidden_posts', 'mutes', 'notifications', 'paywall_claims', 'personal_records', 'plan_days',
    'profile_visibility', 'profiles', 'resume_items', 'saved_events', 'saved_posts', 'search_history', 'user_prefs'],
  'the app reads directly only what is written directly; the rest goes through functions'
);

select * from finish();
rollback;
