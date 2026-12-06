-- Šnúra – fáza 3: detail podujatia, financie, vyúčtovanie, cestovné, výdavky, budget (zvyšky), odber kalendára.
-- Oprávnenia (SPEC 5): vyúčtovanie a financie vidí manažér a herec (access_level >= 2), mení manažér.
-- Produkcia, hudobník a hosť vidia detail podujatia a len svoj honorár (my_event_fee).

-- ---------------------------------------------------------------------------
-- Typy
-- ---------------------------------------------------------------------------
create type public.cooperation_type as enum ('najom', '80_20', '70_30', 'fixna');
create type public.ticket_seller as enum ('my', 'oni');
create type public.contract_status as enum ('nepodpisana', 'odoslana', 'podpisana');
create type public.expense_category as enum ('ubytovanie', 'stravne', 'doprava', 'technika', 'propagacia', 'kancelaria', 'ine');
create type public.ledger_type as enum ('zvysok', 'zrusene', 'prenos', 'vydavok');

-- ---------------------------------------------------------------------------
-- Detail podujatia (vidia všetci členovia skupiny)
-- ---------------------------------------------------------------------------
alter table public.events
  add column venue text,
  add column partner text,
  add column contact text,
  add column contract_status public.contract_status not null default 'nepodpisana',
  add column tech_requirements_met boolean,
  add column external_sound boolean,
  add column musician_user_id uuid references public.profiles (id) on delete set null,
  add column musician_name text,
  add column guest_user_id uuid references public.profiles (id) on delete set null,
  add column guest_name text,
  add column production_user_id uuid references public.profiles (id) on delete set null;

-- Hudobník/hosť/produkcia z členov musia byť členmi skupiny podujatia.
create function public.check_event_people() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v uuid;
begin
  foreach v in array array[new.musician_user_id, new.guest_user_id, new.production_user_id] loop
    if v is not null and not exists (select 1 from public.group_members where group_id = new.group_id and user_id = v) then
      raise exception 'Vybraný človek nie je členom skupiny.' using errcode = 'P0001';
    end if;
  end loop;
  return new;
end $$;

create trigger events_people before insert or update of musician_user_id, guest_user_id, production_user_id on public.events
  for each row execute function public.check_event_people();

-- Podpísaná zmluva → zazmluvnené (a späť, ak sa podpis zruší).
create function public.event_contract_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.contract_status is distinct from old.contract_status then
    if new.contract_status = 'podpisana' and new.status = 'potvrdene' then
      new.status := 'zazmluvnene';
    elsif new.contract_status <> 'podpisana' and new.status = 'zazmluvnene' then
      new.status := 'potvrdene';
    end if;
  end if;
  return new;
end $$;

create trigger events_contract_status before update of contract_status on public.events
  for each row execute function public.event_contract_status();

