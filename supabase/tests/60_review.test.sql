-- What the review of the database found, one test for each.
begin;
\ir helpers/world.psql
select no_plan();
create function t.xp(who text) returns int language sql stable security definer as $$ select xp from public.profiles where id = t.id(who) $$;
create function t.run(n int, minutes_ago int, extra jsonb default '{}') returns void language sql as $$
  select public.publish_activity(t.x(n), jsonb_build_object('sport', 'run', 'title', 'Corrida', 'startedAt', now() - make_interval(mins => minutes_ago),
    'durationSec', 1200, 'distanceKm', 4, 'visibility', 'private') || extra) $$;
grant execute on all functions in schema t to authenticated;

-- Correcting a workout does not lose the XP.
select t.login('ana');
select t.run(1, 30); select t.run(2, 60);
select public.delete_activity(t.x(1)); select public.delete_activity(t.x(2));
select is(t.xp('ana'), 0, 'erased, no XP');
select t.run(3, 90);
select is(t.xp('ana'), 40, 'and the corrected one is worth the same');

-- A record typed by hand comes back when the workout that beat it goes away.
insert into public.personal_records (user_id, sport, label, kind, value, date) values (t.id('ana'), 'run', '5 km', 'time', 1500, now());
select t.run(4, 200, '{"distanceKm":5}');
select is((select (r ->> 'value')::numeric::int from jsonb_array_elements(public.get_user() -> 'records') r where r ->> 'label' = '5 km'), 1200, 'the better one shows');
select is((select count(*)::int from jsonb_array_elements(public.get_user() -> 'records') r where r ->> 'label' = '5 km'), 1, 'and only it');
select public.delete_activity(t.x(4));
select is((select (r ->> 'value')::numeric::int from jsonb_array_elements(public.get_user() -> 'records') r where r ->> 'label' = '5 km'), 1500, 'the typed one is still there');

-- Posts without anything.
select throws_ok($$select public.publish_post(t.x(10), '{"type":"photo","sport":"run"}')$$, 'P0001', 'invalid', 'an empty post');
select public.publish_post(t.x(11), '{"type":"photo","sport":"run","text":"oi"}');
select throws_ok($$select public.edit_post(t.x(11), ' ')$$, 'P0001', 'invalid', 'nor empty after editing');

-- The hourly cleaning keeps a story that is being looked at.
select t.root();
insert into public.story_frames (id, user_id, sport, gradient, expires_at)
select t.x(20 + n), t.id('ana'), 'run', 'ink', now() - interval '2 days' from generate_series(0, 1) n;
insert into public.reports (reporter_id, target, target_id, reason) values (t.id('bia'), 'story', t.x(20), 'spam');
select app.clean_up();
select is((select array_agg(id) from public.story_frames where id in (t.x(20), t.x(21))), array[t.x(20)], 'only the other one was erased');

-- The feed gets to the last post, however many there are and however the pushes mix them.
alter table public.posts disable trigger user;
insert into public.posts (author_id, type, sport, text, created_at, kudos_count)
select t.id('caio'), 'photo', case when n % 7 = 0 then 'run' else 'yoga' end::public.sport_id, 'p' || n, now() - n * interval '3 minutes', (n * 37) % 400
from generate_series(1, 950) n;
alter table public.posts enable trigger user;
create function t.walk() returns table (id text) language plpgsql as $$
declare page jsonb; mark text;
begin
  for i in 1 .. 200 loop
    page := public.feed('forYou', mark);
    return query select p ->> 'id' from jsonb_array_elements(page -> 'items') p;
    mark := page ->> 'nextCursor';
    exit when mark is null;
  end loop;
end $$;
grant execute on function t.walk() to authenticated;
select t.login('bia');
select is((select count(*)::int from t.walk() w join public.posts p on p.id = w.id::uuid where p.author_id = t.id('caio')), 950, 'every post shows up');
select is((select count(*) - count(distinct id) from t.walk()), 0::bigint, 'and none twice');

-- Leaving in small steps, only for the server.
select throws_ok($$select public.unlink_batch(t.id('ana'))$$, '42501', null, 'nobody unlinks another person');
select t.root(); set local role service_role;
select lives_ok($$select public.unlink_batch('00000000-0000-4000-8000-00000000000a')$$, 'the server does');
select * from finish();
rollback;
