-- Copying the whole network, one profile at a time. An account could read the list of everybody's
-- identifiers straight from the tables, and then open each profile without a limit.

-- The app reads other people by the functions, that choose what to show. Straight from the table, only your own.
drop policy "seen by who may see the person" on public.profiles;
create policy "own" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy "follows the section" on public.personal_records;
create policy "own" on public.personal_records for select to authenticated using (user_id = (select auth.uid()));
drop policy "follows the section" on public.resume_items;
create policy "own" on public.resume_items for select to authenticated using (user_id = (select auth.uid()));

-- Far above what a person does, far below what a program needs. These two now write a counter, so they are volatile.
alter function rpc.get_user(uuid) set schema app;
revoke execute on function app.get_user(uuid) from public, anon, authenticated;
create function rpc.get_user(person uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if person is not null and person is distinct from auth.uid() then
    perform app.require_me();
    perform app.hit('profile', 300, interval '1 hour');
  end if;
  return app.get_user(person);
end $$;

alter function rpc.search(text, public.sport_id[]) set schema app;
revoke execute on function app.search(text, public.sport_id[]) from public, anon, authenticated;
create function rpc.search(query text, sports public.sport_id[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_me();
  perform app.hit('search', 600, interval '1 hour');
  return app.search(query, sports);
end $$;

select app.expose();
