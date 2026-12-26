-- Names that pretend to be the team, and files that are not what they say.
begin;
\ir helpers/world.psql
select no_plan();

select t.login('ana');
select throws_ok(format($$update public.profiles set name = %L where id = t.id('ana')$$, name), 'P0001', 'name_reserved', 'refused: ' || what)
from (values ('ZELLA', 'the brand'), ('Equipe Zella', 'the team'), ('Suporte', 'the support'), ('Moderação', 'the moderation'),
  ('Z e l l a', 'the brand with spaces'), ('Ze11a Oficial', 'the brand with numbers'), (U&'\202Eana', 'text turned around'),
  (U&'an\200Ba', 'a letter nobody sees'), (U&'Z\0435lla', 'two alphabets')) x (name, what);
select lives_ok(format($$update public.profiles set name = %L where id = t.id('ana')$$, name), 'accepted: ' || name)
from (values ('Zélia Duarte'), ('Zeila'), ('Rozella Lima'), ('Анна')) x (name);
select throws_ok($$select public.create_community(t.x(1), '{"name":"ZELLA Oficial","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x"}')$$,
  'P0001', 'name_reserved', 'nor a community');
select lives_ok($$select public.create_community(t.x(2), '{"name":"Treino com moderador","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x"}')$$, 'which may say that it has a moderator');

select t.root();
insert into auth.users (id, email, raw_user_meta_data, aud, role) values (t.x(5), 'x@test.local',
  '{"name":"Equipe ZELLA","birth_date":"1990-01-01","terms_version":"1"}', 'authenticated', 'authenticated');
select is((select name from public.profiles where id = t.x(5)), 'Atleta', 'an account is not born with the name of the team');

insert into storage.objects (id, bucket_id, name) values (t.x(6), 'posts', t.id('ana') || '/a.jpg'), (t.x(7), 'posts', t.id('ana') || '/b.jpg');
select is((select count(*)::int from app.files_to_check() where id in (t.x(6), t.x(7))), 2, 'new files wait to be opened');
select app.mark_checked(array[t.x(6)]);
select is((select count(*)::int from app.files_to_check() where id in (t.x(6), t.x(7))), 1, 'and are opened once');
select is((select count(*)::int from cron.job where jobname = 'check-files'), 1, 'every minute');
select t.login('ana');
select throws_ok($$select * from public.files_to_check()$$, '42501', null, 'the list is only for the server');
select throws_ok($$select public.mark_checked(array[t.x(7)])$$, '42501', null, 'and nobody says that a file was opened');
select * from finish();
rollback;
