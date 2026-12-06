-- Šnúra – fáza 1: používatelia, skupiny, úlohy, pozvánky, aktivity, podujatia, schvaľovanie.
-- Oprávnenia podľa SPEC časť 5 sú vynútené v RLS. Pomocné funkcie sú SECURITY DEFINER,
-- aby sa politiky nezacyklili (group_members sa číta aj z politík group_members).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Typy
-- ---------------------------------------------------------------------------
create type public.member_role as enum ('herec', 'manazer', 'produkcia', 'hudobnik', 'host');
create type public.event_status as enum ('navrh', 'potvrdene', 'zazmluvnene', 'odohrane', 'vyuctovane', 'zrusene');
create type public.participant_status as enum ('caka', 'potvrdil', 'odmietol');
create type public.invitation_status as enum ('caka', 'prijata', 'zrusena', 'expirovana');
create type public.settlement_type as enum ('zmluva', 'faktura');

-- ---------------------------------------------------------------------------
-- Tabuľky
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Verejná časť profilu – vidia ju spoluhráči zo spoločných skupín.';

create table public.profiles_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  birth_date date,
  address text,
  iban text,
  settlement_type public.settlement_type not null default 'zmluva',
  business_name text,
  ico text,
  dic text,
  vehicle_consumption_l100 numeric(4, 1) check (vehicle_consumption_l100 is null or vehicle_consumption_l100 between 0 and 50),
  license_plate text,
  updated_at timestamptz not null default now()
);
comment on table public.profiles_private is 'Osobné údaje (GDPR). Priamo ich číta len vlastník; manažér a správca cez get_member_private(), ktorá zapisuje audit.';

create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
comment on table public.app_admins is 'Správca aplikácie – nadradené GDPR oprávnenia.';

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  roles public.member_role[] not null check (cardinality(roles) > 0),
  -- predvolené honoráre (v centoch); čítať ich smie len manažér a dotknutý člen (pozri granty nižšie)
  default_fee_production_cents integer check (default_fee_production_cents >= 0),
  default_fee_musician_cents integer check (default_fee_musician_cents >= 0),
  default_fee_guest_cents integer check (default_fee_guest_cents >= 0),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and position('@' in email) > 1),
  full_name text,
  roles public.member_role[] not null check (cardinality(roles) > 0),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  status public.invitation_status not null default 'caka',
  invited_by uuid references public.profiles (id) on delete set null,
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index invitations_group_idx on public.invitations (group_id);
create index invitations_email_idx on public.invitations (email) where status = 'caka';

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index activities_user_time_idx on public.activities (user_id, starts_at);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 200),
  type text not null default 'vystupenie',
  starts_at timestamptz not null,
  ends_at timestamptz,
  city text,
  note text,
  status public.event_status not null default 'navrh',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index events_group_time_idx on public.events (group_id, starts_at);

create table public.event_participants (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.participant_status not null default 'caka',
  confirmed_by uuid references public.profiles (id) on delete set null,
  responded_at timestamptz,
  primary key (event_id, user_id)
);
create index event_participants_user_idx on public.event_participants (user_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id text,
  group_id uuid,
  at timestamptz not null default now()
);
comment on table public.audit_log is 'Kto, čo, nad čím. Nikdy neukladá hodnoty osobných údajov.';

-- ---------------------------------------------------------------------------
-- Pomocné funkcie pre RLS
-- ---------------------------------------------------------------------------
create function public.is_app_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

create function public.my_roles(p_group uuid) returns public.member_role[]
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select roles from public.group_members where group_id = p_group and user_id = auth.uid()),
    '{}'::public.member_role[]);
$$;

create function public.is_member(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid());
$$;

create function public.is_manager(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = auth.uid() and 'manazer' = any (roles));
$$;

-- Úroveň prístupu v skupine: 3 manažér, 2 herec, 1 produkcia/hudobník/hosť, 0 nie je člen.
-- Pri viacerých úlohách platí vyššia (SPEC 5).
create function public.access_level(p_group uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case
    when 'manazer' = any (r) then 3
    when 'herec' = any (r) then 2
    when cardinality(r) > 0 then 1
    else 0 end
  from (select public.my_roles(p_group) as r) x;
$$;

create function public.shares_group_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_user);
$$;

create function public.is_manager_of(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and 'manazer' = any (a.roles) and b.user_id = p_user);
$$;

