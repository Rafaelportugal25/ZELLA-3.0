-- Whoever was blocked is nowhere, the copy of the person is the database, and age has one door.
begin;
\ir helpers/world.psql
select no_plan();

/* ---------- Everywhere that Ana and Davi could meet: the public club of Bia ---------- */
select t.login('bia');
select public.create_community(t.x(1), '{"name":"Clube aberto","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Venha","isPrivate":false}');
select public.create_event(t.x(2), jsonb_build_object('communityId', t.x(1), 'name', 'Treino aberto', 'sport', 'run',
  'neighborhood', 'Leblon', 'venue', 'Posto 12', 'lat', -22.98, 'lng', -43.22, 'startsAt', now() + interval '1 hour',
  'level', 'all', 'description', 'Venha', 'capacity', 10, 'price', 0));
select public.create_challenge(t.x(3), jsonb_build_object('communityId', t.x(1), 'title', 'Cem km', 'sport', 'run',
  'unit', 'km', 'goal', 100, 'startsAt', now() - interval '1 day', 'endsAt', now() + interval '20 days'));
select public.publish_post(t.x(4), jsonb_build_object('type', 'photo', 'sport', 'run', 'text', 'Post da Bia'));

select t.root();
create function t.live(who text, n int) returns void language plpgsql as $$
begin
  perform t.login(who);
  perform public.request_connection(t.id('bia'));
  perform public.set_member(t.x(1), true);
  perform public.set_going(t.x(2), true);
  perform public.set_kudos(t.x(4), true, '🔥');
  perform public.add_comment(t.x(n), t.x(4), 'Comentário');
  perform public.publish_post(t.x(n + 1), '{"type":"photo","sport":"run","text":"Meu post"}');
  perform public.add_story(t.x(n + 2), '{"sport":"run","text":"Hoje","gradient":"blue"}');
  perform public.publish_activity(t.x(n + 3), jsonb_build_object('sport', 'run', 'title', 'Corrida', 'startedAt',
    now() - interval '3 hours', 'durationSec', 1800, 'distanceKm', 5, 'visibility', 'public'));
  perform public.send_message(t.x(n + 4), (select th.id from public.threads th where th.community_id = t.x(1)), 'Oi, grupo');
  perform public.set_following(t.id(case who when 'ana' then 'davi' else 'ana' end), true);
end $$;
grant execute on all functions in schema t to authenticated;
select t.live('ana', 10);
select t.live('davi', 20);
select t.login('bia');
select public.answer_connection(t.id('ana'), true);
select public.answer_connection(t.id('davi'), true);
select t.login('ana'); select public.thread_with(t.id('bia'));

select t.root();
create function t.surfaces() returns table (name text, body jsonb) language sql stable as $$
  select 'suggestions', to_jsonb(public.suggestions()) union all
  select 'network', to_jsonb(public.my_network(k)) from unnest(array['connections', 'requests', 'sent', 'following', 'followers']) k union all
  select 'followers', to_jsonb(public.my_followers()) union all
  select 'communities', to_jsonb(public.communities()) union all
  select 'community', to_jsonb(public.get_community(t.x(1))) union all
  select 'members', to_jsonb(public.community_people(t.x(1))) union all
  select 'ranking', to_jsonb(public.city_ranking('rj')) union all
  select 'challenges', to_jsonb(public.challenges()) union all
  select 'challenge', to_jsonb(public.get_challenge(t.x(3))) union all
  select 'events', to_jsonb(public.events()) union all
  select 'event', to_jsonb(public.get_event(t.x(2))) union all
  select 'event people', to_jsonb(public.event_people(t.x(2))) union all
  select 'feed', to_jsonb(public.feed('forYou')) union all
  select 'feed of who I follow', to_jsonb(public.feed('following')) union all
  select 'post', to_jsonb(public.get_post(t.x(4))) union all
  select 'comments', to_jsonb(public.comments(t.x(4))) union all
  select 'community posts', to_jsonb(public.posts_by(null, t.x(1))) union all
  select 'stories', to_jsonb(public.stories()) union all
  select 'threads', to_jsonb(public.threads()) union all
  select 'group', to_jsonb(public.get_thread((select id from public.threads where community_id = t.x(1)))) union all
  select 'group messages', to_jsonb(public.messages((select id from public.threads where community_id = t.x(1)))) union all
  select 'notifications', to_jsonb(public.notifications()) union all
  select 'pulse', to_jsonb(public.pulse()) union all
  select 'search', to_jsonb(public.search('teste'));
$$;
grant execute on all functions in schema t to authenticated;

-- First the control: before the block, Davi does meet her in these places.
select t.login('davi');
create temp table before_ on commit drop as select name from t.surfaces() where body::text like '%' || t.id('ana') || '%';
select ok((select count(*) from before_) >= 10, 'before: she is in many places (' || (select string_agg(distinct name, ', ') from before_) || ')');
select t.login('ana');
select public.block(t.id('davi'));

