-- Things people tried, or would. Each one of these worked once.
begin;
\ir helpers/world.psql
select no_plan();
create function t.xp(who text) returns int language sql stable security definer as $$ select xp from public.profiles where id = t.id(who) $$;
create function t.code(event uuid) returns text language sql stable security definer as $$
  select event || '.' || app.checkin_token(event, floor(extract(epoch from clock_timestamp()) / 30)::bigint) $$;
grant execute on all functions in schema t to authenticated;

select t.login('ana');
select public.create_community(t.x(1), '{"name":"Aberta","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x","cover":null}');
select public.create_community(t.x(2), '{"name":"Fechada","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x","isPrivate":true}');
select public.create_event(t.x(10 + n), jsonb_build_object('communityId', t.x(1 + n % 2), 'name', 'Evento ' || n, 'sport', 'run', 'neighborhood', 'Leblon',
  'venue', 'Casa da Ana', 'startsAt', now() + interval '1 hour', 'level', 'all', 'description', 'x', 'capacity', 10, 'price', 0)) from generate_series(0, 5) n;
select public.publish_post(t.x(20), '{"type":"photo","sport":"run","text":"Oi"}');

-- One person alone does not take a community or an event down.
select t.login('caio');
select public.report('community', t.x(1), 'minor_safety'); select public.report('event', t.x(10), 'minor_safety');
select is((select count(*)::int from public.communities where id = t.x(1)) + (select count(*)::int from public.events where id = t.x(10)), 2, 'both stay');
select public.report('post', t.x(20), 'minor_safety');
select t.login('bia');
select is((select count(*)::int from public.posts where id = t.x(20)), 0, 'a post about a child is hidden at once');
select t.root();
update public.reports set state = 'dismissed'; update public.posts set state = 'visible' where id = t.x(20);
select t.login('caio'); select public.report('post', t.x(20), 'minor_safety');
select t.login('bia');
select is((select count(*)::int from public.posts where id = t.x(20)), 1, 'but not twice, after somebody looked');
select t.root();
update public.posts set state = 'removed' where id = t.x(20);
select app.set_state('post', t.x(20), 'under_review');
select is((select state::text from public.posts where id = t.x(20)), 'removed', 'a report does not bring back what was removed');
update public.posts set state = 'visible' where id = t.x(20);
select is((select snapshot ->> 'text' from public.reports where target = 'post'), 'Oi', 'the evidence is kept');
select t.login('caio');
select throws_ok('select snapshot from public.reports', '42501', null, 'and is not shown to who reported');
select lives_ok($$select public.report('profile', t.x(999), 'spam')$$, 'a profile that does not exist gets the same answer');

-- Under age, or age unknown.
select t.root();
update public.profiles set status = 'underage' where id = t.id('fefe');
select t.login('fefe');
select throws_ok($$select public.get_user(t.id('ana'))$$, 'P0001', null, 'reads nobody');
select is((select count(*)::int from public.posts) + (select count(*)::int from public.communities) + (select count(*)::int from public.events), 0, 'and nothing');
select throws_ok('select public.feed()', 'P0001', 'not_allowed', 'not even by the functions');
select lives_ok('select public.get_user()', 'only their own account');
select t.root();
update public.profiles set status = 'active', onboarded = false where id = t.id('fefe');
update public.profile_private set birth_date = null where id = t.id('fefe');
select t.login('fefe');
select throws_ok($$select public.get_user(t.id('ana'))$$, 'P0001', null, 'without a date, nobody');
select throws_ok($$insert into public.resume_items (user_id, kind, title, starts_at) values (t.id('fefe'), 'race', 'x', now())$$, '42501', null, 'and writes nothing');

-- Blocked: out of everything that belongs to who blocked.
select t.login('davi');
select public.set_member(t.x(1), true); select public.set_going(t.x(10), true); select public.add_comment(t.x(30), t.x(20), 'Oi');
select t.login('ana'); select public.send_message(t.x(31), public.thread_with(t.id('davi')), 'Oi'); select public.block(t.id('davi'));
select is((select count(*)::int from public.community_members where user_id = t.id('davi')), 0, 'out of her community');
select t.root();
select is((select count(*)::int from public.event_rsvps where user_id = t.id('davi')), 0, 'and of her event');
select t.login('davi');
select throws_ok($$select public.set_going(t.x(10), true)$$, 'P0001', 'not_found', 'cannot come back to the event');
select throws_ok($$select public.set_member(t.x(1), true)$$, 'P0001', 'not_found', 'nor to the community');
select throws_ok($$select public.react_to_message(t.x(31), '🔥')$$, 'P0001', 'not_found', 'nor react to her message');
select throws_ok($$select public.edit_comment(t.x(30), 'te achei')$$, 'P0001', 'not_found', 'nor write through an old comment');

-- Out of a private community, out of its events.
select t.login('edu'); select public.set_member(t.x(2), true);
select t.login('ana'); select public.answer_member(t.x(2), t.id('edu'), true);
select t.login('edu'); select public.set_going(t.x(11), true);
select is((select venue from public.events where id = t.x(11)), 'Casa da Ana', 'a member sees the address');
select t.login('ana'); select public.answer_member(t.x(2), t.id('edu'), false);
select t.login('edu');
select is((select count(*)::int from public.events where id = t.x(11)), 0, 'an expelled one does not');

