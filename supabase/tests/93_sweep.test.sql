-- Every function that the app can call, with every private thing of Ana, by everybody who should not
-- see it. A function that is made later enters here by itself.
begin;
\ir helpers/world.psql
select no_plan();

/* ---------- What is Ana's, with a word that nobody else has ---------- */
select t.login('bia');
select public.request_connection(t.id('ana'));
select t.login('ana');
select public.answer_connection(t.id('bia'), true);
select public.publish_activity(t.x(1), jsonb_build_object('sport', 'run', 'title', 'Xsegredox 1', 'startedAt',
  now() - interval '3 hours', 'durationSec', 1800, 'distanceKm', 5, 'visibility', 'private', 'source', 'live'));
select public.save_route(t.x(1), '[[-22.98,-43.22,0],[-22.99,-43.22,900],[-22.97,-43.22,1800]]');
select public.publish_activity(t.x(2), jsonb_build_object('sport', 'run', 'title', 'Xsegredox 2', 'startedAt',
  now() - interval '26 hours', 'durationSec', 1800, 'visibility', 'connections'));
select public.publish_post(t.x(4), '{"type":"photo","sport":"run","text":"Xsegredox 4"}');
select public.add_comment(t.x(5), t.x(4), 'Xsegredox 5');
select public.create_community(t.x(7), '{"name":"Clube fechado","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Só convidados","isPrivate":true}');
select public.create_challenge(t.x(8), jsonb_build_object('communityId', t.x(7), 'title', 'Xsegredox 8', 'sport', 'run',
  'unit', 'km', 'goal', 100, 'startsAt', now() - interval '1 day', 'endsAt', now() + interval '20 days'));
select public.create_event(t.x(9), jsonb_build_object('communityId', t.x(7), 'name', 'Xsegredox 9', 'sport', 'run',
  'neighborhood', 'Leblon', 'venue', 'Xsegredox', 'lat', -22.98, 'lng', -43.22, 'startsAt', now() + interval '1 hour',
  'level', 'all', 'description', 'Venha', 'capacity', 10, 'price', 0));
select public.publish_post(t.x(12), jsonb_build_object('type', 'photo', 'sport', 'run', 'text', 'Xsegredox 12'));
select public.send_message(t.x(10), public.thread_with(t.id('bia')), 'Xsegredox 10');
select public.send_message(t.x(11), (select id from public.threads where community_id = t.x(7)), 'Xsegredox 11');
select public.block(t.id('davi'));
select t.login('fefe');
select public.set_member(t.x(7), true);

select t.root();
-- The app has no closed post of its own yet, but the rules of the database already know both kinds.
update public.posts set visibility = 'connections' where id = t.x(4);
update public.posts set community_id = t.x(7) where id = t.x(12);
create temp table things as
  select t.x(n) as id from unnest(array[1, 2, 4, 5, 7, 8, 9, 10, 11, 12]) n
  union select id from public.threads union select id from public.posts where author_id = t.id('ana')
  union select t.id('ana');
/** All that is hers, in one line: what a stranger does cannot change it. */
create function t.hers() returns text language sql security definer as $$
  select md5(string_agg(x, '|' order by x)) from (
    select to_jsonb(a)::text from public.activities a where user_id = t.id('ana') union all
    select to_jsonb(r)::text from public.activity_routes r where activity_id = t.x(1) union all
    select (to_jsonb(p) - 'followers_count' - 'updated_at')::text from public.profiles p where id = t.id('ana') union all
    select to_jsonb(p)::text from public.posts p where author_id = t.id('ana') union all
    select to_jsonb(c)::text from public.comments c where author_id = t.id('ana') union all
    select to_jsonb(m)::text from public.messages m where author_id = t.id('ana') union all
    select to_jsonb(e)::text from public.events e where id = t.x(9) union all
    select (to_jsonb(c) - 'updated_at')::text from public.communities c where id = t.x(7) union all
    select to_jsonb(c)::text from public.challenges c where id = t.x(8) union all
    select to_jsonb(x)::text from public.xp_entries x where user_id = t.id('ana') union all
    select to_jsonb(x)::text from public.connections x where t.id('ana') in (low_id, high_id) and t.id('bia') in (low_id, high_id)
  ) all_ (x) $$;