select t.root();
create function t.gone(who text, from_ text, n int) returns setof text language plpgsql as $$
declare s record; f text;
begin
  perform t.login(who);
  for s in select * from t.surfaces() loop
    return next extensions.ok(s.body is null or s.body::text not like '%' || t.id(from_) || '%', format('%s: no %s in %s', who, from_, s.name));
  end loop;
  return next extensions.throws_ok(format('select public.get_user(%L)', t.id(from_)), 'P0001', 'not_found', who || ': no profile');
  foreach f in array array['get_post', 'get_activity'] loop
    return next extensions.throws_ok(format('select public.%I(%L)', f, t.x(n + case f when 'get_post' then 1 else 3 end)), 'P0001', 'not_found', who || ': no ' || f);
  end loop;
end $$;
grant execute on all functions in schema t to authenticated;
select t.gone('davi', 'ana', 10);
select t.gone('ana', 'davi', 20);

/* ---------- The copy is the database ---------- */
select t.root();
-- Every table with a person in it is in the copy, or here with the reason.
select is((select coalesce(string_agg(distinct c.relname || '.' || a.attname, ', '), '') from pg_constraint k
  join pg_class c on c.oid = k.conrelid
  join pg_attribute a on a.attrelid = c.oid and a.attnum = any (k.conkey)
  where k.contype = 'f' and k.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
    and c.relnamespace in ('public'::regnamespace, 'health'::regnamespace, 'app'::regnamespace)
    and pg_get_functiondef('rpc.export_data()'::regprocedure) not like '%''' || c.relname || ''', ''' || a.attname || '''%'
    and c.relname || '.' || a.attname <> all (array[
      -- Written another way in the copy.
      'profile_private.id', 'connections.low_id', 'connections.high_id', 'connections.requested_by',
      'recommendations.author_id', 'push_tokens.user_id', 'push_queue.user_id', 'device_links.user_id', 'reports.reporter_id', 'moderation_actions.subject_id',
      -- About other people: who blocked, silenced, follows or reported the person.
      'blocks.blocked_id', 'mutes.muted_id', 'follows.followed_id', 'reports.subject_id', 'notifications.actor_id',
      -- Work of the team, and counters that last hours.
      'moderation_actions.moderator_id', 'news.created_by', 'staff.user_id', 'rate_limits.user_id'])),
  '', 'no table with a person was forgotten');

insert into health.health_days (user_id, day, source) values (t.id('ana'), current_date, 'garmin');
insert into health.device_connections (user_id, device) values (t.id('ana'), 'garmin');
insert into public.push_tokens values ('secret-token', t.id('ana'), 'ios');
insert into public.coach_messages (user_id, is_mine, text) values (t.id('ana'), true, 'Oi');
insert into public.moderation_actions (subject_id, target, target_id, action, note) values (t.id('ana'), 'post', t.x(11), 'warn', 'aviso');
insert into public.reports (reporter_id, subject_id, target, target_id, reason) values (t.id('davi'), t.id('ana'), 'profile', t.id('ana'), 'spam');
select t.login('ana');
create temp table copy_ on commit drop as select public.export_data() as body;
select t.root();
create function t.compare() returns setof text language plpgsql as $$
declare c record; real_ jsonb; body jsonb := (select x.body from copy_ x);
begin
  for c in select m[1] as space, m[2] as name, m[3] as owner
    from regexp_matches(pg_get_functiondef('rpc.export_data()'::regprocedure), '\(''(\w+)'', ''(\w+)'', ''(\w+)''\)', 'g') m loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), ''[]'') from %I.%I x where %I = $1', c.space, c.name, c.owner)
      into real_ using t.id('ana');
    return next extensions.is((select coalesce(jsonb_agg(l order by l::text), '[]') from jsonb_array_elements(body -> c.name) l), real_, 'the copy equals ' || c.name);
  end loop;
end $$;
select t.compare();
select is((select body -> 'decisions_about_me' -> 0 ->> 'note' from copy_), 'aviso', 'with the decisions about her');
select ok((select body::text not like '%secret-token%' from copy_), 'without the address of the phone');
select ok((select body::text not like '%' || t.id('davi') || '%' or body -> 'blocks' <> '[]' from copy_), 'and only the ones she blocked');
select is((select body -> 'reports_i_made' from copy_), '[]'::jsonb, 'nobody told on her there');

/* ---------- Age ---------- */
select t.login('caio');
select lives_ok($$select public.publish_post(t.x(40), '{"type":"photo","sport":"run","text":"x"}')$$, 'the date is enough today');
select throws_ok($$select public.confirm_age(t.id('caio'), '1990-01-01', 'x')$$, '42501', null, 'nobody confirms their own age');
select t.root(); update app.settings set value = '"verified"' where key = 'age_proof';
select t.login('caio');
select throws_ok($$select public.publish_post(t.x(41), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'not_allowed', 'a stronger rule holds at once');
select t.root(); select public.confirm_age(t.id('caio'), '1990-01-01', 'document');
select t.login('caio');
select lives_ok($$select public.publish_post(t.x(41), '{"type":"photo","sport":"run","text":"x"}')$$, 'who proved it goes on');
select t.root(); select public.confirm_age(t.id('caio'), (current_date - 6000), 'document');
select t.login('caio');
select throws_ok($$select public.publish_post(t.x(42), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'not_allowed', 'and who is not old enough stops');

select t.root();
select * from finish();
rollback;