create function public.event_group(p_event uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.events where id = p_event;
$$;

-- ---------------------------------------------------------------------------
-- Triggery
-- ---------------------------------------------------------------------------
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger profiles_private_updated_at before update on public.profiles_private
  for each row execute function public.set_updated_at();
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

-- Nový účet → profil + prázdne osobné údaje.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), lower(new.email));
  insert into public.profiles_private (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- Audit zmien osobných údajov (bez hodnôt).
create function public.audit_private_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (actor_id, action, table_name, record_id)
  values (auth.uid(), lower(tg_op), tg_table_name, coalesce(new.user_id, old.user_id)::text);
  return coalesce(new, old);
end $$;

create trigger profiles_private_audit after insert or update or delete on public.profiles_private
  for each row execute function public.audit_private_change();

-- V skupine musí zostať aspoň jeden manažér.
create function public.ensure_group_has_manager() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid := coalesce(old.group_id, new.group_id);
begin
  if exists (select 1 from public.groups where id = v_group)
     and not exists (select 1 from public.group_members where group_id = v_group and 'manazer' = any (roles)) then
    raise exception 'V skupine musí zostať aspoň jeden manažér.' using errcode = 'P0001';
  end if;
  return null;
end $$;

create constraint trigger group_members_keep_manager
  after update or delete on public.group_members
  deferrable initially deferred
  for each row execute function public.ensure_group_has_manager();

-- Účastník podujatia musí byť členom skupiny podujatia.
create function public.check_participant_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.group_members gm join public.events e on e.group_id = gm.group_id
    where e.id = new.event_id and gm.user_id = new.user_id) then
    raise exception 'Účastník nie je členom skupiny.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger event_participants_member before insert on public.event_participants
  for each row execute function public.check_participant_member();

-- Odpoveď na termín: kto a kedy; odpovedať sa dá len na návrh alebo potvrdený termín.
create function public.stamp_participant_response() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status public.event_status;
begin
  if new.event_id <> old.event_id or new.user_id <> old.user_id then
    raise exception 'Účastníka nemožno presunúť.' using errcode = 'P0001';
  end if;
  if new.status is distinct from old.status then
    select status into v_status from public.events where id = new.event_id;
    if v_status not in ('navrh', 'potvrdene') then
      raise exception 'Na toto podujatie už nemožno odpovedať.' using errcode = 'P0001';
    end if;
    new.confirmed_by := case when new.status = 'caka' then null else auth.uid() end;
    new.responded_at := case when new.status = 'caka' then null else now() end;
  end if;
  return new;
end $$;

create trigger event_participants_stamp before update on public.event_participants
  for each row execute function public.stamp_participant_response();

-- navrh ↔ potvrdene podľa odpovedí (SPEC 4: všetci potvrdili → potvrdene).
create function public.recompute_event_status(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_all_confirmed boolean;
begin
  select count(*) > 0 and bool_and(status = 'potvrdil') into v_all_confirmed
  from public.event_participants where event_id = p_event;

  update public.events
     set status = case when v_all_confirmed then 'potvrdene'::public.event_status else 'navrh'::public.event_status end
   where id = p_event
     and status in ('navrh', 'potvrdene')
     and status <> case when v_all_confirmed then 'potvrdene'::public.event_status else 'navrh'::public.event_status end;
end $$;

create function public.after_participant_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.recompute_event_status(coalesce(new.event_id, old.event_id));
  return null;
end $$;

create trigger event_participants_recompute after insert or update or delete on public.event_participants
  for each row execute function public.after_participant_change();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.profiles_private enable row level security;
alter table public.app_admins enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.invitations enable row level security;
alter table public.activities enable row level security;
alter table public.events enable row level security;
alter table public.event_participants enable row level security;
alter table public.audit_log enable row level security;

-- profiles: seba, spoluhráčov a (správca) všetkých
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group_with(id) or public.is_app_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_manager_of(id) or public.is_app_admin())
  with check (id = auth.uid() or public.is_manager_of(id) or public.is_app_admin());

-- profiles_private: priamo len vlastník; manažér/správca čítajú cez get_member_private()
create policy profiles_private_select on public.profiles_private for select to authenticated
  using (user_id = auth.uid());
create policy profiles_private_update on public.profiles_private for update to authenticated
  using (user_id = auth.uid() or public.is_manager_of(user_id) or public.is_app_admin())
  with check (user_id = auth.uid() or public.is_manager_of(user_id) or public.is_app_admin());

-- app_admins: každý vidí len, či je sám správca
create policy app_admins_select on public.app_admins for select to authenticated
  using (user_id = auth.uid());

-- groups: zakladá sa cez create_group()
create policy groups_select on public.groups for select to authenticated
  using (public.is_member(id));
create policy groups_update on public.groups for update to authenticated
  using (public.is_manager(id)) with check (public.is_manager(id));
create policy groups_delete on public.groups for delete to authenticated
  using (public.is_manager(id));

-- group_members: vidia členovia; mení manažér; odísť môže každý sám
create policy group_members_select on public.group_members for select to authenticated
  using (public.is_member(group_id));
create policy group_members_insert on public.group_members for insert to authenticated
  with check (public.is_manager(group_id));