-- Pri prepočte navrh ↔ potvrdene zohľadniť podpísanú zmluvu.
create or replace function public.recompute_event_status(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_all_confirmed boolean;
  v_target public.event_status;
begin
  select count(*) > 0 and bool_and(status = 'potvrdil') into v_all_confirmed
  from public.event_participants where event_id = p_event;

  select case
           when not v_all_confirmed then 'navrh'
           when contract_status = 'podpisana' then 'zazmluvnene'
           else 'potvrdene' end::public.event_status
    into v_target
    from public.events where id = p_event;

  update public.events set status = v_target
   where id = p_event and status in ('navrh', 'potvrdene') and status <> v_target;
end $$;
revoke execute on function public.recompute_event_status(uuid) from authenticated;

-- ---------------------------------------------------------------------------
-- Pomocné funkcie
-- ---------------------------------------------------------------------------
create function public.event_access_level(p_event uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select public.access_level(public.event_group(p_event));
$$;

create function public.is_event_manager(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_manager(public.event_group(p_event));
$$;


-- ---------------------------------------------------------------------------
-- Tabuľky
-- ---------------------------------------------------------------------------
create table public.event_finance (
  event_id uuid primary key references public.events (id) on delete cascade,
  cooperation public.cooperation_type,
  rent_or_fixed_cents integer not null default 0 check (rent_or_fixed_cents >= 0),
  ticket_seller public.ticket_seller not null default 'my',
  ticketing_shared boolean not null default false,
  musician_fee_cents integer not null default 0 check (musician_fee_cents >= 0),
  guest_fee_cents integer not null default 0 check (guest_fee_cents >= 0),
  production_fee_cents integer not null default 0 check (production_fee_cents >= 0),
  ads_cents integer not null default 0 check (ads_cents >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.event_finance is 'Financie podujatia – vidí manažér a herec, mení manažér. Ostatní len svoj honorár cez my_event_fee().';

create table public.event_settlements (
  event_id uuid primary key references public.events (id) on delete cascade,
  tickets_sold integer check (tickets_sold >= 0),
  revenue_cents integer not null default 0 check (revenue_cents >= 0),
  ticketing_cents integer not null default 0 check (ticketing_cents >= 0),
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  result jsonb,
  updated_at timestamptz not null default now()
);

create table public.event_payouts (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  share_cents integer not null,
  travel_cents integer not null,
  payout_cents integer not null,
  primary key (event_id, user_id)
);
comment on table public.event_payouts is 'Výplaty z uzavretého vyúčtovania (podiel + cestovné) – podklad pre mesačné zmluvy (fáza 4).';

create table public.travel_claims (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  km integer not null check (km between 0 and 10000),
  consumption_l100 numeric(4, 1) not null check (consumption_l100 between 0 and 50),
  fuel_price_cents integer not null check (fuel_price_cents between 1 and 1000),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  item text not null check (length(btrim(item)) between 1 and 200),
  category public.expense_category not null default 'ine',
  amount_cents integer not null check (amount_cents > 0),
  paid_by uuid references public.profiles (id) on delete set null,
  receipt_path text,
  reimbursed_at timestamptz,
  reimbursed_by uuid references public.profiles (id) on delete set null,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
comment on column public.expenses.paid_by is 'Kto uhradil z vlastného (preplatí sa mimo mesačného vyúčtovania). NULL = z budgetu skupiny.';
create index expenses_event_idx on public.expenses (event_id);
create index expenses_group_idx on public.expenses (group_id);

create table public.budget_ledger (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  entry_date date not null default current_date,
  type public.ledger_type not null,
  amount_cents integer not null,
  description text,
  event_id uuid references public.events (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index budget_ledger_group_idx on public.budget_ledger (group_id, entry_date);

create table public.calendar_feeds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);

create function public.is_settlement_closed(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_settlements where event_id = p_event and closed_at is not null);
$$;

create trigger event_finance_updated_at before update on public.event_finance
  for each row execute function public.set_updated_at();
create trigger event_settlements_updated_at before update on public.event_settlements
  for each row execute function public.set_updated_at();
create trigger travel_claims_updated_at before update on public.travel_claims
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Zamknutie po uzavretí vyúčtovania (vynútené v DB)
-- ---------------------------------------------------------------------------
create function public.guard_closed_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_event uuid := coalesce(new.event_id, old.event_id);
begin
  if public.is_settlement_closed(v_event) then
    raise exception 'Vyúčtovanie je uzavreté. Manažér ho musí najprv znova otvoriť.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger event_finance_guard before insert or update or delete on public.event_finance
  for each row execute function public.guard_closed_event();
create trigger travel_claims_guard before insert or update or delete on public.travel_claims
  for each row execute function public.guard_closed_event();

create function public.guard_settlement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- uzavreté ostáva uzavreté → žiadne zmeny (otvorenie/uzavretie mení closed_at)
  if old.closed_at is not null and new.closed_at is not null then
    raise exception 'Vyúčtovanie je uzavreté. Manažér ho musí najprv znova otvoriť.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger event_settlements_guard before update on public.event_settlements
  for each row execute function public.guard_settlement();

-- Po začatí podujatia uloženie vyúčtovania → odohrané.
create function public.mark_event_played() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.events set status = 'odohrane'
   where id = new.event_id and status in ('potvrdene', 'zazmluvnene') and starts_at <= now();
  return null;
end $$;

create trigger event_settlements_played after insert or update on public.event_settlements
  for each row execute function public.mark_event_played();

-- Cestovné len pre herca alebo manažéra (SPEC 6.3).
create function public.check_travel_claim() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.group_members gm join public.events e on e.group_id = gm.group_id
    where e.id = new.event_id and gm.user_id = new.user_id and gm.roles && array['herec', 'manazer']::public.member_role[]) then
    raise exception 'Cestovné môže mať len herec alebo manažér skupiny.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger travel_claims_check before insert or update on public.travel_claims
  for each row execute function public.check_travel_claim();

-- Výdavky: podujatie musí patriť skupine; preplatenie označuje len manažér;
-- po uzavretí vyúčtovania sa dá meniť už len preplatenie.
create function public.guard_expense() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_event uuid := coalesce(new.event_id, old.event_id);
begin
  if tg_op <> 'DELETE' then
    if new.event_id is not null and not exists (select 1 from public.events where id = new.event_id and group_id = new.group_id) then
      raise exception 'Podujatie nepatrí do skupiny.' using errcode = 'P0001';
    end if;
    if (tg_op = 'INSERT' and new.reimbursed_at is not null)
       or (tg_op = 'UPDATE' and (new.reimbursed_at, new.reimbursed_by) is distinct from (old.reimbursed_at, old.reimbursed_by)) then
      if not public.is_manager(new.group_id) then
        raise exception 'Preplatenie označuje manažér.' using errcode = '42501';
      end if;
      new.reimbursed_by := case when new.reimbursed_at is null then null else auth.uid() end;
    end if;
  end if;

  if v_event is not null and public.is_settlement_closed(v_event) then
    if tg_op = 'UPDATE'
       and (new.group_id, new.event_id, new.item, new.category, new.amount_cents, new.paid_by, new.receipt_path)
           is not distinct from (old.group_id, old.event_id, old.item, old.category, old.amount_cents, old.paid_by, old.receipt_path) then
      return new; -- mení sa len preplatenie
    end if;
    raise exception 'Vyúčtovanie je uzavreté. Manažér ho musí najprv znova otvoriť.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;

create trigger expenses_guard before insert or update or delete on public.expenses
  for each row execute function public.guard_expense();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.event_finance enable row level security;
alter table public.event_settlements enable row level security;
alter table public.event_payouts enable row level security;
alter table public.travel_claims enable row level security;
alter table public.expenses enable row level security;
alter table public.budget_ledger enable row level security;
alter table public.calendar_feeds enable row level security;

create policy event_finance_select on public.event_finance for select to authenticated
  using (public.event_access_level(event_id) >= 2);
create policy event_finance_write on public.event_finance for all to authenticated
  using (public.is_event_manager(event_id)) with check (public.is_event_manager(event_id));

create policy event_settlements_select on public.event_settlements for select to authenticated
  using (public.event_access_level(event_id) >= 2);
create policy event_settlements_insert on public.event_settlements for insert to authenticated
  with check (public.is_event_manager(event_id) and closed_at is null);
create policy event_settlements_update on public.event_settlements for update to authenticated
  using (public.is_event_manager(event_id)) with check (public.is_event_manager(event_id));
-- uzavretie/otvorenie len cez close_settlement()/reopen_settlement()
revoke insert, update on public.event_settlements from authenticated;
grant insert (event_id, tickets_sold, revenue_cents, ticketing_cents) on public.event_settlements to authenticated;
grant update (tickets_sold, revenue_cents, ticketing_cents) on public.event_settlements to authenticated;

create policy event_payouts_select on public.event_payouts for select to authenticated
  using (public.event_access_level(event_id) >= 2 or user_id = auth.uid());
revoke insert, update, delete on public.event_payouts from authenticated;

create policy travel_claims_select on public.travel_claims for select to authenticated
  using (public.event_access_level(event_id) >= 2);
create policy travel_claims_write on public.travel_claims for all to authenticated
  using ((user_id = auth.uid() and public.event_access_level(event_id) >= 2) or public.is_event_manager(event_id))
  with check ((user_id = auth.uid() and public.event_access_level(event_id) >= 2) or public.is_event_manager(event_id));

create policy expenses_select on public.expenses for select to authenticated
  using (public.is_member(group_id)
         and (public.access_level(group_id) >= 2 or paid_by = auth.uid() or created_by = auth.uid()));
create policy expenses_insert on public.expenses for insert to authenticated
  with check (public.is_member(group_id) and created_by = auth.uid()
              and (paid_by = auth.uid() or public.is_manager(group_id)));
create policy expenses_update on public.expenses for update to authenticated
  using (public.is_manager(group_id) or (created_by = auth.uid() and reimbursed_at is null))
  with check (public.is_manager(group_id) or (created_by = auth.uid() and paid_by = auth.uid()));
create policy expenses_delete on public.expenses for delete to authenticated
  using (public.is_manager(group_id) or (created_by = auth.uid() and reimbursed_at is null));

create policy budget_ledger_select on public.budget_ledger for select to authenticated
  using (public.access_level(group_id) >= 2);
create policy budget_ledger_write on public.budget_ledger for all to authenticated
  using (public.is_manager(group_id) and type in ('vydavok', 'prenos'))
  with check (public.is_manager(group_id) and type in ('vydavok', 'prenos'));

create policy calendar_feeds_select on public.calendar_feeds for select to authenticated
  using (user_id = auth.uid());
revoke insert, update, delete on public.calendar_feeds from authenticated;

revoke all on public.event_finance, public.event_settlements, public.event_payouts, public.travel_claims,
  public.expenses, public.budget_ledger, public.calendar_feeds from anon;

-- ---------------------------------------------------------------------------
-- Funkcie volané z aplikácie
-- ---------------------------------------------------------------------------

-- Môj honorár k podujatiu (produkcia, hudobník, hosť) – bez prístupu k ostatným financiám.
create function public.my_event_fee(p_event uuid)
returns table (role text, fee_cents integer)
language sql stable security definer set search_path = '' as $$
  select x.role, x.fee
  from public.events e
  left join public.event_finance f on f.event_id = e.id
  cross join lateral (values
    ('hudobník', e.musician_user_id, coalesce(f.musician_fee_cents, 0)),
    ('hosť', e.guest_user_id, coalesce(f.guest_fee_cents, 0)),
    ('produkcia', e.production_user_id, coalesce(f.production_fee_cents, 0))
  ) as x(role, uid, fee)
  where e.id = p_event and x.uid = auth.uid() and public.is_member(e.group_id);
$$;

-- Uzavretie vyúčtovania. Výpočet robí server modulom settlement.ts z údajov v DB;
-- funkcia overí oprávnenie a stav, uloží výsledok, výplaty a zvyšok do budgetu.
create function public.close_settlement(p_event uuid, p_result jsonb, p_payouts jsonb, p_remainder_cents integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
begin
  select * into v_event from public.events where id = p_event;
  if v_event.id is null or not public.is_manager(v_event.group_id) then
    raise exception 'Vyúčtovanie uzatvára len manažér.' using errcode = '42501';
  end if;
  if v_event.status = 'zrusene' then
    raise exception 'Zrušené podujatie sa nevyúčtováva.' using errcode = 'P0001';
  end if;
  if v_event.starts_at > now() then
    raise exception 'Podujatie sa ešte neodohralo.' using errcode = 'P0001';
  end if;
  if public.is_settlement_closed(p_event) then
    raise exception 'Vyúčtovanie je už uzavreté.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.event_settlements where event_id = p_event) then
    raise exception 'Najprv zadajte príjmy podujatia.' using errcode = 'P0001';
  end if;

  insert into public.event_payouts (event_id, user_id, share_cents, travel_cents, payout_cents)
  select p_event, (p ->> 'userId')::uuid, (p ->> 'shareCents')::integer, (p ->> 'travelCents')::integer, (p ->> 'payoutCents')::integer
  from jsonb_array_elements(p_payouts) p;

  insert into public.budget_ledger (group_id, entry_date, type, amount_cents, description, event_id, created_by)
  values (v_event.group_id, (v_event.starts_at at time zone 'Europe/Bratislava')::date, 'zvysok', p_remainder_cents,
          'Zvyšok po rozdelení: ' || v_event.title, p_event, auth.uid());

  update public.event_settlements
     set closed_at = now(), closed_by = auth.uid(), result = p_result
   where event_id = p_event;

  update public.events set status = 'vyuctovane' where id = p_event;
end $$;

create function public.reopen_settlement(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_event_manager(p_event) then
    raise exception 'Vyúčtovanie otvára len manažér.' using errcode = '42501';
  end if;
  if not public.is_settlement_closed(p_event) then
    raise exception 'Vyúčtovanie nie je uzavreté.' using errcode = 'P0001';
  end if;
  delete from public.event_payouts where event_id = p_event;
  delete from public.budget_ledger where event_id = p_event and type = 'zvysok';
  update public.event_settlements set closed_at = null, closed_by = null, result = null where event_id = p_event;
  update public.events set status = 'odohrane' where id = p_event and status = 'vyuctovane';
end $$;

-- Odber kalendára: nový tajný odkaz (vráti token raz, v DB je hash).
create function public.rotate_calendar_feed() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then
    raise exception 'Nie ste prihlásený.' using errcode = '42501';
  end if;
  insert into public.calendar_feeds (user_id, token_hash)
  values (auth.uid(), encode(extensions.digest(v_token, 'sha256'), 'hex'))
  on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now();
  return v_token;
end $$;

create function public.delete_calendar_feed() returns void
language sql security definer set search_path = '' as $$
  delete from public.calendar_feeds where user_id = auth.uid();
$$;

-- Obsadenosť pre hľadanie termínu: rozšírená o podujatia tejto skupiny (s ID, bez osobných detailov).
create or replace function public.group_busy(p_group uuid, p_from timestamptz, p_to timestamptz)
returns table (user_id uuid, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_manager(p_group) then
    raise exception 'Obsadenosť ostatných vidí len manažér.' using errcode = '42501';
  end if;
  return query
    select a.user_id, a.starts_at, a.ends_at
    from public.activities a
    join public.group_members gm on gm.user_id = a.user_id and gm.group_id = p_group
    where a.starts_at < p_to and a.ends_at > p_from
    union all
    select ep.user_id, e.starts_at, coalesce(e.ends_at, e.starts_at + interval '2 hours')
    from public.event_participants ep
    join public.events e on e.id = ep.event_id
    join public.group_members gm on gm.user_id = ep.user_id and gm.group_id = p_group
    where e.group_id <> p_group
      and e.status <> 'zrusene' and ep.status <> 'odmietol'
      and e.starts_at < p_to and coalesce(e.ends_at, e.starts_at + interval '2 hours') > p_from;
end $$;

-- ---------------------------------------------------------------------------
-- Úložisko bločkov
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do nothing;

-- Cesta: {group_id}/{expense_id}/{súbor}. Prístup = prístup k výdavku (RLS na expenses platí aj v poddopyte).
create policy receipts_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.expenses e where e.id::text = (storage.foldername(name))[2] and e.group_id::text = (storage.foldername(name))[1]));
create policy receipts_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and exists (
    select 1 from public.expenses e
    where e.id::text = (storage.foldername(name))[2] and e.group_id::text = (storage.foldername(name))[1]
      and (e.created_by = auth.uid() or public.is_manager(e.group_id))));
create policy receipts_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and exists (
    select 1 from public.expenses e
    where e.id::text = (storage.foldername(name))[2] and e.group_id::text = (storage.foldername(name))[1]
      and (e.created_by = auth.uid() or public.is_manager(e.group_id))));

-- ---------------------------------------------------------------------------
-- Práva na funkcie
-- ---------------------------------------------------------------------------
revoke execute on function public.check_event_people() from public, anon, authenticated;
revoke execute on function public.event_contract_status() from public, anon, authenticated;
revoke execute on function public.guard_closed_event() from public, anon, authenticated;
revoke execute on function public.guard_settlement() from public, anon, authenticated;
revoke execute on function public.mark_event_played() from public, anon, authenticated;
revoke execute on function public.check_travel_claim() from public, anon, authenticated;
revoke execute on function public.guard_expense() from public, anon, authenticated;
revoke execute on function public.event_access_level(uuid) from public, anon;
revoke execute on function public.is_event_manager(uuid) from public, anon;
revoke execute on function public.is_settlement_closed(uuid) from public, anon;
revoke execute on function public.my_event_fee(uuid) from public, anon;
revoke execute on function public.close_settlement(uuid, jsonb, jsonb, integer) from public, anon;
revoke execute on function public.reopen_settlement(uuid) from public, anon;
revoke execute on function public.rotate_calendar_feed() from public, anon;
revoke execute on function public.delete_calendar_feed() from public, anon;
grant execute on function public.event_access_level(uuid), public.is_event_manager(uuid), public.is_settlement_closed(uuid),
  public.my_event_fee(uuid), public.close_settlement(uuid, jsonb, jsonb, integer), public.reopen_settlement(uuid),
  public.rotate_calendar_feed(), public.delete_calendar_feed() to authenticated;
