-- The answers the screens get: right shape, right people, stable pages.
begin;
\ir helpers/world.psql
select no_plan();
create function t.ids(list jsonb, field text default 'id') returns text[] language sql immutable as $$
  select coalesce(array_agg(x ->> field), '{}') from jsonb_array_elements(list) x $$;
create function t.names(list jsonb) returns text[] language sql immutable as $$
  select coalesce(array_agg(split_part(x ->> 'name', ' ', 1) order by x ->> 'name'), '{}') from jsonb_array_elements(list) x $$;
grant execute on all functions in schema t to authenticated;

-- An empty account opens everything.
select t.login('fefe');
select is(public.feed() -> 'items', '[]', 'empty feed');
select is(public.feed('following') -> 'items', '[]', 'empty following');
select is(public.threads(), '[]', 'no conversation');
select is(public.notifications() -> 'items', '[]', 'no notification');
select is(public.stories(), '[]', 'no story');
select is(public.communities(), '[]', 'no community');
select is(public.events() -> 'items', '[]', 'no event');
select is(public.challenges(), '[]', 'no challenge');
select is(public.city_ranking('rj'), '[]', 'no ranking');
select is(public.activities(), '[]', 'no workout');
select is(public.my_xp(), '[]', 'no XP');
select is(public.pulse(), '{"news":[],"trends":[],"sellingOut":[]}', 'an empty Pulse');
select is(public.get_user() ->> 'age', '31', 'the person sees their own age');
select is(jsonb_array_length(public.suggestions() -> 'items'), 5, 'and people to meet');

-- Some life.
select t.login('bia'); select public.request_connection(t.id('ana'));
select t.login('ana'); select public.answer_connection(t.id('bia'), true);
select public.create_community(t.x(1), '{"name":"Corre Leblon","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"São amigos","isPrivate":true,"cover":{"seed":"photo:run-01","sport":"run"}}');
select public.publish_activity(t.x(2), jsonb_build_object('sport', 'run', 'title', 'Longão', 'startedAt', now() - interval '3 hours', 'durationSec', 3600, 'distanceKm', 10, 'visibility', 'connections', 'neighborhood', 'Leblon'));
select public.publish_post(t.x(3), '{"type":"photo","sport":"run","text":"João foi hoje","images":["photo:run-01"]}');
select public.add_comment(t.x(4), t.x(3), 'Boa');
select public.create_event(t.x(5), jsonb_build_object('communityId', t.x(1), 'name', 'Treino', 'sport', 'run', 'neighborhood', 'Leblon',
  'venue', 'Posto 12', 'startsAt', now() + interval '1 day', 'level', 'all', 'description', 'Venha', 'capacity', 10, 'price', 0));
select public.create_challenge(t.x(6), jsonb_build_object('communityId', t.x(1), 'title', 'Cem km', 'sport', 'run', 'unit', 'km', 'goal', 100,
  'startsAt', now(), 'endsAt', now() + interval '20 days'));
select public.add_story(t.x(7), '{"sport":"run","text":"Oi"}');
select public.send_message(t.x(8), public.thread_with(t.id('bia')), 'Oi, Bia', jsonb_build_object('kind', 'event', 'id', t.x(5)));
select public.block(t.id('davi'));

-- Everything above has the same instant, and the life of an app does not.
select t.root();
update public.posts set created_at = now() - interval '1 hour' where type = 'workout';
update public.thread_members set last_read_at = now() - interval '1 hour' where user_id = t.id('bia');
-- Points count from the day of joining, and after midnight three hours ago was yesterday.
update public.community_members set joined_at = now() - interval '1 day';