-- XP: own events, many events, challenges.
select t.login('ana');
select public.check_in(t.x(10 + n), t.code(t.x(10 + n))) from generate_series(0, 5) n;
select is(t.xp('ana'), 40, 'the check-in at her own event is worth nothing');
select t.root();
select is((select coalesce(sum(checkins), 0)::int from public.daily_points where user_id = t.id('ana')), 0, 'nor gives points');
select t.login('bia');
select public.check_in(t.x(10), t.code(t.x(10))); select public.check_in(t.x(12), t.code(t.x(12)));
select is(t.xp('bia'), 60, 'two check-ins in a day are worth one');
select t.login('ana');
select public.create_challenge(t.x(40), jsonb_build_object('communityId', t.x(1), 'title', 'Um treino', 'sport', 'run', 'unit', 'workouts', 'goal', 1,
  'startsAt', now() - interval '1 hour', 'endsAt', now() + interval '1 day'));
select t.login('caio'); select public.set_challenge_joined(t.x(40), true);
select t.root(); update public.challenges set created_at = now() - interval '1 day'; select t.login('caio');
select public.publish_activity(t.x(41), jsonb_build_object('sport', 'run', 'title', 'x', 'startedAt', now() - interval '10 seconds', 'durationSec', 1, 'visibility', 'private'));
select is(t.xp('caio'), 0, 'one second is not a workout');
select public.publish_activity(t.x(42), jsonb_build_object('sport', 'run', 'title', 'x', 'startedAt', now() - interval '40 minutes', 'durationSec', 1200, 'visibility', 'private'));
select is(t.xp('caio'), 240, 'twenty minutes are');
select throws_ok($$select public.set_challenge_joined(t.x(40), false)$$, 'P0001', 'not_allowed', 'a finished challenge is not left');
select public.set_member(t.x(1), false); select public.delete_activity(t.x(42));
select is(t.xp('caio'), 0, 'leaving the community first does not keep the XP');

-- Message requests: erasing does not start the count again.
select t.login('caio');
select public.send_message(t.x(50 + n), public.thread_with(t.id('bia')), 'Oi') from generate_series(1, 3) n;
select public.delete_message(t.x(50 + n)) from generate_series(1, 3) n;
select throws_ok($$select public.send_message(t.x(60), public.thread_with(t.id('bia')), 'Oi')$$, 'P0001', 'rate_limited', 'erased, still counted');
select t.login('bia'); select public.answer_message_request(public.thread_with(t.id('caio')), false);
select t.login('caio');
select throws_ok($$select public.send_message(t.x(61), public.thread_with(t.id('bia')), 'Oi')$$, 'P0001', 'rate_limited', 'refused, still counted');

-- The section of the workouts, and who was tagged.
select t.login('caio');
select public.publish_activity(t.x(70), jsonb_build_object('sport', 'run', 'title', 'x', 'description', 'segredo', 'startedAt', now() - interval '5 hours', 'durationSec', 1200, 'visibility', 'public'));
select public.set_section_visibility('{"activity":"private"}');
select t.login('bia');
select is((select count(*)::int from public.posts where activity_id = t.x(70)), 0, 'a closed section closes the post too');
select throws_ok('select with_ids from public.posts', '42501', null, 'who was there is not told by the table');
-- Copying the network, one profile at a time.
select t.root();
insert into public.rate_limits (user_id, action, window_start, hits) values
  (t.id('caio'), 'profile', date_bin(interval '1 hour', now(), 'epoch'), 299), (t.id('caio'), 'search', date_bin(interval '1 hour', now(), 'epoch'), 599);
select t.login('caio');
select lives_ok($$select public.get_user(t.id('bia'))$$, 'the last profile of the hour');
select throws_ok($$select public.get_user(t.id('bia'))$$, 'P0001', 'rate_limited', 'nobody opens every profile');
select lives_ok('select public.get_user()', 'their own always opens');
select lives_ok($$select public.search('teste')$$, 'the last search of the hour');
select throws_ok($$select public.search('teste')$$, 'P0001', 'rate_limited', 'nor searches without end');
select t.login('bia');
select throws_ok('select goal_kind from public.profiles', '42501', null, 'nor the goal of a person');

-- Odd values.
select throws_ok(format('update public.profiles set %s where id = t.id(%L)', change, 'bia'), '23514', null, 'refused: ' || change)
  from unnest(array['links = ''{null}''', 'pinned = ''{null}''', 'pinned = ''{{a},{b}}''', 'sports = ''{null}''', 'links = ''{javascript:alert(1)}''']) change;
select throws_ok($$select public.publish_post(t.x(80), '{"type":"photo","sport":"run","text":"x","images":[null]}')$$, '23514', null, 'refused: a missing image');
select throws_ok($$insert into public.resume_items (user_id, kind, title, starts_at) select t.id('bia'), 'race', 'x', now() from generate_series(1, 101)$$, 'P0001', 'rate_limited', 'nobody fills the disk');

select * from finish();
rollback;
