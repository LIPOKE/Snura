-- Fáza 5: pripomienky (v aplikácii + push na mobil). Bez AI – pravidlá počíta databáza.

-- Kedy bol člen požiadaný o potvrdenie (návrh, zmena termínu) – od toho sa rátajú pripomienky.
alter table public.event_participants add column asked_at timestamptz not null default now();
update public.event_participants ep set asked_at = e.created_at from public.events e where e.id = ep.event_id;

create function public.participant_asked() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'caka' and old.status is distinct from 'caka' then
    new.asked_at := now();
  end if;
  return new;
end $$;
create trigger event_participants_asked before update on public.event_participants
  for each row execute function public.participant_asked();

-- Zmena termínu → nové počítanie pripomienok pre všetkých účastníkov.
create function public.event_time_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at then
    update public.event_participants set asked_at = now() where event_id = new.id;
  end if;
  return null;
end $$;
create trigger events_time_changed after update of starts_at, ends_at on public.events
  for each row execute function public.event_time_changed();

-- ---------------------------------------------------------------------------
-- Upozornenia a odbery push
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  url text,
  dedupe_key text not null unique,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, delete, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy push_select on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
create policy push_insert on public.push_subscriptions for insert to authenticated with check (user_id = auth.uid());
create policy push_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());
revoke update on public.push_subscriptions from authenticated;

revoke all on public.notifications, public.push_subscriptions from anon;

-- ---------------------------------------------------------------------------
-- Pravidlá pripomienok (SPEC 10, fáza 5 – schválené časy)
--  1. nepotvrdený termín: 1 a 2 dni po návrhu
--  2. účastníci: deň pred podujatím o 10:00
--  3. chýbajúce cestovné (herec, manažér): 2 dni po podujatí
--  4. manažér: 2 dni po podujatí, ak nie je vyúčtované
-- Idempotentné (dedupe_key) – dá sa spúšťať hocikedy a hocikoľkokrát.
-- ---------------------------------------------------------------------------
create function public.generate_reminders(p_now timestamptz default now())
returns setof public.notifications
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (p_now at time zone 'Europe/Bratislava')::date;
  v_hour integer := extract(hour from (p_now at time zone 'Europe/Bratislava'));
begin
  return query
  with candidates as (
    -- 1. nepotvrdený termín
    select ep.user_id, e.group_id,
           'termin'::text as kind,
           'Potvrď termín: ' || e.title as title,
           to_char(e.starts_at at time zone 'Europe/Bratislava', 'DD. MM. YYYY "o" HH24:MI')
             || coalesce(' · ' || e.city, '') || ' – čaká sa na tvoju odpoveď.' as body,
           '/skupiny/' || e.group_id || '/podujatia/' || e.id as url,
           'termin' || d.n || ':' || e.id || ':' || ep.user_id || ':' || extract(epoch from ep.asked_at)::bigint as dedupe_key
    from public.event_participants ep
    join public.events e on e.id = ep.event_id
    cross join (values (1), (2)) as d(n)
    where e.status = 'navrh' and ep.status = 'caka' and e.starts_at > p_now
      and p_now >= ep.asked_at + make_interval(days => d.n)
      and p_now < ep.asked_at + make_interval(days => d.n + 2) -- staré sa už neposielajú

    union all
    -- 2. deň pred podujatím o 10:00
    select ep.user_id, e.group_id, 'zajtra',
           'Zajtra: ' || e.title,
           to_char(e.starts_at at time zone 'Europe/Bratislava', 'HH24:MI') || coalesce(' · ' || e.venue, '') || coalesce(' · ' || e.city, ''),
           '/skupiny/' || e.group_id || '/podujatia/' || e.id,
           'zajtra:' || e.id || ':' || ep.user_id || ':' || ((e.starts_at at time zone 'Europe/Bratislava')::date)
    from public.event_participants ep
    join public.events e on e.id = ep.event_id
    where e.status in ('potvrdene', 'zazmluvnene') and ep.status <> 'odmietol'
      and (e.starts_at at time zone 'Europe/Bratislava')::date = v_today + 1
      and v_hour >= 10

    union all
    -- 3. chýbajúce cestovné
    select ep.user_id, e.group_id, 'cestovne',
           'Zadaj cestovné: ' || e.title,
           'Ak si šoféroval/-a, zadaj km, spotrebu a cenu paliva, aby sa dalo podujatie vyúčtovať.',
           '/skupiny/' || e.group_id || '/podujatia/' || e.id || '/vyuctovanie',
           'cestovne:' || e.id || ':' || ep.user_id
    from public.event_participants ep
    join public.events e on e.id = ep.event_id
    join public.group_members gm on gm.group_id = e.group_id and gm.user_id = ep.user_id
    where e.status in ('potvrdene', 'zazmluvnene', 'odohrane') and ep.status = 'potvrdil'
      and gm.roles && array['herec', 'manazer']::public.member_role[]
      and (e.starts_at at time zone 'Europe/Bratislava')::date + 2 <= v_today
      and e.starts_at > p_now - interval '14 days'
      and not exists (select 1 from public.travel_claims t where t.event_id = e.id and t.user_id = ep.user_id)

    union all
    -- 4. manažér: nevyúčtované podujatie
    select gm.user_id, e.group_id, 'vyuctovanie',
           'Vyúčtuj podujatie: ' || e.title,
           'Podujatie bolo ' || to_char(e.starts_at at time zone 'Europe/Bratislava', 'DD. MM.') || ' a ešte nie je vyúčtované.',
           '/skupiny/' || e.group_id || '/podujatia/' || e.id || '/vyuctovanie',
           'vyuctovanie:' || e.id || ':' || gm.user_id
    from public.events e
    join public.group_members gm on gm.group_id = e.group_id and 'manazer' = any (gm.roles)
    where e.status in ('potvrdene', 'zazmluvnene', 'odohrane')
      and (e.starts_at at time zone 'Europe/Bratislava')::date + 2 <= v_today
      and e.starts_at > p_now - interval '30 days'
  )
  insert into public.notifications (user_id, group_id, kind, title, body, url, dedupe_key)
  select c.user_id, c.group_id, c.kind, c.title, c.body, c.url, c.dedupe_key from candidates c
  on conflict (dedupe_key) do nothing
  returning *;
end $$;

revoke execute on function public.generate_reminders(timestamptz) from public, anon, authenticated;
revoke execute on function public.participant_asked() from public, anon, authenticated;
revoke execute on function public.event_time_changed() from public, anon, authenticated;