select t.login('bia');
select is(t.ids(public.feed() -> 'items', 'type'), '{photo,workout}', 'a connection sees both');
select is(t.ids(public.feed('following') -> 'items', 'type'), '{photo,workout}', 'in both tabs');
select is(public.get_post(t.x(3)) ->> 'commentCount', '1', 'with the comments counted');
select is(public.get_activity(t.x(2)) ->> 'title', 'Longão', 'opens the workout');
select is(public.stories() -> 0 ->> 'seen', 'false', 'a new story');
select public.mark_story_seen(t.id('ana'));
select is(public.stories() -> 0 ->> 'seen', 'true', 'seen');
select is(public.get_user(t.id('ana')) ->> 'connection', 'connected', 'the relation');
select is(public.get_user(t.id('ana')) -> 'age', null, 'the age of another person never leaves');
select is(public.get_user(t.id('ana')) -> 'stats' ->> 'km', '10', 'and what she may see');
select is(public.threads() -> 0 ->> 'unread', '1', 'one message to read');
select is(public.messages((public.threads() -> 0 ->> 'id')::uuid) -> 'items' -> 0 -> 'event', null, 'an event of a private community does not leak through a message');
select public.mark_thread_read((public.threads() -> 0 ->> 'id')::uuid);
select is(public.threads() -> 0 ->> 'unread', '0', 'read');
select t.login('ana');
select is(public.messages((public.threads() -> 0 ->> 'id')::uuid) -> 'items' -> 0 ->> 'isSeen', 'true', 'and she knows it');
select is(public.get_community(t.x(1)) ->> 'role', 'founder', 'her role');
select is(public.get_community(t.x(1)) ->> 'points', '1', 'the points of the last hour');
select is(jsonb_typeof(public.get_event(t.x(5)) -> 'registeredLotId'), 'null', 'an absent lot is null, not missing');
select is(public.get_challenge(t.x(6)) ->> 'joined', 'true', 'who creates it takes part');
select is(public.notifications() -> 'items' -> 0 -> 'actor' ->> 'name', null, 'a request that was answered leaves the list');

select t.login('bia');
select is(public.notifications() -> 'items' -> 0 -> 'actor' ->> 'name', 'Ana Teste', 'and who accepted shows up in the other');
select t.login('caio');
select is(t.ids(public.feed() -> 'items', 'type'), '{photo}', 'a stranger sees only what is public');
select throws_ok($$select public.get_activity(t.x(2))$$, 'P0001', 'not_found', 'not by the link either');
select throws_ok($$select public.get_event(t.x(5))$$, 'P0001', 'not_found', 'nor a private event');
select throws_ok($$select public.get_challenge(t.x(6))$$, 'P0001', 'not_found', 'nor its challenge');
select throws_ok($$select public.messages((select id from public.threads limit 1))$$, 'P0001', 'not_found', 'nor a conversation');
select is(public.get_community(t.x(1)) -> 'people', '[]', 'the card, without the people');
select is(public.community_people(t.x(1)), '[]', 'nor by the list');
select is(public.posts_by(community => t.x(1)), '[]', 'nor its posts');
select is(t.names(public.search('ana') -> 'people'), '{Ana}', 'finds a person');
select is(t.ids(public.search('joao') -> 'posts'), array[t.x(3)::text], 'joao finds João');
select is(public.search('%%') -> 'people', '[]', 'a wildcard is only text');

select t.login('davi');
select is(public.feed() -> 'items', '[]', 'who was blocked sees nothing');
select is(t.names(public.search('ana') -> 'people'), '{}', 'finds nobody');
select ok(not 'Ana' = any (t.names(public.suggestions() -> 'items')), 'gets no suggestion');
select throws_ok($$select public.get_user(t.id('ana'))$$, 'P0001', 'not_found', 'nor the profile');
select throws_ok($$select public.comments(t.x(3))$$, 'P0001', 'not_found', 'nor the comments');

-- Sections and mutes
select t.login('ana'); select public.set_section_visibility('{"activity":"private"}');
select t.login('bia');
select is(public.activities(t.id('ana')), '[]', 'a closed section');
select is(t.ids(public.feed() -> 'items', 'type'), '{photo}', 'also leaves the feed');
select is(public.get_user(t.id('ana')) -> 'visibility' ->> 'activity', 'private', 'and says it is closed');
insert into public.mutes values (t.id('bia'), t.id('ana'));
select is(public.feed() -> 'items', '[]', 'muted, out of the feed');
select is(t.names(public.my_network('muted')), '{Ana}', 'and in the list of muted');

-- Pages: every post once, even with the same date.
select t.login('caio');
do $$ begin for n in 1..19 loop perform public.publish_post(t.x(100 + n), '{"type":"photo","sport":"run","text":"x"}'); end loop; end $$;
select t.root();
create function t.walk(tab text) returns uuid[] language plpgsql as $$
declare mark text; page jsonb; all_ uuid[] := '{}'; begin
  loop
    page := public.feed(tab, mark); all_ := all_ || t.ids(page -> 'items')::uuid[]; mark := page ->> 'nextCursor';
    exit when mark is null or cardinality(all_) > 100;
  end loop; return all_; end $$;
grant execute on function t.walk(text) to authenticated; select t.login('caio');
select is((select count(distinct x)::int from unnest(t.walk(tab)) x), n, tab || ': nothing is missing') from (values ('forYou', 20), ('following', 19)) c (tab, n);
select is((select count(*)::int from unnest(t.walk(tab)) x), n, tab || ': nothing repeats') from (values ('forYou', 20), ('following', 19)) c (tab, n);
select t.root();
select * from finish();
rollback;
