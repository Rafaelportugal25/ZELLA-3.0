-- A made-up workout: hiding the post does not take back the points. The team runs this by hand, in the SQL Editor
-- (security/MANUAL-DE-CRISE.md). The person is told, and what the workout said stays in the log.
create function app.annul_workout(workout uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.activities;
begin
  select * into a from public.activities where id = workout;
  if a.id is null then perform app.fail('not_found'); end if;
  perform app.lock_person(a.user_id);
  delete from public.activities where id = workout;
  perform app.set_xp(a.user_id, 'workout', workout::text, false);
  perform app.settle_streak(a.user_id);
  perform app.settle_challenges(a.user_id);
  perform app.settle_records(a.user_id);
  perform app.settle_medals(a.user_id);
  insert into public.audit_log (action, target, target_id, details) values ('workout.annul', 'activity', workout,
    jsonb_build_object('subject', a.user_id, 'sport', a.sport, 'seconds', a.duration_sec, 'km', a.distance_km, 'at', a.started_at));
  perform app.notify(a.user_id, 'moderation', null, 'annul:' || workout,
    'Um treino seu foi anulado por não seguir as regras, e os pontos dele saíram', null, '/xp');
end $$;
revoke execute on function app.annul_workout(uuid) from public, anon, authenticated;
