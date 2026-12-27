-- What a second try to break in found: one account could spend the e-mails of everybody, guess a
-- password without the check for people, and write rows without end.

/* ---------- E-mails of the account ---------- */

-- The server of accounts asks for the check for people when somebody enters or signs up, but not from
-- who is already in: a program with one account could send e-mails until nobody else received any.
create function app.slow_account_mail() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Each new password sends a notice. The error undoes the change, so nothing is sent.
  if old.encrypted_password <> '' and new.encrypted_password is distinct from old.encrypted_password then
    perform app.hit_for(new.id, 'password', 5, interval '1 day');
  end if;
  -- These two send before they write here, and an error would undo the time of the last one, which is
  -- what makes the server wait. So the last one of the day is written as if it were of tomorrow.
  if new.email_change_sent_at is distinct from old.email_change_sent_at and new.email_change_sent_at is not null then
    begin
      perform app.hit_for(new.id, 'email_change', 2, interval '1 day');
    exception when raise_exception then
      new.email_change_sent_at := now() + interval '1 day';
    end;
  end if;
  -- The app never asks for this code: it is worth nothing, and goes once a day.
  if new.reauthentication_sent_at is distinct from old.reauthentication_sent_at and new.reauthentication_sent_at is not null then
    new.reauthentication_token := '';
    new.reauthentication_sent_at := now() + interval '1 day';
  end if;
  return new;
end $$;
revoke execute on function app.slow_account_mail() from public, anon, authenticated;
create trigger slow_account_mail before update on auth.users
  for each row execute function app.slow_account_mail();

/* ---------- Passwords ---------- */

-- Erasing the account asks for the password without the check for people. Counted before looking.
create function app.guess_password(person uuid) returns void
language sql security definer set search_path = '' as $$
  select app.hit_for(person, 'guess', 5, interval '1 hour');
$$;
create function public.guess_password(person uuid) returns void
language sql security invoker set search_path = '' as $$ select app.guess_password(person); $$;
revoke execute on function app.guess_password(uuid), public.guess_password(uuid) from public, anon, authenticated;
grant execute on function app.guess_password(uuid), public.guess_password(uuid) to service_role;

/* ---------- Rows ---------- */

-- Each yes is kept, so there is a limit. A no always passes.
create or replace function rpc.set_consent(kind text, version text, granted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if granted then perform app.hit('consent', 20, interval '1 day'); end if;
  perform app.lock_person(auth.uid());
  update public.consents c set revoked_at = now() where c.user_id = auth.uid() and c.revoked_at is null
    and (c.kind = set_consent.kind or (not granted and set_consent.kind = 'health' and c.kind = 'devices'));
  if granted then
    insert into public.consents (user_id, kind, version) values (auth.uid(), kind, left(version, 20));
  elsif kind in ('health', 'devices') then
    delete from health.health_days where user_id = auth.uid();
    delete from health.device_connections where user_id = auth.uid();
    if kind = 'health' then delete from public.coach_messages where user_id = auth.uid(); end if;
  end if;
end $$;

-- Nobody but the server reaches it. The lock is there for the day when somebody opens the schema.
alter table app.checked_files enable row level security;

select app.expose();
