-- One account does not spend what belongs to everybody.
begin;
\ir helpers/world.psql
select no_plan();

select t.root();
update auth.users set encrypted_password = 'old' where id = t.id('ana');
select lives_ok(format($$update auth.users set encrypted_password = 'p%s' where id = t.id('ana')$$, n), 'new password ' || n)
from generate_series(1, 5) n;
select throws_ok($$update auth.users set encrypted_password = 'p6' where id = t.id('ana')$$, 'P0001', 'rate_limited', 'the sixth of the day is refused');
select lives_ok($$update auth.users set last_sign_in_at = now() where id = t.id('ana')$$, 'and she still enters');

update auth.users set email_change_sent_at = now() - interval '2 minutes' where id = t.id('bia');
update auth.users set email_change_sent_at = now() - interval '1 minute' where id = t.id('bia');
select ok((select email_change_sent_at < now() from auth.users where id = t.id('bia')), 'two changes of address follow the common wait');
update auth.users set email_change_sent_at = now() where id = t.id('bia');
select ok((select email_change_sent_at > now() + interval '23 hours' from auth.users where id = t.id('bia')), 'the third makes the next one wait a day');

update auth.users set reauthentication_token = 'abc', reauthentication_sent_at = now() where id = t.id('caio');
select ok((select reauthentication_token = '' and reauthentication_sent_at > now() from auth.users where id = t.id('caio')), 'the code that nobody uses is worth nothing');

select lives_ok($$select public.guess_password(t.id('ana'))$$, 'try ' || n) from generate_series(1, 5) n;
select throws_ok($$select public.guess_password(t.id('ana'))$$, 'P0001', 'rate_limited', 'no more guesses in this hour');
select t.login('ana');
select throws_ok($$select public.guess_password(t.id('bia'))$$, '42501', null, 'and nobody spends the tries of another person');

select lives_ok($$select public.set_consent('devices', '1', true)$$, 'yes ' || n) from generate_series(1, 20) n;
select throws_ok($$select public.set_consent('devices', '1', true)$$, 'P0001', 'rate_limited', 'a yes has a limit');
select lives_ok($$select public.set_consent('devices', '1', false)$$, 'a no always passes');
select * from finish();
rollback;
