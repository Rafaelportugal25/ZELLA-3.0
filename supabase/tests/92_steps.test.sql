-- Steps, the hours to train and what was wrong when registering a workout.
begin;
\ir helpers/world.psql
select no_plan();

create function t.log(n int, started timestamptz, extra jsonb default '{}') returns jsonb language sql as $$
  select public.publish_activity(t.x(n), jsonb_build_object('sport', 'tennis', 'title', 'Tênis', 'startedAt', started,
    'durationSec', 1800, 'visibility', 'public') || extra) $$;
create function t.day(ago int, hour int) returns timestamptz language sql stable as $$
  select ((app.local_day(now()) - ago) + make_time(hour, 0, 0)) at time zone 'America/Sao_Paulo' $$;
create function t.plan(slots jsonb) returns void language sql as $$
  update public.profiles set schedule = slots where id = auth.uid() $$;
grant execute on all functions in schema t to authenticated;

select t.login('ana');

/* ---------- Workouts ---------- */

select is((t.log(1, t.day(3, 7), '{"steps":3200}') ->> 'xp')::int, 40, 'the answer says what it was worth');
select is(public.get_activity(t.x(1)) ->> 'steps', '3200', 'the steps come back');
select is((public.get_user() #>> '{stats,steps}')::int, 3200, 'and add up in the profile');
select is((public.get_user() #>> '{stats,minutes}')::int, 30, 'half an hour is thirty minutes');
select is((t.log(1, t.day(3, 7)) ->> 'xp')::int, 0, 'a repeated answer does not pay again');
select throws_ok($$select t.log(2, t.day(3, 9), '{"steps":9001}')$$, 'P0001', 'implausible', 'more than five steps a second');
select throws_ok($$select t.log(2, t.day(3, 7), '{"isExact":true}')$$, 'P0001', 'overlap', 'an hour that was chosen does not move');
select lives_ok($$select t.log(2, t.day(3, 7))$$, 'one that was guessed does');
select is((t.log(3, t.day(3, 12)) ->> 'xp')::int, 0, 'the third of a day gives no XP, and says so');
select is((t.log(4, t.day(5, 12), '{"durationSec":300}') ->> 'xp')::int, 0, 'nor does a short one');

/* ---------- Hours to train ---------- */

select lives_ok($$select t.plan('[{"days":[2,4],"from":"14:00","to":"16:00"},{"days":[5],"from":"14:00","to":"18:00"}]')$$, 'days and hours');
select is(public.get_user() #>> '{schedule,0,from}', '14:00', 'the person reads them');
select lives_ok($$update public.profiles set times = '{early,lunch,afternoon,evening,weekend}' where id = auth.uid()$$, 'every part of the day');
select throws_ok(format('select t.plan(%L)', bad), '23514', null, 'refuses ' || bad)
from unnest(array['{}', '[1]', '[null]', '[{}]', '[{"days":[],"from":"14:00","to":"16:00"}]', '[{"days":[8],"from":"14:00","to":"16:00"}]',
  '[{"days":[2,2],"from":"14:00","to":"16:00"}]', '[{"days":[2.5],"from":"14:00","to":"16:00"}]', '[{"days":[2],"from":"16:00","to":"14:00"}]', '[{"days":[2],"from":"24:00","to":"25:00"}]',
  '[{"days":[2],"from":"14:00"}]', '[{"days":[2],"from":"14:00","to":"16:00","x":"a"}]',
  (select jsonb_agg('{"days":[2],"from":"14:00","to":"16:00"}'::jsonb)::text from generate_series(1, 11))]) bad;
select ok(public.export_data()::text like '%"schedule"%', 'they are in the copy of my data');

select t.login('bia');
select is(public.get_user(t.id('ana')) -> 'schedule', null, 'nobody else reads them in the profile');
select ok(public.get_user(t.id('ana')) -> 'times' ? 'afternoon', 'only the part of the day');
select throws_ok($$select schedule from public.profiles$$, '42501', null, 'nor in the table');

select * from finish();
rollback;
