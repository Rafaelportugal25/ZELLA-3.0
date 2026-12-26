\pset pager off
set client_min_messages = notice;
-- The triggers count and warn, one row at a time. Here the counts are written at once.
set session_replication_role = replica;
create function pg_temp.p(n int) returns uuid language sql immutable as $$ select ('20000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
select setseed(0.5);

insert into auth.users (id, email, aud, role) select pg_temp.p(n), 'p' || n || '@perf.local', 'authenticated', 'authenticated' from generate_series(1, 10000) n;
insert into public.profiles (id, name, headline, city, neighborhood, sports, level, times, onboarded, xp)
select pg_temp.p(n), (array['Ana','Bruno','Carla','Davi','Elisa','Fábio','Gabi','Hugo','Iara','João'])[1 + n % 10] || ' '
    || (array['Souza','Melo','Dias','Reis','Lima','Rocha','Prado','Nunes','Alves','Costa','Pires'])[1 + n % 11],
  'Treino na orla', (array['rj','sp'])[1 + n % 2]::public.city_id, (array['Ipanema','Leblon','Moema','Pinheiros'])[1 + n % 4],
  array[(enum_range(null::public.sport_id))[1 + n % 12]], (enum_range(null::public.level))[1 + n % 3], '{early}', true, n % 5000
from generate_series(1, 10000) n;
insert into public.profile_private (id, birth_date) select id, '1990-01-01' from public.profiles;
insert into public.connections (low_id, high_id, requested_by, accepted_at)
select distinct on (least(a, b), greatest(a, b)) pg_temp.p(least(a, b)), pg_temp.p(greatest(a, b)), pg_temp.p(a), now()
from (select 1 + n % 10000 as a, 1 + floor(random() * 10000)::int as b from generate_series(1, 200000) n) x where a <> b;
insert into public.follows (follower_id, followed_id)
select distinct pg_temp.p(a), pg_temp.p(b) from (select 1 + n % 10000 as a, 1 + floor(random() * 10000)::int as b from generate_series(1, 100000) n) x where a <> b;
insert into public.blocks (blocker_id, blocked_id)
select distinct pg_temp.p(a), pg_temp.p(b) from (select 1 + n % 10000 as a, 1 + floor(random() * 10000)::int as b from generate_series(1, 5000) n) x where a <> b;

insert into public.communities (id, name, kind, sports, city, neighborhood, description, founder_id, member_count)
select pg_temp.p(20000 + n), 'Clube ' || n, 'club', '{run}', (array['rj','sp'])[1 + n % 2]::public.city_id, 'Ipanema', 'Treinos', pg_temp.p(n), 100 from generate_series(1, 500) n;
insert into public.community_members (community_id, user_id, joined_at)
select distinct on (c, u) pg_temp.p(20000 + c), pg_temp.p(u), now() - random() * interval '90 days'
from (select 1 + floor(random() * 500)::int as c, 1 + n % 10000 as u from generate_series(1, 50000) n) x;
insert into public.daily_points (user_id, day, seconds, checkins)
select pg_temp.p(n), current_date - d, 1800 + n % 3600, n % 2 from generate_series(1, 10000) n, generate_series(0, 29, 3) d;
insert into public.events (id, community_id, created_by, name, sport, city, neighborhood, venue, starts_at, ends_at, description, capacity)
select pg_temp.p(30000 + n), pg_temp.p(20001 + n % 500), pg_temp.p(1 + n % 500), 'Prova ' || n, (enum_range(null::public.sport_id))[1 + n % 12],
  (array['rj','sp'])[1 + n % 2]::public.city_id, 'Ipanema', 'Posto 9', s, s + interval '2 hours', 'Prova na orla', 100
from (select n, now() + (n % 60) * interval '1 day' as s from generate_series(1, 2000) n) x;
insert into public.event_lots (event_id, position, name, price_cents, quantity) select id, 0, 'Único', 0, 100 from public.events on conflict do nothing;
insert into public.event_rsvps (event_id, user_id)
select distinct pg_temp.p(30001 + e), pg_temp.p(u) from (select floor(random() * 2000)::int as e, 1 + n % 10000 as u from generate_series(1, 40000) n) x;

insert into public.activities (id, user_id, sport, title, started_at, ended_at, duration_sec, distance_km, neighborhood)
select pg_temp.p(1000000 + n), pg_temp.p(1 + n % 10000), 'run', 'Corrida', s, s + interval '50 minutes', 3000, 10, 'Ipanema'
from (select n, now() - (1 + n / 10000) * interval '7 days' - (n % 1440) * interval '1 minute' as s from generate_series(1, 50000) n) x;
insert into public.posts (id, author_id, type, text, sport, activity_id, visibility, created_at)
select pg_temp.p(2000000 + n), pg_temp.p(1 + n % 10000), (case when n <= 50000 then 'workout' else 'photo' end)::public.post_type,
  (array['Treino na orla hoje cedo','Longão de domingo','Intervalado forte','Recuperação leve no parque','Prova chegando'])[1 + n % 5] || ' ' || n,
  (enum_range(null::public.sport_id))[1 + n % 12], case when n <= 50000 then pg_temp.p(1000000 + n) end,
  (enum_range(null::public.visibility))[1 + (n / 7) % 2], now() - random() * interval '60 days'
from generate_series(1, 100000) n;
insert into public.post_kudos (post_id, user_id)
select distinct pg_temp.p(2000000 + p), pg_temp.p(u) from (select 1 + floor(random() * 100000)::int as p, 1 + n % 10000 as u from generate_series(1, 300000) n) x;
insert into public.comments (post_id, author_id, text)
select pg_temp.p(2000000 + 1 + floor(random() * 100000)::int), pg_temp.p(1 + n % 10000), 'Boa!' from generate_series(1, 100000) n;
set session_replication_role = origin;
vacuum analyze;

-- Each one 60 times, each time as another person, as the app calls it.
create temp table took (what text, ms numeric);
create temp table asks (what text, query text);
insert into asks values
  ('feed', $$select public.feed('forYou')$$), ('feed das conexões', $$select public.feed('connections')$$),
  ('busca de nome', $$select public.search('ana souza')$$), ('busca de texto', $$select public.search('longao de domingo')$$),
  ('busca curta', $$select public.search('or')$$),
  ('ranking da cidade', $$select public.city_ranking('rj')$$), ('eventos', $$select public.events('rj')$$),
  ('sugestões', $$select public.suggestions('rj')$$), ('comunidades', $$select public.communities('rj')$$);
do $$ declare a record; began timestamptz; answer jsonb; begin
  for a in select * from asks loop
    for i in 1..60 loop
      perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.p(i * 161), 'role', 'authenticated', 'aal', 'aal1')::text, true);
      set local role authenticated;
      began := clock_timestamp();
      execute a.query into answer;
      reset role;
      insert into took values (a.what, extract(epoch from clock_timestamp() - began) * 1000);
      if i = 1 and coalesce(length(answer::text), 0) < 50 then raise exception '% answered nothing: %', a.what, answer; end if;
    end loop;
  end loop;
end $$;
select (select count(*) from public.profiles) as people, (select count(*) from public.posts) as posts, (select count(*) from public.connections) as connections;
select what, round(percentile_cont(0.5) within group (order by ms)::numeric, 1) as p50,
  round(percentile_cont(0.95) within group (order by ms)::numeric, 1) as p95, round(max(ms), 1) as max from took group by what order by 3 desc;
\if :plan
  load 'auto_explain'; set auto_explain.log_min_duration = 20; set auto_explain.log_nested_statements = on; set auto_explain.log_analyze = on; set client_min_messages = log;
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.p(161), 'role', 'authenticated', 'aal', 'aal1')::text, false);
  select length(public.feed('forYou')::text), length(public.search('longao de domingo')::text), length(public.city_ranking('rj')::text);
\endif
do $$ declare slow text; begin
  select string_agg(what, ', ') into slow from (select what from took group by what having percentile_cont(0.95) within group (order by ms) > 300) x;
  if slow is not null then raise exception 'Over 300 ms: %', slow; end if;
end $$;