create policy group_members_update on public.group_members for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (public.is_manager(group_id) or user_id = auth.uid());

-- Honoráre v group_members nesmú čítať ostatní členovia → stĺpcové práva + funkcia.
revoke select on public.group_members from anon, authenticated;
grant select (group_id, user_id, roles, created_at) on public.group_members to authenticated;

-- invitations: len manažér skupiny (vytvára sa cez create_invitation())
create policy invitations_select on public.invitations for select to authenticated
  using (public.is_manager(group_id));
create policy invitations_update on public.invitations for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));

-- activities: výlučne vlastník (manažér dostane len čas cez group_busy())
create policy activities_all on public.activities for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- events: vidia členovia, navrhuje a upravuje manažér
create policy events_select on public.events for select to authenticated
  using (public.is_member(group_id));
create policy events_insert on public.events for insert to authenticated
  with check (public.is_manager(group_id) and created_by = auth.uid());
create policy events_update on public.events for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));
create policy events_delete on public.events for delete to authenticated
  using (public.is_manager(group_id));

-- event_participants: vidia členovia; odpovedá člen sám alebo manažér za neho
create policy event_participants_select on public.event_participants for select to authenticated
  using (public.is_member(public.event_group(event_id)));
create policy event_participants_insert on public.event_participants for insert to authenticated
  with check (public.is_manager(public.event_group(event_id)));
create policy event_participants_update on public.event_participants for update to authenticated
  using (user_id = auth.uid() or public.is_manager(public.event_group(event_id)))
  with check (user_id = auth.uid() or public.is_manager(public.event_group(event_id)));
create policy event_participants_delete on public.event_participants for delete to authenticated
  using (public.is_manager(public.event_group(event_id)));

revoke update on public.event_participants from anon, authenticated;
grant update (status) on public.event_participants to authenticated;

-- audit_log: číta len správca, zapisujú len funkcie
create policy audit_log_select on public.audit_log for select to authenticated
  using (public.is_app_admin());

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;

-- anon nemá k dátam prístup vôbec
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- Funkcie volané z aplikácie
-- ---------------------------------------------------------------------------

-- Založenie skupiny: zakladateľ sa stane manažérom.
create function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Nie ste prihlásený.' using errcode = '42501';
  end if;
  insert into public.groups (name, created_by) values (btrim(p_name), auth.uid()) returning id into v_id;
  insert into public.group_members (group_id, user_id, roles) values (v_id, auth.uid(), array['manazer']::public.member_role[]);
  return v_id;
end $$;

-- Pozvánka: vracia token v čitateľnej podobe len raz, v databáze je hash.
create function public.create_invitation(
  p_group uuid, p_email text, p_roles public.member_role[], p_full_name text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
  v_email text := lower(btrim(p_email));
begin
  if not public.is_manager(p_group) then
    raise exception 'Pozývať môže len manažér skupiny.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.group_members gm join public.profiles p on p.id = gm.user_id
    where gm.group_id = p_group and p.email = v_email) then
    raise exception 'Tento človek už je členom skupiny.' using errcode = 'P0001';
  end if;
  -- staršie čakajúce pozvánky na ten istý e-mail zrušiť
  update public.invitations set status = 'zrusena'
   where group_id = p_group and email = v_email and status = 'caka';
  insert into public.invitations (group_id, email, full_name, roles, token_hash, invited_by)
  values (p_group, v_email, nullif(btrim(p_full_name), ''), p_roles,
          encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid());
  return v_token;
end $$;

