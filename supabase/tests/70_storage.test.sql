-- Files follow what they are in.
begin;
\ir helpers/world.psql
select no_plan();
create function t.put(bucket text, who text, n int, small boolean default false) returns void language sql as $$
  insert into storage.objects (bucket_id, name, owner_id) values (bucket, t.id(who) || '/' || t.x(n) || case when small then '-s' else '' end || '.jpg', auth.uid()::text) $$;
create function t.ref(bucket text, who text, n int) returns text language sql stable as $$ select 'storage:' || bucket || '/' || t.id(who) || '/' || t.x(n) || '.jpg' $$;
create function t.sees(n int) returns int language sql stable as $$ select count(*)::int from storage.objects where name like '%' || t.x(n) || '%' $$;
grant execute on all functions in schema t to authenticated, anon;

select t.login('ana'); select public.request_connection(t.id('bia'));
select t.login('bia'); select public.answer_connection(t.id('ana'), true);
select t.login('ana'); select public.block(t.id('davi'));
select t.put('posts', 'ana', 1); select t.put('posts', 'ana', 1, true); select t.put('posts', 'ana', 2); select t.put('stories', 'ana', 3);
select throws_ok($$select t.put('posts', 'bia', 9)$$, '42501', null, 'nobody sends to the folder of another');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('posts', t.id('ana') || '/../x.jpg')$$, '42501', null, 'nor a name with a path in it');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('posts', t.id('ana') || '/x.svg')$$, '42501', null, 'nor another kind of file');
select t.login('bia'); select is(t.sees(1), 0, 'a photo that was not published is only of the owner');
select t.login('ana');
select public.publish_post(t.x(10), jsonb_build_object('type', 'photo', 'sport', 'run', 'images', jsonb_build_array(t.ref('posts', 'ana', 1))));
select throws_ok($$select public.publish_post(t.x(12), jsonb_build_object('type', 'photo', 'sport', 'run', 'images', jsonb_build_array(t.ref('posts', 'bia', 1))))$$,
  '23514', null, 'nobody publishes the photo of another');
select public.publish_activity(t.x(11), jsonb_build_object('sport', 'run', 'title', 'x', 'startedAt', now() - interval '1 hour', 'durationSec', 900,
  'visibility', 'connections', 'photos', jsonb_build_array(t.ref('posts', 'ana', 2))));
select public.add_story(t.x(13), jsonb_build_object('sport', 'run', 'text', '', 'photo', t.ref('stories', 'ana', 3)));
select t.login('caio');
select is(t.sees(1), 2, 'published: big and small'); select is(t.sees(2), 0, 'only for connections'); select is(t.sees(3), 1, 'a story of today');
select t.login('bia'); select is(t.sees(2), 1, 'a connection sees it');
-- Its post is under review: the workout is not a way around it.
select t.root(); update public.posts set state = 'under_review' where activity_id = t.x(11);
select t.login('bia'); select is(t.sees(2), 0, 'nor the photo of a workout under review');
select throws_ok($$select public.get_activity(t.x(11))$$, 'P0001', 'not_found', 'nor the workout');
select is(jsonb_array_length(public.activities(t.id('ana'))), 0, 'nor in the history');
select is((select count(*)::int from public.activities where id = t.x(11)), 0, 'nor in the table');
select t.login('ana'); select is(jsonb_array_length(public.activities()), 1, 'its owner still sees it'); select is(t.sees(2), 1, 'with the photo');
select t.root(); update public.posts set state = 'visible' where activity_id = t.x(11);
select t.login('ana');
set local storage.allow_delete_query = 'true';
delete from storage.objects where name like '%' || t.x(2) || '%';
select is(t.sees(2), 1, 'nobody erases a file by hand, to send without a limit');
select t.login('davi'); select is(t.sees(1) + t.sees(2) + t.sees(3), 0, 'a blocked person sees nothing');
select t.login('visitor'); select is(t.sees(1) + t.sees(3), 0, 'nor a visitor');
select t.root(); update public.story_frames set expires_at = now() - interval '1 minute';
select t.login('caio'); select is(t.sees(3), 0, 'yesterday''s story is over');
select t.login('ana'); select public.delete_post(t.x(10));
select t.root(); update storage.objects set created_at = now() - interval '2 days';
select is((select count(*)::int from app.orphan_files() where path like '%' || t.x(1) || '%'), 2, 'what was erased leaves two files behind');
select is((select count(*)::int from app.orphan_files() where path like '%' || t.x(2) || '%'), 0, 'what is in use stays');
select t.login('ana');
select throws_ok($$select * from public.orphan_files()$$, '42501', null, 'the list is only for the server');
select throws_ok($$select public.is_cron_key('x')$$, '42501', null, 'and so is the key');
select * from finish();
rollback;
