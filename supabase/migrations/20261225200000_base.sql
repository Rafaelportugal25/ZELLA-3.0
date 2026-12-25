-- Schemas:
--   public  what the API exposes. Tables have RLS; functions run with the rights of the caller.
--   rpc     bodies of the public functions, with the rights of the owner. Not exposed.
--   app     helpers of the policies and of the functions. Not exposed.
--   health  sensitive data (LGPD, art. 11). Not exposed; only functions reach it.
create schema app;
create schema rpc;
create schema health;
revoke all on schema app, rpc, health from public;
grant usage on schema app, rpc to authenticated, service_role;
grant usage on schema health to service_role;

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;

-- Nothing is reachable until a migration says so.
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant execute on functions to service_role;

create type public.sport_id as enum ('run', 'cycling', 'hyrox', 'crossfit', 'triathlon', 'swim',
  'strength', 'padel', 'beach_tennis', 'tennis', 'soccer', 'yoga');
create type public.city_id as enum ('rj', 'sp');
create type public.level as enum ('beginner', 'intermediate', 'advanced');
create type public.training_time as enum ('early', 'lunch', 'evening', 'weekend');
create type public.device_id as enum ('apple_health', 'health_connect', 'garmin', 'whoop', 'oura');
create type public.goal_kind as enum ('faster_stronger', 'race', 'consistency', 'lose_weight',
  'compete', 'meet_people');
create type public.profile_section as enum ('activity', 'resume', 'records', 'medals',
  'recommendations', 'health');
-- From the most open to the most closed: greatest() gives the stricter of two.
create type public.visibility as enum ('public', 'connections', 'private');
create type public.account_status as enum ('active', 'suspended', 'underage');
create type public.content_state as enum ('visible', 'under_review', 'removed');
create type public.activity_source as enum ('watch', 'live', 'manual');
create type public.post_type as enum ('workout', 'achievement', 'checkin', 'photo', 'news', 'media',
  'community');
create type public.xp_reason as enum ('workout', 'checkin', 'streak', 'challenge', 'community');
create type public.member_role as enum ('founder', 'moderator', 'member');
create type public.member_state as enum ('active', 'pending');
create type public.challenge_unit as enum ('km', 'h', 'workouts');
create type public.notification_kind as enum ('kudos', 'comment', 'connection', 'event',
  'community', 'plan', 'record', 'moderation');
create type public.report_target as enum ('post', 'comment', 'story', 'message', 'profile',
  'community', 'event');
create type public.report_reason as enum ('spam', 'harassment', 'hate', 'nudity', 'violence',
  'self_harm', 'minor_safety', 'fraud', 'other');
create type public.order_state as enum ('reserved', 'processing', 'paid', 'expired', 'refunded',
  'failed', 'disputed');

/* ---------- Pure helpers ---------- */

create function app.plain(value text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, value));
$$;

-- The API turns the message into a ServiceError.
create function app.fail(code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception '%', code using errcode = 'P0001';
end $$;

-- "Today" is the one in Brazil, wherever the server is.
create function app.local_day(moment timestamptz) returns date
language sql stable parallel safe set search_path = '' as $$
  select (moment at time zone 'America/Sao_Paulo')::date;
$$;

-- One row of values, none of them missing. Otherwise {null} would pass every check below.
create function app.is_list(list anycompatiblearray) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select case when coalesce(array_ndims(list), 1) = 1 then array_position(list, null) is null else false end;
$$;

-- A picture of the app, or a file in the folder of its owner.
create function app.is_image(ref text, owner uuid) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select ref is null
    or ref ~ '^(photo|cover):[a-z0-9_-]{1,40}$'
    or ref ~ ('^storage:(avatars|covers|posts|stories)/' || owner || '/[a-z0-9-]{1,64}\.(jpg|webp)$');
$$;
create function app.are_images(refs text[], owner uuid) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select app.is_list(refs) and coalesce(bool_and(app.is_image(ref, owner)), true) from unnest(refs) ref;
$$;
create function app.is_cover(cover jsonb, owner uuid) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select cover is null or (
    jsonb_typeof(cover) = 'object'
    and cover - array['seed', 'sport'] = '{}'
    and app.is_image(cover ->> 'seed', owner)
    and cover ->> 'seed' is not null
    and (cover ->> 'sport')::public.sport_id is not null
  );
$$;
-- Addresses without the protocol, so nobody saves "javascript:".
create function app.are_links(links text[]) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select app.is_list(links) and coalesce(bool_and(
    length(link) <= 200 and link ~* '^([a-z0-9-]+\.)+[a-z]{2,}(/[^\s<>"'']*)?$'
  ), true) from unnest(links) link;
$$;
create function app.are_short(texts text[], max_length int) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select app.is_list(texts) and coalesce(bool_and(length(item) between 1 and max_length), true) from unnest(texts) item;
$$;

create function app.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
