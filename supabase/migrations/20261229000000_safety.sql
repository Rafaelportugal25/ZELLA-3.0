-- What a try to break in found: names that pretend to be the team, and files that are not photos.

/* ---------- Names ---------- */

-- Letters nobody sees, letters that turn the text around, and two alphabets in one name are how one
-- name passes for another. U+200D stays: it holds emojis together.
create function app.is_clear_name(name text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select name !~ '[\u0001-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u180E\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0]'
    and not (name ~* '[a-z]' and name ~ '[\u0370-\u052F]');
$$;
-- Only the team speaks for ZELLA. Zélia and Zeila are names of people. A club may say that it has a
-- moderator; a person called "Moderador" is pretending.
create function app.is_team_name(name text, is_person boolean) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select app.plain(name) ~ '\mzella\M'
    or is_person and app.plain(name) ~ '\m(admin|administrador|administradora|administracao|moderador|moderadora|moderacao|suporte)\M'
    or regexp_replace(app.plain(name), '[^a-z0-9]', '', 'g') ~ '^(equipe|time|app|suporte|oficial)?[z2]e(ll|11|l1|1l|ii)a(app|oficial|suporte|sports|pro)?$';
$$;

create function app.check_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The server itself may use any name.
  if tg_op = 'UPDATE' and (new.name is not distinct from old.name or auth.uid() is null) then return new; end if;
  if app.is_clear_name(new.name) and (app.is_staff() or not app.is_team_name(new.name, tg_table_name = 'profiles')) then return new; end if;
  -- An account is born with the name typed at the sign-up, before anybody is signed in.
  if tg_table_name = 'profiles' and tg_op = 'INSERT' then
    new.name := 'Atleta';
    return new;
  end if;
  perform app.fail('name_reserved');
  return null;
end $$;
revoke execute on function app.is_clear_name(text), app.is_team_name(text, boolean), app.check_name() from public, anon, authenticated;

create trigger check_name before insert or update of name on public.profiles
  for each row execute function app.check_name();
create trigger check_name before insert or update of name on public.communities
  for each row execute function app.check_name();
create trigger check_name before insert or update of name on public.events
  for each row execute function app.check_name();

/* ---------- Files ---------- */

-- The Storage believes the kind that the sender tells. So the server opens each new file, and what is
-- not a photo is erased. A file never changes after it is sent: looking once is enough.
create table app.checked_files (
  file_id uuid primary key,
  checked_at timestamptz not null default now()
);
create function app.files_to_check(max_rows int default 200) returns table (id uuid, bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select o.id, o.bucket_id, o.name from storage.objects o
  where o.bucket_id in ('avatars', 'covers', 'posts', 'stories')
    and not exists (select from app.checked_files c where c.file_id = o.id)
  order by o.created_at limit max_rows;
$$;
create function app.mark_checked(files uuid[]) returns void
language sql security definer set search_path = '' as $$
  insert into app.checked_files (file_id) select unnest(files) on conflict do nothing;
  delete from app.checked_files c where c.checked_at < now() - interval '1 day'
    and not exists (select from storage.objects o where o.id = c.file_id);
$$;
create function public.files_to_check() returns table (id uuid, bucket text, path text)
language sql stable security invoker set search_path = '' as $$ select * from app.files_to_check(); $$;
create function public.mark_checked(files uuid[]) returns void
language sql security invoker set search_path = '' as $$ select app.mark_checked(files); $$;
revoke execute on function app.files_to_check(int), app.mark_checked(uuid[]), public.files_to_check(), public.mark_checked(uuid[])
  from public, anon, authenticated;
grant execute on function app.files_to_check(int), app.mark_checked(uuid[]), public.files_to_check(), public.mark_checked(uuid[])
  to service_role;

-- Every minute, and only when something arrived.
select cron.schedule('check-files', '* * * * *',
  $$select app.call_function('clean-files', '{"job":"check"}') where exists (select from app.files_to_check(1))$$);