/** Calls everything as somebody, each time inside a transaction that is undone. */
create function t.sweep(who text) returns table (fn text, thing uuid, problem text, calls int) language plpgsql as $$
declare f record; item record; sql text; answer text; before_ text := t.hers(); n int := 0; shot text;
begin
  for f in select p.oid, p.proname::text as name, p.proargnames as names, p.pronargs as args,
      array(select format_type(x, null) from unnest(p.proargtypes) with ordinality u (x, o) order by o) as types
    from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute') order by 2
  loop
    for item in select id from things loop
      select string_agg(case
          when ty = 'uuid' then format('%L::uuid', item.id)
          when ty = 'boolean' then 'true' when ty = 'integer' then '50'
          when ty = 'double precision' then '1' when ty = 'date' then 'current_date'
          when ty = 'timestamp with time zone' then 'null'
          when ty = 'jsonb' then format('%L::jsonb', jsonb_build_object('text', 'Mudei', 'title', 'Mudei', 'name', 'Mudei', 'kind', 'club',
            'type', 'photo', 'sport', 'run', 'sports', '["run"]'::jsonb, 'city', 'rj', 'neighborhood', 'Leblon', 'description', 'Mudei',
            'isPrivate', false, 'communityId', item.id, 'eventId', item.id, 'activityId', item.id, 'id', item.id))
          when ty like '%[]' then format('null::%s', ty)
          when ty = 'text' then '''Mudei'''
          else format('(enum_range(null::%s))[1]', ty) end, ', ' order by o)
      into sql from unnest(f.types) with ordinality x (ty, o);
      n := n + 1;
      begin
        perform t.login(who);
        begin
          execute format('select string_agg(x::text, '' '') from public.%I(%s) x', f.name, coalesce(sql, '')) into answer;
        exception when others then answer := '';
        end;
        shot := t.hers();
        raise exception using errcode = 'ZZ001', message = 'undo';
      exception when sqlstate 'ZZ001' then null;
      end;
      if answer ilike '%Xsegredox%' then fn := f.name; thing := item.id; problem := 'read'; calls := n; return next; end if;
      if shot is distinct from before_ then fn := f.name; thing := item.id; problem := 'changed'; calls := n; return next; end if;
      exit when not 'uuid' = any (f.types);
    end loop;
  end loop;
  perform t.root();
  fn := null; thing := null; problem := 'end'; calls := n; return next;
end $$;
grant execute on all functions in schema t to authenticated, anon;
grant select on things to authenticated, anon;

-- The control: who may see it does see it, or the sweep proves nothing.
select ok((select count(*) from t.sweep('bia') where problem = 'read') >= 5, 'a connection reads what is for her');
select ok((select count(*) from t.sweep('ana') where problem = 'changed') >= 5, 'and Ana changes what is hers');
select is_empty(format('select fn, thing, problem from t.sweep(%L) where fn is not null', who), who || ' reads and changes nothing')
from unnest(array['caio', 'davi', 'fefe', 'visitor']) who;
-- What a connection may do: like, block and end the connection.
select is_empty($$ select fn, thing, problem from t.sweep('bia') where problem = 'changed'
  and fn not in ('set_comment_like', 'block', 'remove_connection') $$, 'a connection changes nothing else');

/* ---------- The tables that the app writes directly ---------- */
select t.root();
insert into public.personal_records (user_id, sport, label, kind, value, date) values (t.id('ana'), 'run', '5 km', 'time', 1500, current_date);
insert into public.resume_items (user_id, kind, title, starts_at) values (t.id('ana'), 'race', 'Prova', now() - interval '1 year');
insert into public.plan_days (user_id, day) values (t.id('ana'), current_date);
insert into public.search_history (user_id, query) values (t.id('ana'), 'joelho');
insert into public.user_prefs (user_id) values (t.id('ana')) on conflict do nothing;
insert into public.saved_events values (t.id('ana'), t.x(9));
insert into public.saved_posts values (t.id('ana'), t.x(4));
insert into public.hidden_posts values (t.id('ana'), t.x(12));
-- Records, medals and the sport resume are open to all until the person closes them. She closes them.
insert into public.profile_visibility (user_id, section, visibility)
  select t.id('ana'), s, 'private' from unnest(enum_range(null::public.profile_section)) s
  on conflict (user_id, section) do update set visibility = 'private';