-- Náhľad pozvánky podľa tokenu (pre stránku /pozvanka/[token]).
create function public.invitation_preview(p_token text)
returns table (group_name text, email text, roles public.member_role[], status public.invitation_status, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.name, i.email, i.roles,
         case when i.status = 'caka' and i.expires_at < now() then 'expirovana'::public.invitation_status else i.status end,
         i.expires_at
  from public.invitations i join public.groups g on g.id = i.group_id
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create function public.accept_invitation_row(p_inv public.invitations) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null then
    raise exception 'Nie ste prihlásený.' using errcode = '42501';
  end if;
  if p_inv.id is null or p_inv.status <> 'caka' then
    raise exception 'Pozvánka neexistuje alebo už bola použitá.' using errcode = 'P0001';
  end if;
  if p_inv.expires_at < now() then
    update public.invitations set status = 'expirovana' where id = p_inv.id;
    raise exception 'Platnosť pozvánky vypršala. Požiadajte manažéra o novú.' using errcode = 'P0001';
  end if;
  if p_inv.email <> v_email then
    raise exception 'Pozvánka je určená pre iný e-mail (%).', p_inv.email using errcode = '42501';
  end if;

  insert into public.group_members (group_id, user_id, roles)
  values (p_inv.group_id, auth.uid(), p_inv.roles)
  on conflict (group_id, user_id) do update
    set roles = (select array_agg(distinct r) from unnest(public.group_members.roles || excluded.roles) r);

  update public.profiles set full_name = p_inv.full_name
   where id = auth.uid() and full_name = '' and p_inv.full_name is not null;

  update public.invitations
     set status = 'prijata', accepted_by = auth.uid(), accepted_at = now()
   where id = p_inv.id;
  return p_inv.group_id;
end $$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invitations;
begin
  select * into v_inv from public.invitations
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  return public.accept_invitation_row(v_inv);
end $$;

-- Pozvánky čakajúce na môj e-mail (ak už mám účet a prihlásim sa).
create function public.my_pending_invitations()
returns table (id uuid, group_name text, roles public.member_role[], expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, g.name, i.roles, i.expires_at
  from public.invitations i join public.groups g on g.id = i.group_id
  where i.email = lower(auth.jwt() ->> 'email') and i.status = 'caka' and i.expires_at > now()
  order by i.created_at desc;
$$;

create function public.accept_invitation_by_id(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_inv public.invitations;
begin
  select * into v_inv from public.invitations where id = p_id;
  return public.accept_invitation_row(v_inv);
end $$;

-- Navrhnutie podujatia s účastníkmi v jednej transakcii.
create function public.propose_event(
  p_group uuid, p_title text, p_starts_at timestamptz, p_ends_at timestamptz,
  p_participants uuid[], p_type text default 'vystupenie', p_city text default null, p_note text default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.is_manager(p_group) then
    raise exception 'Podujatie môže navrhnúť len manažér.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_participants), 0) = 0 then
    raise exception 'Vyberte aspoň jedného účastníka.' using errcode = 'P0001';
  end if;
  insert into public.events (group_id, title, type, starts_at, ends_at, city, note, created_by)
  values (p_group, btrim(p_title), coalesce(nullif(btrim(p_type), ''), 'vystupenie'), p_starts_at, p_ends_at,
          nullif(btrim(p_city), ''), nullif(btrim(p_note), ''), auth.uid())
  returning id into v_id;
  insert into public.event_participants (event_id, user_id)
  select v_id, u from (select distinct unnest(p_participants) as u) x;
  return v_id;
end $$;

-- Obsadenosť členov skupiny – LEN čas, bez názvu a miesta (SPEC 5, 9). Len pre manažéra.
-- Zahŕňa osobné aktivity a podujatia iných skupín. Podujatia tejto skupiny sa čítajú normálne z events.
create function public.group_busy(p_group uuid, p_from timestamptz, p_to timestamptz)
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

-- Osobné údaje člena: vlastník, manažér jeho skupiny, správca. Každé čítanie sa auditne zapíše.
create function public.get_member_private(p_user uuid, p_group uuid default null)
returns setof public.profiles_private
language plpgsql security definer set search_path = '' as $$
begin
  if not (p_user = auth.uid() or public.is_manager_of(p_user) or public.is_app_admin()) then
    raise exception 'Na tieto údaje nemáte oprávnenie.' using errcode = '42501';
  end if;
  if p_user <> auth.uid() then
    insert into public.audit_log (actor_id, action, table_name, record_id, group_id)
    values (auth.uid(), 'read', 'profiles_private', p_user::text, p_group);
  end if;
  return query select * from public.profiles_private where user_id = p_user;
end $$;

-- Predvolené honoráre: manažér skupiny alebo dotknutý člen.
create function public.member_fees(p_group uuid)
returns table (user_id uuid, default_fee_production_cents integer, default_fee_musician_cents integer, default_fee_guest_cents integer)
language sql stable security definer set search_path = '' as $$
  select gm.user_id, gm.default_fee_production_cents, gm.default_fee_musician_cents, gm.default_fee_guest_cents
  from public.group_members gm
  where gm.group_id = p_group and (public.is_manager(p_group) or gm.user_id = auth.uid());
$$;

-- Funkcie nemajú byť volateľné anonymne (okrem náhľadu pozvánky).
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.invitation_preview(text) to anon;

-- Interné funkcie (triggery, pomocné) nesmie volať klient – napr. accept_invitation_row prijíma celý riadok.
revoke execute on function public.accept_invitation_row(public.invitations) from authenticated;
revoke execute on function public.recompute_event_status(uuid) from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.handle_user_email_change() from authenticated;
revoke execute on function public.audit_private_change() from authenticated;
revoke execute on function public.ensure_group_has_manager() from authenticated;
revoke execute on function public.check_participant_member() from authenticated;
revoke execute on function public.stamp_participant_response() from authenticated;
revoke execute on function public.after_participant_change() from authenticated;
revoke execute on function public.set_updated_at() from authenticated;
