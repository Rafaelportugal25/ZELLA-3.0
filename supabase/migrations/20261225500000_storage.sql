/* Photos. Path: <owner>/<id>.jpg, and <owner>/<id>-s.jpg for the small one. */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  -- Shown to everybody who sees the profile, a community or an event.
  ('avatars', 'avatars', true, 1048576, '{image/jpeg}'),
  ('covers', 'covers', true, 3145728, '{image/jpeg}'),
  -- They follow who may see the post or the story: only by an address that expires.
  ('posts', 'posts', false, 3145728, '{image/jpeg}'),
  ('stories', 'stories', false, 3145728, '{image/jpeg}');

create index posts_images on public.posts using gin (images) where cardinality(images) > 0;
create index activities_photos on public.activities using gin (photos) where cardinality(photos) > 0;
create index story_frames_photo on public.story_frames (photo) where photo is not null;

-- Who sees the file is who sees what it was put in. Before that, only the owner.
create function app.can_see_file(bucket text, path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare ref text := 'storage:' || bucket || '/' || regexp_replace(path, '-s\.jpg$', '.jpg');
begin
  if auth.uid() is null then return false; end if;
  if split_part(path, '/', 1) = auth.uid()::text then return true; end if;
  return case bucket
    when 'posts' then exists (select from public.posts p where p.images @> array[ref] and app.can_see_post(p.id))
      or exists (select from public.activities a where a.photos @> array[ref]
        and app.can_see(a.user_id, a.visibility) and app.can_see_section(a.user_id, 'activity'))
    when 'stories' then exists (select from public.story_frames f where f.photo = ref
      and f.expires_at > now() and f.state = 'visible' and app.can_see(f.user_id, 'public'))
    else false end;
end $$;
-- 120 files a day are 60 photos.
create function app.may_upload(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.can_write() and path ~ ('^' || auth.uid() || '/[a-z0-9-]{1,64}\.jpg$')
    and (select count(*) from storage.objects o where o.owner_id = auth.uid()::text
      and o.created_at > now() - interval '1 day') < 120;
$$;
grant execute on function app.can_see_file(text, text), app.may_upload(text) to authenticated;

create policy "zella: seen with what it is in" on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'covers', 'posts', 'stories') and app.can_see_file(bucket_id, name));
create policy "zella: sent to the own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars', 'covers', 'posts', 'stories') and app.may_upload(name));
create policy "zella: erased by the owner" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'covers', 'posts', 'stories')
    and split_part(name, '/', 1) = (select auth.uid())::text);

-- Files that nothing points to: a post that was erased, an upload that was given up. The file can
-- only be erased through the Storage, so a function of the server asks for this list.
create function app.orphan_files(max_rows int default 500) returns table (bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name
  from storage.objects o
  cross join lateral (select 'storage:' || o.bucket_id || '/' || regexp_replace(o.name, '-s\.jpg$', '.jpg') as ref) r
  where o.bucket_id in ('avatars', 'covers', 'posts', 'stories')
    and o.created_at < now() - interval '1 day'
    and case o.bucket_id
      when 'avatars' then not exists (select from public.profiles p where p.id::text = split_part(o.name, '/', 1) and p.photo = r.ref)
      when 'covers' then not exists (select from public.profiles p where p.id::text = split_part(o.name, '/', 1) and p.cover ->> 'seed' = r.ref)
        and not exists (select from public.communities c where c.cover ->> 'seed' = r.ref)
      when 'posts' then not exists (select from public.posts p where p.images @> array[r.ref])
        and not exists (select from public.activities a where a.photos @> array[r.ref])
      else not exists (select from public.story_frames f where f.photo = r.ref) end
  order by o.created_at limit max_rows;
$$;
create function public.orphan_files() returns table (bucket text, path text)
language sql stable security invoker set search_path = '' as $$ select * from app.orphan_files(); $$;
revoke execute on function public.orphan_files(), app.orphan_files(int) from public, anon, authenticated;
grant execute on function public.orphan_files(), app.orphan_files(int) to service_role;

/* ---------- Calls from the database to the functions of the server ---------- */

create extension if not exists pg_net with schema extensions;
-- Born here and never leaves: the function asks whether the key it received is the right one.
insert into app.secrets values ('cron', extensions.gen_random_bytes(32));
create function app.is_cron_key(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select extensions.digest(key, 'sha256') = extensions.digest(encode(value, 'hex'), 'sha256')
  from app.secrets where name = 'cron';
$$;
create function public.is_cron_key(key text) returns boolean
language sql stable security invoker set search_path = '' as $$ select app.is_cron_key(key); $$;
revoke execute on function public.is_cron_key(text), app.is_cron_key(text) from public, anon, authenticated;
grant execute on function public.is_cron_key(text), app.is_cron_key(text) to service_role;
-- The address of the functions is of each environment: without it, nothing is called.
create function app.call_function(name text, body jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare base text := (select value #>> '{}' from app.settings where key = 'functions_url');
begin
  if base is null then return; end if;
  perform net.http_post(url := base || '/' || call_function.name, body := body, headers := jsonb_build_object(
    'content-type', 'application/json',
    'x-cron-key', (select encode(value, 'hex') from app.secrets s where s.name = 'cron')));
end $$;
revoke execute on function app.call_function(text, jsonb) from public, anon, authenticated;
select cron.schedule('clean-files', '20 6 * * *', $$select app.call_function('clean-files')$$);

revoke execute on all functions in schema app from public, anon;
