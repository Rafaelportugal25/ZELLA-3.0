/* Payments. The database never talks to Stripe: the functions of the server do, and write here what
   Stripe confirmed. Prices are in cents. */

insert into app.settings values
  -- The three switches. Off, nothing is sold.
  ('pro_open', 'false'), ('paid_events', 'false'),
  ('pro_offer', '{"monthly": 2990, "yearly": 29900, "trialDays": 7}')
on conflict do nothing;

-- Who is who in Stripe.
create table app.customers (
  user_id uuid primary key references public.profiles on delete cascade,
  stripe_id text not null unique,
  created_at timestamptz not null default now()
);
create table app.sellers (
  user_id uuid primary key references public.profiles on delete cascade,
  stripe_account text not null unique,
  -- Stripe approved the registration: the money can go there.
  ready boolean not null default false,
  checked_at timestamptz not null default now()
);
alter table app.customers enable row level security;
alter table app.sellers enable row level security;
-- Payment pages of Pro that were opened: whoever paid and closed the browser is found by the hourly check.
create table app.checkouts (
  session text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index on app.checkouts (user_id);
create index on app.checkouts (created_at);
alter table app.checkouts enable row level security;
revoke all on app.customers, app.sellers, app.checkouts from public, anon, authenticated;

alter table public.event_orders
  -- The proof of the sale outlives the event and the lot, as it outlives the buyer.
  alter column event_id drop not null, alter column lot_id drop not null,
  drop constraint event_orders_event_id_fkey, drop constraint event_orders_lot_id_fkey,
  add foreign key (event_id) references public.events on delete set null,
  add foreign key (lot_id) references public.event_lots on delete set null,
  add column event_name text not null default '',
  add column seller_account text,
  add column stripe_charge_id text unique,
  add column paid_at timestamptz,
  add column refund_wanted_at timestamptz,
  add column refund_reason text check (refund_reason in ('person', 'event_cancelled', 'event_removed', 'no_seat', 'account')),
  -- Money on its way to who organizes, or already there. Emptied only when Stripe confirms it came back.
  add column stripe_transfer_id text unique,
  add column transfer_claimed_at timestamptz,
  -- Clear refusals of Stripe. Each new try needs a new key, or Stripe repeats the old answer for a day.
  add column attempts int not null default 0,
  add column tried_at timestamptz,
  -- When the event ended, for the payout of one that was erased afterwards.
  add column event_ended_at timestamptz,
  -- Takes a seat of the lot while it is not a presence yet.
  add column holds_seat boolean not null default false;
create index on public.event_orders (refund_wanted_at) where refund_wanted_at is not null and state in ('paid', 'processing');
create index on public.event_orders (paid_at) where state = 'paid' and stripe_transfer_id is null;
alter table public.entitlements add column seen_at timestamptz not null default '-infinity',
  -- The bank holds the money of this month: no access until it decides.
  add column on_hold boolean not null default false;
create or replace function app.is_pro(person uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.entitlements
    where user_id = person and is_active and not on_hold
      and (current_period_end is null or current_period_end > now() - interval '1 day')
  );
$$;

-- Who paid sees the event while it is under review, after leaving the community, and whoever blocked whom.
create or replace function app.can_see_event(event uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.is_adult() and exists (
    select from public.events e
    where e.id = event and (
      ((e.state = 'visible' or e.created_by = auth.uid())
        and (e.created_by is null or not app.is_blocked(auth.uid(), e.created_by))
        and app.can_see_inside(e.community_id))
      or (e.state <> 'removed' and exists (select from public.event_orders where event_id = e.id and user_id = auth.uid()
        and state in ('paid', 'disputed'))))
  );
$$;

/* ---------- Seats ---------- */

create function app.held_seats(event uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.event_orders where event_id = event and holds_seat;
$$;
-- Gives the seat of an order back. The caller holds the row of the event.
create function app.release_seat(order_ uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare lot uuid;
begin
  update public.event_orders set holds_seat = false where id = order_ and holds_seat returning lot_id into lot;
  if found then update public.event_lots set taken = taken - 1 where id = lot; end if;
end $$;

-- A seat for somebody who comes by "Eu vou": the ones on hold for a payment are not free.
create or replace function app.take_seat(event uuid, person uuid, lot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare target public.events; chosen public.event_lots;
begin
  select * into target from public.events where id = event for update;
  if exists (select from public.event_rsvps where event_id = event and user_id = person) then
    if lot is not null then
      update public.event_lots l set taken = taken + 1 where l.id = lot
        and exists (select from public.event_rsvps r where r.event_id = event and r.user_id = person and r.lot_id is null);
      update public.event_rsvps set lot_id = lot where event_id = event and user_id = person and lot_id is null;
    end if;
    return;
  end if;
  if target.cancelled_at is not null or target.ends_at < now() then perform app.fail('not_allowed'); end if;
  if target.going_count + app.held_seats(event) >= target.capacity then perform app.fail('sold_out'); end if;
  if lot is not null then
    select * into chosen from public.event_lots where id = lot and event_id = event for update;
    if chosen.id is null then perform app.fail('not_found'); end if;
    if chosen.taken >= chosen.quantity then perform app.fail('sold_out'); end if;
  end if;
  insert into public.event_rsvps (event_id, user_id, lot_id) values (event, person, lot);
end $$;

-- Whether the money comes back when the person gives up: until 48 hours before, or in the 7 days
-- after buying when the event has not started.
create function app.is_refundable(o public.event_orders) returns boolean
language sql stable security definer set search_path = '' as $$
  select o.state = 'paid' and o.refund_wanted_at is null and o.stripe_transfer_id is null
    and exists (select from public.events e where e.id = o.event_id and e.starts_at > now()
      and (e.starts_at > now() + interval '48 hours' or o.paid_at > now() - interval '7 days'))
    and not exists (select from public.event_checkins c where c.event_id = o.event_id and c.user_id = o.user_id);
$$;

-- Keeps a seat for 35 minutes: longer than the payment page, that lives 31. The price, the lot and
-- the fee are the ones written here, whatever the app says. Asking again gives the same order.
create function rpc.reserve_seat(event uuid, lot uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.events; chosen public.event_lots; o public.event_orders; seller text;
begin
  if app.setting('paid_events') is distinct from 'true'::jsonb then perform app.fail('payments_off'); end if;
  if not app.can_see_event(event) then perform app.fail('not_found'); end if;
  perform app.hit('order', 20, '1 day');
  select * into target from public.events where id = event for update;
  select * into o from public.event_orders x where x.event_id = event and x.user_id = me
    and x.state in ('reserved', 'processing', 'paid', 'disputed') for update;
  if o.state = 'reserved' and o.reserved_until < now() then
    -- The money may be on its way: the server asks Stripe before the seat goes back.
    return jsonb_build_object('order', o.id, 'session', o.stripe_session_id, 'isOver', true);
  end if;
  if o.id is not null then
    if o.state <> 'reserved' then perform app.fail('already_paid'); end if;
    if o.lot_id = lot then
      return jsonb_build_object('order', o.id, 'session', o.stripe_session_id, 'priceCents', o.price_cents, 'eventName', o.event_name,
        -- A Pix can only be given back for 90 days.
        'allowsPix', target.ends_at < now() + interval '80 days',
        -- Four minutes before the seat goes back.
        'expiresAt', extract(epoch from o.reserved_until - interval '4 minutes')::int);
    end if;
    -- Another lot: the page of the first one could still be paid.
    perform app.fail('order_open');
  end if;
  if target.cancelled_at is not null or target.state <> 'visible' or target.starts_at < now() then perform app.fail('not_allowed'); end if;
  select * into chosen from public.event_lots where id = lot and event_id = event for update;
  if chosen.id is null then perform app.fail('not_found'); end if;
  if chosen.price_cents = 0 then perform app.fail('invalid'); end if;
  select stripe_account into seller from app.sellers where user_id = target.created_by and ready;
  if seller is null then perform app.fail('payments_off'); end if;
  -- Who already said "Eu vou" has a seat in the event, but not in the lot.
  if chosen.taken >= chosen.quantity or (target.going_count + app.held_seats(event) >= target.capacity
    and not exists (select from public.event_rsvps r where r.event_id = event and r.user_id = me))
  then perform app.fail('sold_out'); end if;
  update public.event_lots set taken = taken + 1 where id = lot;
  insert into public.event_orders (event_id, lot_id, user_id, price_cents, fee_cents, reserved_until, event_name, seller_account, holds_seat)
  values (event, lot, me, chosen.price_cents, round(chosen.price_cents * (app.setting('event_fee_percent'))::numeric / 100)::int,
    now() + interval '35 minutes', target.name, seller, true) returning * into o;
  return jsonb_build_object('order', o.id, 'priceCents', o.price_cents, 'eventName', o.event_name, 'allowsPix', target.ends_at < now() + interval '80 days',
        -- Four minutes before the seat goes back.
        'expiresAt', extract(epoch from o.reserved_until - interval '4 minutes')::int);
end $$;

-- What the person sees of their order.
create function app.order_json(event uuid, person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('state', case when o.refund_wanted_at is not null and o.state in ('paid', 'failed') then 'refunding' else o.state::text end,
    'price', o.price_cents / 100.0, 'canRefund', app.is_refundable(o))
  from public.event_orders o where o.event_id = event and o.user_id = person
    and (o.state <> 'reserved' or o.reserved_until > now()) and o.state <> 'expired'
  order by o.created_at desc limit 1;
$$;
alter function app.event_view(public.events, app.viewer) rename to event_view_free;
create function app.event_view(e public.events, v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.event_view_free(e, v) || jsonb_strip_nulls(jsonb_build_object('order', app.order_json(e.id, v.id)));
$$;

/* ---------- What Stripe confirmed. Only the server calls these. ---------- */

create function app.attach_session(order_ uuid, session text) returns void
language sql security definer set search_path = '' as $$
  update public.event_orders set stripe_session_id = session where id = order_ and state = 'reserved';
$$;

-- Moves an order to what Stripe says it is now. Repeating changes nothing, and an old news never
-- undoes a newer one: the steps only go forward. Answers what the server must do next.
create function app.settle_order(order_ uuid, news text, payment_intent text default null, charge text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.event_orders; target public.events; other public.event_orders; is_sent boolean;
begin
  -- The same order of locks as everywhere: the event, then the order.
  select e.* into target from public.events e join public.event_orders x on x.event_id = e.id where x.id = order_ for update of e;
  select * into o from public.event_orders where id = order_ for update;
  if o.id is null then return 'unknown'; end if;
  update public.event_orders set stripe_payment_intent_id = coalesce(stripe_payment_intent_id, payment_intent),
    -- The one that was paid, and not an earlier one that was refused.
    stripe_charge_id = case when news = 'paid' then coalesce(charge, stripe_charge_id) else coalesce(stripe_charge_id, charge) end
  where id = order_;
  is_sent := o.stripe_transfer_id is not null or o.transfer_claimed_at is not null;

  if news = 'processing' then
    if o.state = 'reserved' then update public.event_orders set state = 'processing' where id = order_; end if;

  elsif news = 'paid' then
    if o.state in ('paid', 'refunded', 'disputed') or o.refund_wanted_at is not null then
      return case when o.state in ('paid', 'failed') and o.refund_wanted_at is not null then 'refund' else 'nothing' end;
    end if;
    -- Paid twice, by two pages of the same event: the second goes back.
    if exists (select from public.event_orders x where x.event_id = o.event_id and x.user_id = o.user_id
      and x.id <> o.id and x.state in ('paid', 'disputed')) or o.user_id is null
      or target.id is null or target.cancelled_at is not null or target.state = 'removed'
    then
      perform app.release_seat(order_);
      -- Not "paid" beside another one: the index would refuse. It waits for the refund as disputed money.
      update public.event_orders set state = 'failed', paid_at = now(), refund_wanted_at = now(),
        refund_reason = case when target.cancelled_at is not null then 'event_cancelled' when target.state = 'removed' then 'event_removed' when o.user_id is null then 'account' else 'no_seat' end
      where id = order_;
      perform app.notify(o.user_id, 'event', null, 'order:' || order_, 'O pagamento de ' || o.event_name || ' não valeu. Seu dinheiro volta',
        null, case when o.event_id is null then '/events' else '/event/' || o.event_id end);
      return 'refund';
    end if;
    -- The person opened another page while this money was on its way: this one is worth, and that one closes.
    select * into other from public.event_orders x where x.event_id = o.event_id and x.user_id = o.user_id
      and x.id <> o.id and x.state in ('reserved', 'processing') for update;
    if other.id is not null then
      perform app.release_seat(other.id);
      update public.event_orders set state = 'expired' where id = other.id;
    end if;
    -- The reservation ended before the money came: only if there is still a seat.
    if not o.holds_seat then
      if (select taken >= quantity from public.event_lots where id = o.lot_id)
        or (target.going_count + app.held_seats(target.id) >= target.capacity
          and not exists (select from public.event_rsvps r where r.event_id = target.id and r.user_id = o.user_id))
      then
        update public.event_orders set state = 'failed', paid_at = now(), refund_wanted_at = now(), refund_reason = 'no_seat' where id = order_;
        perform app.notify(o.user_id, 'event', null, 'order:' || order_, 'As vagas de ' || o.event_name || ' acabaram. Seu dinheiro volta',
          null, '/event/' || o.event_id);
        return 'refund';
      end if;
    end if;
    perform app.release_seat(order_);
    update public.event_orders set state = 'paid', paid_at = now() where id = order_;
    if exists (select from public.event_rsvps where event_id = o.event_id and user_id = o.user_id) then
      update public.event_lots set taken = taken + 1 where id = o.lot_id
        and exists (select from public.event_rsvps where event_id = o.event_id and user_id = o.user_id and lot_id is null);
      update public.event_rsvps set lot_id = o.lot_id where event_id = o.event_id and user_id = o.user_id and lot_id is null;
    else
      insert into public.event_rsvps (event_id, user_id, lot_id) values (o.event_id, o.user_id, o.lot_id);
    end if;
    perform app.notify(o.user_id, 'event', null, 'order:' || order_, 'Sua inscrição em ' || o.event_name || ' está confirmada',
      null, '/event/' || o.event_id);
    perform app.notify(target.created_by, 'event', o.user_id, 'sold:' || o.event_id, 'fez a inscrição em ' || o.event_name,
      'fizeram a inscrição em ' || o.event_name, '/event/' || o.event_id);
    if other.stripe_session_id is not null then return 'close:' || other.stripe_session_id; end if;

  elsif news in ('expired', 'failed') then
    if o.state in ('reserved', 'processing') then
      perform app.release_seat(order_);
      update public.event_orders set state = news::public.order_state where id = order_;
      if news = 'failed' then
        perform app.notify(o.user_id, 'event', null, 'order:' || order_, 'O pagamento de ' || o.event_name || ' não passou',
          null, '/event/' || o.event_id);
      end if;
    end if;

  elsif news = 'disputed' then
    -- The person is out until the bank decides. The seat stays theirs.
    if o.state = 'paid' then
      update public.event_orders set state = 'disputed' where id = order_;
    end if;
    -- The money already went to who organizes: it has to come back. Said again until it does.
    if is_sent and o.state <> 'failed' then return 'reverse'; end if;
  elsif news = 'dispute_won' then
    if o.state = 'disputed' then
      update public.event_orders set state = 'paid' where id = order_;
      -- The event was cancelled in the meantime.
      if o.refund_wanted_at is not null then return 'refund'; end if;
      if is_sent then return 'recheck'; end if;
    end if;

  elsif news = 'refunded' then
    if o.state <> 'refunded' then
      perform app.release_seat(order_);
      update public.event_orders set state = 'refunded', refund_wanted_at = coalesce(refund_wanted_at, now()) where id = order_;
      -- Unless another order of the same person paid for the presence.
      delete from public.event_rsvps r where r.event_id = o.event_id and r.user_id = o.user_id
        and not exists (select from public.event_orders x where x.event_id = o.event_id and x.user_id = o.user_id
          and x.id <> o.id and x.state in ('paid', 'disputed'))
        and not exists (select from public.event_checkins c where c.event_id = o.event_id and c.user_id = o.user_id);
      perform app.notify(o.user_id, 'event', null, 'refund:' || order_, 'O dinheiro da inscrição em ' || o.event_name || ' foi devolvido',
        null, case when o.event_id is null then '/events' else '/event/' || o.event_id end);
    end if;
    if is_sent then return 'reverse'; end if;
  elsif news = 'refund_failed' then
    -- Back to the line of the hourly check, with a new key. The person sees that it is on its way.
    update public.event_orders set state = case when state = 'refunded' then 'failed'::public.order_state else state end,
      paid_at = coalesce(paid_at, now()), refund_wanted_at = coalesce(refund_wanted_at, now()), attempts = attempts + 1, tried_at = now()
    where id = order_ and state in ('refunded', 'paid', 'failed');
    perform app.notify(s.user_id, 'moderation', null, 'refund:' || order_, 'Uma devolução falhou no Stripe. Resolva por lá', null, '/admin')
    from app.staff s where s.role = 'admin';
  else perform app.fail('invalid');
  end if;
  return 'nothing';
end $$;

-- Right before the money goes to who organizes: whether it still may. Only one at a time.
create function app.can_pay_out(o public.event_orders) returns boolean
language sql stable security definer set search_path = '' as $$
  select o.state = 'paid' and o.refund_wanted_at is null and o.stripe_transfer_id is null and o.stripe_charge_id is not null
    and o.seller_account is not null and (o.transfer_claimed_at is null or o.transfer_claimed_at < now() - interval '10 minutes')
    -- Three days after the end: time to complain before the money leaves.
    and coalesce(o.event_ended_at, (select e.ends_at from public.events e
      -- Under review, removed or of somebody suspended: the money waits.
      where e.id = o.event_id and e.cancelled_at is null and e.state = 'visible' and not exists (select from public.profiles p
        where p.id = e.created_by and p.status <> 'active'))) < now() - interval '3 days';
$$;
create function app.claim_transfer(order_ uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.events e join public.event_orders x on x.event_id = e.id where x.id = order_ for update of e;
  update public.event_orders o set transfer_claimed_at = now() where o.id = order_ and app.can_pay_out(o);
  return found;
end $$;
-- Writes the transfer that was made. True when the order changed while it was being made, and it must come back.
create function app.save_transfer(order_ uuid, transfer text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare now_ public.order_state;
begin
  update public.event_orders set stripe_transfer_id = transfer where id = order_ returning state into now_;
  return now_ <> 'paid';
end $$;
create function app.clear_transfer(order_ uuid) returns void
language sql security definer set search_path = '' as $$
  update public.event_orders set stripe_transfer_id = null, transfer_claimed_at = null where id = order_;
$$;
-- Stripe clearly refused: the next try is another one.
create function app.note_attempt(order_ uuid) returns void
language sql security definer set search_path = '' as $$
  update public.event_orders set attempts = attempts + 1, tried_at = now() where id = order_;
$$;
create function app.refund_of(order_ uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('order', id, 'paymentIntent', stripe_payment_intent_id, 'attempt', attempts) from public.event_orders
  where id = order_ and refund_wanted_at is not null and state in ('paid', 'failed') and stripe_payment_intent_id is not null;
$$;

create function app.save_checkout(person uuid, session text) returns void
language sql security definer set search_path = '' as $$
  insert into app.checkouts (user_id, session) values (person, session) on conflict do nothing;
$$;
create function app.close_checkout(session text) returns void
language sql security definer set search_path = '' as $$
  delete from app.checkouts c where c.session = close_checkout.session;
$$;
create function app.hold_entitlement(external_id text, is_held boolean) returns void
language sql security definer set search_path = '' as $$
  update public.entitlements e set on_hold = is_held where e.provider = 'stripe' and e.external_id = hold_entitlement.external_id;
$$;

-- A subscription as Stripe has it. `seen_at` is when the server asked: an older answer that arrives
-- late does not overwrite a newer one.
create function app.save_entitlement(person uuid, provider text, external_id text, status text, is_active boolean,
  plan text, period_end timestamptz, cancel_at_period_end boolean, seen_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare was boolean := app.is_pro(person);
begin
  if not exists (select from public.profiles where id = person) then return; end if;
  insert into public.entitlements as e (user_id, provider, external_id, status, is_active, plan, current_period_end, cancel_at_period_end, seen_at)
  values (person, save_entitlement.provider, save_entitlement.external_id, save_entitlement.status, save_entitlement.is_active,
    save_entitlement.plan, period_end, save_entitlement.cancel_at_period_end, save_entitlement.seen_at)
  on conflict on constraint entitlements_provider_external_id_key do update set status = excluded.status, is_active = excluded.is_active,
    plan = excluded.plan, current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end,
    seen_at = excluded.seen_at
  where e.seen_at <= excluded.seen_at and e.user_id = excluded.user_id;
  if app.is_pro(person) and not was then
    perform app.notify(person, 'plan', null, 'pro:' || app.local_day(now()), 'Seu ZELLA Pro está ativo', null, '/pro');
  end if;
end $$;

-- True when this notice is new, or when the last try did not finish.
create function app.take_payment_event(provider text, id text, type text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.payment_events as p (provider, id, type) values (take_payment_event.provider, take_payment_event.id, take_payment_event.type)
  on conflict on constraint payment_events_pkey do nothing;
  return exists (select from public.payment_events p where p.provider = take_payment_event.provider
    and p.id = take_payment_event.id and p.processed_at is null);
end $$;
create function app.finish_payment_event(provider text, id text, error text default null) returns void
language sql security definer set search_path = '' as $$
  update public.payment_events p set processed_at = case when finish_payment_event.error is null then now() end,
    error = left(finish_payment_event.error, 200)
  where p.provider = finish_payment_event.provider and p.id = finish_payment_event.id;
$$;

create function app.payer(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('customer', (select stripe_id from app.customers where user_id = person),
    'isPro', app.is_pro(person), 'open', coalesce(app.setting('pro_open') = 'true', false), 'offer', app.setting('pro_offer'),
    -- The free days are for who never had them.
    'hadPro', exists (select from public.entitlements where user_id = person),
    'subscriptions', (select coalesce(jsonb_agg(external_id), '[]') from public.entitlements
      where user_id = person and provider = 'stripe' and status not in ('canceled', 'incomplete_expired')),
    'seller', (select stripe_account from app.sellers where user_id = person));
$$;
create function app.save_customer(person uuid, stripe_id text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.customers (user_id, stripe_id) values (person, save_customer.stripe_id) on conflict (user_id) do nothing;
  return (select c.stripe_id from app.customers c where c.user_id = person);
end $$;
create function app.save_seller(person uuid, account text, ready boolean) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.sellers as s (user_id, stripe_account, ready) values (person, account, save_seller.ready)
  on conflict (user_id) do update set ready = excluded.ready, checked_at = now() where s.stripe_account = excluded.stripe_account;
  return (select s.stripe_account from app.sellers s where s.user_id = person);
end $$;
create function app.find_payment(customer text default null, session text default null, payment_intent text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('person', (select user_id from app.customers where stripe_id = customer),
    'order', (select id from public.event_orders where stripe_session_id = session or stripe_payment_intent_id = payment_intent limit 1));
$$;

-- What is left for the hourly check, or for right after a cancelled event. What failed goes to the end of the line.
create function app.payment_chores() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'refunds', (select coalesce(jsonb_agg(app.refund_of(id)), '[]') from (
      select id from public.event_orders where refund_wanted_at is not null and state in ('paid', 'failed')
        and paid_at is not null and stripe_payment_intent_id is not null order by tried_at nulls first, refund_wanted_at limit 100) x),
    'reversals', (select coalesce(jsonb_agg(id), '[]') from (
      select id from public.event_orders where state in ('disputed', 'refunded') and (stripe_transfer_id is not null
        or transfer_claimed_at < now() - interval '10 minutes') order by tried_at nulls first limit 100) x),
    'transfers', (select coalesce(jsonb_agg(jsonb_build_object('order', id, 'charge', stripe_charge_id, 'account', seller_account,
        'cents', price_cents - fee_cents, 'attempt', attempts)), '[]') from (
      select o.* from public.event_orders o where o.state = 'paid' and o.stripe_transfer_id is null and app.can_pay_out(o)
      order by o.tried_at nulls first, o.paid_at limit 100) o),
    -- The notice of Stripe may have been lost.
    'stuck', (select coalesce(jsonb_agg(jsonb_build_object('order', id, 'session', stripe_session_id)), '[]') from (
      select id, stripe_session_id from public.event_orders where state in ('reserved', 'processing') and reserved_until < now()
      order by reserved_until limit 100) x),
    'checkouts', (select coalesce(jsonb_agg(session), '[]') from (
      select session from app.checkouts where created_at < now() - interval '10 minutes' order by random() limit 100) x),
    'subscriptions', (select coalesce(jsonb_agg(external_id), '[]') from (
      select external_id from public.entitlements where provider = 'stripe' and status not in ('canceled', 'incomplete_expired')
        and updated_at < now() - interval '20 hours' order by updated_at limit 200) x),
    'stores', (select coalesce(jsonb_agg(user_id), '[]') from (
      select user_id from public.entitlements where provider <> 'stripe' and is_active and updated_at < now() - interval '20 hours'
      group by user_id order by min(updated_at) limit 100) x),
    'sellers', (select coalesce(jsonb_agg(jsonb_build_object('person', user_id, 'account', stripe_account)), '[]') from (
      select user_id, stripe_account from app.sellers where checked_at < now() - interval '20 hours' order by checked_at limit 100) x));
$$;

-- The doors of the server.
do $$
declare f record;
begin
  for f in select p.proname, pg_get_function_arguments(p.oid) as args, pg_get_function_result(p.oid) as result,
      (select string_agg(quote_ident(n), ', ') from unnest(p.proargnames) n) as names
    from pg_proc p where p.pronamespace = 'app'::regnamespace and p.proname = any (array['attach_session', 'settle_order',
      'save_entitlement', 'take_payment_event', 'finish_payment_event', 'payer', 'save_customer', 'save_seller',
      'find_payment', 'payment_chores', 'save_transfer', 'claim_transfer', 'clear_transfer', 'note_attempt', 'refund_of',
      'save_checkout', 'close_checkout', 'hold_entitlement'])
  loop
    execute format('create function public.%I(%s) returns %s language sql volatile security invoker set search_path = '''' as $f$ select app.%I(%s); $f$',
      f.proname, f.args, f.result, f.proname, coalesce(f.names, ''));
    execute format('revoke execute on function public.%I, app.%I from public, anon, authenticated', f.proname, f.proname);
    execute format('grant execute on function public.%I, app.%I to service_role', f.proname, f.proname);
  end loop;
end $$;

/* ---------- What the person asks ---------- */

-- Before anything about money. Who is suspended cannot buy, but still can cancel and get their money back.
create function rpc.pay_door(buying boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if buying then perform app.require_me(); end if;
  perform app.hit('pay', 60, '10 minutes');
end $$;
create function rpc.ask_refund(event uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.event_orders;
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  perform 1 from public.events where id = event for update;
  select * into o from public.event_orders x where x.event_id = event and x.user_id = auth.uid() and x.state = 'paid' for update;
  if o.id is null then perform app.fail('not_found'); end if;
  if o.refund_wanted_at is not null then return o.id; end if;
  if not app.is_refundable(o) then perform app.fail('too_late'); end if;
  update public.event_orders set refund_wanted_at = now(), refund_reason = 'person' where id = o.id;
  return o.id;
end $$;
create function rpc.pro_offer() returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The free days are for who never had Pro.
  select case when app.setting('pro_open') = 'true' then app.setting('pro_offer')
    || case when exists (select from public.entitlements where user_id = auth.uid()) then '{"trialDays": 0}'::jsonb else '{}' end end;
$$;
-- The subscription as the person has it: to say when it renews or ends, and where to change it.
create function rpc.my_subscription() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('provider', provider, 'plan', plan, 'status', status, 'until', app.iso(current_period_end),
    'willEnd', cancel_at_period_end)
  from public.entitlements where user_id = auth.uid() and is_active order by current_period_end desc nulls first limit 1;
$$;
-- Whether this person can charge for an event: the payments are open, and Stripe approved them.
create function rpc.selling() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('isOpen', coalesce(app.setting('paid_events') = 'true', false),
    'isReady', exists (select from app.sellers where user_id = auth.uid() and ready),
    'feePercent', app.setting('event_fee_percent'));
$$;
-- The first of these moments that the person already lived and that has not offered Pro yet.
create function rpc.claim_due_paywall(triggers text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); due text;
begin
  if me is null or app.is_pro(me) or app.setting('pro_open') is distinct from 'true'::jsonb then return null; end if;
  select x.name into due from unnest(triggers) with ordinality x(name, n)
  where not exists (select from public.paywall_claims c where c.user_id = me and c.trigger = x.name)
    and case x.name
      when 'goal_race' then exists (select from public.profiles where id = me and goal_event_id is not null)
      when 'first_recovery' then exists (select from health.health_days where user_id = me)
      when 'challenge_done' then exists (select from public.xp_entries where user_id = me and reason = 'challenge')
      else false end
  order by x.n limit 1;
  if due is not null then
    insert into public.paywall_claims (user_id, trigger) values (me, due) on conflict do nothing;
    if not found then return null; end if;
  end if;
  return due;
end $$;

-- The copy of the data also says who I am at Stripe.
do $$
declare body text := pg_get_functiondef('rpc.export_data()'::regprocedure); mark text := '(''health'', ''device_connections'', ''user_id'')';
begin
  if position(mark in body) = 0 then raise exception 'export_data changed'; end if;
  execute replace(body, mark, '(''app'', ''checkouts'', ''user_id''), (''app'', ''customers'', ''user_id''), (''app'', ''sellers'', ''user_id''), ' || mark);
end $$;

-- An event that is cancelled, or that the moderation takes away before its end, gives all the money back. One
-- that already happened only holds the payout: 30 days without coming back (the time to appeal) and it is refunded.
create function app.refund_all() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.cancelled_at is not null and old.cancelled_at is null)
    or (new.state = 'removed' and old.state <> 'removed' and new.ends_at > now())
  then
    -- The ones the bank holds too: if it decides for ZELLA, the money still goes back.
    update public.event_orders set refund_wanted_at = now(),
      refund_reason = case when new.cancelled_at is not null then 'event_cancelled' else 'event_removed' end
    where event_id = new.id and state in ('paid', 'disputed') and refund_wanted_at is null;
    if found then perform app.call_function('payments-chores'); end if;
  end if;
  return null;
end $$;
create trigger refund_all after update of cancelled_at, state on public.events for each row execute function app.refund_all();
create function app.refund_removed() returns void
language sql security definer set search_path = '' as $$
  update public.event_orders o set refund_wanted_at = now(), refund_reason = 'event_removed'
  from public.events e where e.id = o.event_id and e.state = 'removed'
    and (select max(a.created_at) from public.moderation_actions a where a.target = 'event' and a.target_id = e.id) < now() - interval '30 days'
    and o.state in ('paid', 'disputed') and o.refund_wanted_at is null;
$$;
select cron.schedule('refund-removed', '50 5 * * *', 'select app.refund_removed()');

-- An event erased with its community: who paid for one to come gets it back, and one that happened is still paid out.
create function app.keep_orders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ends_at > now() or old.cancelled_at is not null or old.state = 'removed' then
    update public.event_orders set refund_wanted_at = now(), refund_reason = 'event_cancelled'
    where event_id = old.id and state in ('paid', 'disputed') and refund_wanted_at is null;
  else
    update public.event_orders set event_ended_at = old.ends_at where event_id = old.id;
  end if;
  return old;
end $$;
create trigger keep_orders before delete on public.events for each row execute function app.keep_orders();

-- A paid event needs somebody that Stripe already approved.
create function app.guard_paid_lot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Below that, the fee does not even pay the cost of charging.
  if new.price_cents between 1 and 999 then perform app.fail('invalid'); end if;
  if new.price_cents > 0 and not exists (select from app.sellers s join public.events e on e.created_by = s.user_id
    where e.id = new.event_id and s.ready) and auth.uid() is not null then perform app.fail('needs_seller'); end if;
  return new;
end $$;
create trigger guard_paid_lot before insert or update of price_cents on public.event_lots
  for each row execute function app.guard_paid_lot();

-- Why an account cannot be erased now: people paid for something that has not happened.
create function app.blocks_leaving(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.event_orders o join public.events e on e.id = o.event_id
    where e.created_by = person and e.cancelled_at is null and e.ends_at > now() - interval '3 days'
      and o.state in ('reserved', 'processing', 'paid', 'disputed') and o.user_id is distinct from person);
$$;
create function public.blocks_leaving(person uuid) returns boolean
language sql stable security invoker set search_path = '' as $$ select app.blocks_leaving(person); $$;
revoke execute on function public.blocks_leaving(uuid), app.blocks_leaving(uuid) from public, anon, authenticated;
grant execute on function public.blocks_leaving(uuid), app.blocks_leaving(uuid) to service_role;

-- Before an account goes: what can still be given back is given back. Answers which orders.
create function app.refund_before_leaving(person uuid) returns jsonb
language sql security definer set search_path = '' as $$
  with asked as (
    update public.event_orders o set refund_wanted_at = now(), refund_reason = 'account'
    where o.user_id = person and app.is_refundable(o) returning id
  )
  select coalesce(jsonb_agg(id), '[]') from asked;
$$;
create function public.refund_before_leaving(person uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select app.refund_before_leaving(person); $$;
-- Erased at Stripe too.
create function app.forget_customer(person uuid) returns void
language sql security definer set search_path = '' as $$ delete from app.customers where user_id = person; $$;
create function public.forget_customer(person uuid) returns void
language sql security invoker set search_path = '' as $$ select app.forget_customer(person); $$;
revoke execute on function public.refund_before_leaving(uuid), app.refund_before_leaving(uuid),
  public.forget_customer(uuid), app.forget_customer(uuid) from public, anon, authenticated;
grant execute on function public.refund_before_leaving(uuid), app.refund_before_leaving(uuid),
  public.forget_customer(uuid), app.forget_customer(uuid) to service_role;

select cron.schedule('payments-chores', '7 * * * *', $$select app.call_function('payments-chores')$$);

revoke execute on all functions in schema app from anon;
revoke execute on function app.held_seats(uuid), app.release_seat(uuid), app.is_refundable(public.event_orders),
  app.order_json(uuid, uuid), app.event_view(public.events, app.viewer), app.event_view_free(public.events, app.viewer),
  app.can_pay_out(public.event_orders), app.refund_all(), app.refund_removed(), app.keep_orders(), app.guard_paid_lot() from public, anon, authenticated;
select app.expose();