create temp table open_tables as
  select c.table_name::text as name, bool_or(privilege_type = 'INSERT') as writes from information_schema.column_privileges c
  where c.table_schema = 'public' and c.grantee = 'authenticated' group by 1;
grant select on open_tables to authenticated, anon;

/** Tries to read, change, erase and create, as somebody, what is of somebody else. */
create function t.tables(who text) returns setof text language plpgsql as $$
declare tab record; own text; n bigint; col text;
begin
  for tab in select o.*, (select k.column_name::text from information_schema.columns k where k.table_schema = 'public'
      and k.table_name = o.name and k.column_name in ('user_id', 'id', 'muter_id', 'viewer_id') order by k.column_name <> 'user_id', k.column_name = 'id' limit 1) as owner from open_tables o
  loop
    continue when tab.owner is null;
    own := format('%I = %L', tab.owner, t.id('ana'));
    perform t.login(who);
    begin execute format('select count(*) from public.%I where %s', tab.name, own) into n;
      if n > 0 and tab.name <> 'profiles' then return next tab.name || ': read'; end if;
    exception when insufficient_privilege then null; end;
    begin execute format('delete from public.%I where %s', tab.name, own); get diagnostics n = row_count;
      if n > 0 then return next tab.name || ': erased'; end if;
    exception when insufficient_privilege then null; end;
    for col in select column_name from information_schema.column_privileges p where p.table_schema = 'public'
      and p.table_name = tab.name and p.grantee = 'authenticated' and p.privilege_type = 'UPDATE' loop
      begin execute format('update public.%I set %I = %I where %s', tab.name, col, col, own); get diagnostics n = row_count;
        if n > 0 then return next tab.name || '.' || col || ': changed'; end if;
      exception when insufficient_privilege then null; end;
    end loop;
    if tab.writes and tab.owner <> 'id' then
      begin execute format('insert into public.%I (%I) values (%L)', tab.name, tab.owner, t.id('ana'));
        return next tab.name || ': created';
      exception when insufficient_privilege then null;
        -- Any other error means that the rule let it through and something else stopped it.
        when others then return next tab.name || ': created, ' || sqlerrm; end;
    end if;
  end loop;
  perform t.root();
end $$;
grant execute on function t.tables to authenticated, anon;
select ok((select count(*) from open_tables) >= 15, 'there are tables to try');
select is_empty(format('select x from t.tables(%L) x where x <> %L', who, case who when 'bia' then 'thread_members: read' else '' end),
  who || ' does nothing to the rows of Ana')
from unnest(array['bia', 'caio', 'davi', 'fefe', 'visitor']) who;
select isnt_empty($$ select t.tables('ana') $$, 'and Ana does, so the question was right');

/* ---------- What nobody gives to themselves ---------- */
select t.root();
select is_empty(
  $$ select table_name || '.' || column_name from information_schema.column_privileges
     where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('INSERT', 'UPDATE')
       and column_name ~ '^(xp|role|status|is_pro|plan|points|is_staff|is_verified|verified|state|amount|onboarded|.*_count)$' $$,
  'no score, role, plan or seal is written by the app'
);
select is_empty(
  $$ select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'app', 'rpc', 'health') and has_function_privilege('anon', p.oid, 'execute')
       and has_schema_privilege('anon', n.oid, 'usage')
       -- Runs before every request, a visitor's too, and only looks at the session.
       and p.oid <> 'app.before_request()'::regprocedure $$,
  'a visitor calls nothing'
);

select t.root();
select * from finish();
rollback;
