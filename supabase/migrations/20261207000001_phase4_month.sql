-- Fáza 4: zrušenie podujatia s nákladmi, mesačné vyúčtovanie, predlohy zmlúv,
-- dokumenty (zmluvy, podklady k faktúram), pošta na odoslanie, údaje objednávateľa.

-- ---------------------------------------------------------------------------
-- Objednávateľ (skupina) – do zmlúv a podkladov k faktúram
-- ---------------------------------------------------------------------------
alter table public.groups
  add column billing_name text check (billing_name is null or length(billing_name) <= 200),
  add column billing_address text check (billing_address is null or length(billing_address) <= 300),
  add column billing_ico text check (billing_ico is null or length(billing_ico) <= 20),
  add column billing_dic text check (billing_dic is null or length(billing_dic) <= 20),
  add column billing_signatory text check (billing_signatory is null or length(billing_signatory) <= 120);

-- Mesiac podujatia v slovenskom čase (prvý deň mesiaca).
create function public.event_month(p_starts timestamptz) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('month', p_starts at time zone 'Europe/Bratislava')::date;
$$;

-- ---------------------------------------------------------------------------
-- Tabuľky
-- ---------------------------------------------------------------------------
create type public.document_type as enum ('zmluva', 'podklad_faktura');
create type public.document_status as enum ('vytvoreny', 'zruseny');

create table public.monthly_settlements (
  group_id uuid not null references public.groups (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  closed_at timestamptz not null default now(),
  closed_by uuid references public.profiles (id) on delete set null,
  primary key (group_id, month)
);

create function public.is_month_closed(p_group uuid, p_month date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.monthly_settlements where group_id = p_group and month = p_month);
$$;

create table public.contract_templates (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  version integer not null,
  file_name text not null check (length(file_name) between 1 and 200),
  storage_path text,
  uploaded_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (group_id, version)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.document_type not null,
  -- monthly: obdobie (1. deň mesiaca); per-event (hudobník/hosť): event_id
  period date check (period is null or extract(day from period) = 1),
  event_id uuid references public.events (id) on delete set null,
  role text not null check (role in ('mesacne', 'hudobnik', 'host')),
  template_id uuid references public.contract_templates (id) on delete set null,
  items jsonb not null default '[]',
  total_cents integer not null,
  file_name text not null,
  storage_path text,
  status public.document_status not null default 'vytvoreny',
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((role = 'mesacne') = (period is not null))
);
create index documents_group_idx on public.documents (group_id, created_at);
create index documents_user_idx on public.documents (user_id);
create unique index documents_one_monthly on public.documents (group_id, user_id, period)
  where status = 'vytvoreny' and role = 'mesacne';
create unique index documents_one_per_event on public.documents (event_id, user_id, role)
  where status = 'vytvoreny' and role <> 'mesacne';

create table public.outbox (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  to_email text not null,
  subject text not null,
  body text not null,
  document_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  sent_by uuid references public.profiles (id) on delete set null,
  cancelled_at timestamptz
);
create index outbox_group_idx on public.outbox (group_id, created_at);

-- ---------------------------------------------------------------------------
-- Triggery
-- ---------------------------------------------------------------------------
create function public.template_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('contract_templates:' || new.group_id::text));
  select coalesce(max(version), 0) + 1 into new.version from public.contract_templates where group_id = new.group_id;
  new.uploaded_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
create trigger contract_templates_version before insert on public.contract_templates
  for each row execute function public.template_version();

create function public.outbox_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.sent_at is distinct from old.sent_at then
    new.sent_by := case when new.sent_at is null then null else auth.uid() end;
  end if;
  return new;
end $$;
create trigger outbox_stamp before update on public.outbox
  for each row execute function public.outbox_stamp();

-- Vyúčtovanie podujatia v uzavretom mesiaci sa nedá meniť ani znova otvoriť.
create function public.guard_month_settlement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
begin
  select * into v_event from public.events where id = coalesce(new.event_id, old.event_id);
  if public.is_month_closed(v_event.group_id, public.event_month(v_event.starts_at)) then
    raise exception 'Mesiac je uzavretý. Najprv ho znova otvor.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger event_settlements_month before insert or update or delete on public.event_settlements
  for each row execute function public.guard_month_settlement();

-- Dokumenty: overenie, že člen a podujatie patria do skupiny.
create function public.check_document() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members where group_id = new.group_id and user_id = new.user_id) then
    raise exception 'Dokument sa dá vytvoriť len členovi skupiny.' using errcode = 'P0001';
  end if;
  if new.event_id is not null and public.event_group(new.event_id) <> new.group_id then
    raise exception 'Podujatie nepatrí do skupiny.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger documents_check before insert on public.documents
  for each row execute function public.check_document();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.monthly_settlements enable row level security;
alter table public.contract_templates enable row level security;
alter table public.documents enable row level security;
alter table public.outbox enable row level security;

create policy monthly_settlements_select on public.monthly_settlements for select to authenticated
  using (public.access_level(group_id) >= 2);
revoke insert, update, delete on public.monthly_settlements from authenticated;

create policy contract_templates_select on public.contract_templates for select to authenticated
  using (public.is_manager(group_id));
create policy contract_templates_insert on public.contract_templates for insert to authenticated
  with check (public.is_manager(group_id));
create policy contract_templates_update on public.contract_templates for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));
revoke update, delete on public.contract_templates from authenticated;
grant update (storage_path) on public.contract_templates to authenticated;

-- Dokument vidí len jeho vlastník a manažér skupiny (nie ostatní herci).
create policy documents_select on public.documents for select to authenticated
  using (user_id = auth.uid() or public.is_manager(group_id));
create policy documents_insert on public.documents for insert to authenticated
  with check (public.is_manager(group_id) and status = 'vytvoreny');
create policy documents_update on public.documents for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));
revoke update, delete on public.documents from authenticated;
grant update (storage_path, status) on public.documents to authenticated;

create policy outbox_select on public.outbox for select to authenticated
  using (public.is_manager(group_id));
create policy outbox_insert on public.outbox for insert to authenticated
  with check (public.is_manager(group_id) and sent_at is null and cancelled_at is null);
create policy outbox_update on public.outbox for update to authenticated
  using (public.is_manager(group_id)) with check (public.is_manager(group_id));
revoke update, delete on public.outbox from authenticated;
grant update (sent_at, cancelled_at) on public.outbox to authenticated;

revoke all on public.monthly_settlements, public.contract_templates, public.documents, public.outbox from anon;

-- ---------------------------------------------------------------------------
-- Funkcie
-- ---------------------------------------------------------------------------

-- Zrušenie podujatia: potvrdené výdavky idú do budgetu ako mínus (SPEC 4).
create function public.cancel_event(p_event uuid, p_expense_ids uuid[] default '{}')
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_event public.events;
  v_sum integer;
begin
  select * into v_event from public.events where id = p_event;
  if v_event.id is null or not public.is_manager(v_event.group_id) then
    raise exception 'Podujatie ruší len manažér.' using errcode = '42501';
  end if;
  if v_event.status = 'zrusene' then
    raise exception 'Podujatie je už zrušené.' using errcode = 'P0001';
  end if;

  select coalesce(sum(amount_cents), 0)::integer into v_sum
  from public.expenses where event_id = p_event and id = any (coalesce(p_expense_ids, '{}'));
  if cardinality(coalesce(p_expense_ids, '{}')) <> (select count(*) from public.expenses where event_id = p_event and id = any (p_expense_ids)) then
    raise exception 'Niektorý výdavok nepatrí k podujatiu.' using errcode = 'P0001';
  end if;

  update public.events set status = 'zrusene' where id = p_event; -- guard_cancel_settled bráni vyúčtovaným

  if v_sum > 0 then
    insert into public.budget_ledger (group_id, entry_date, type, amount_cents, description, event_id, created_by)
    values (v_event.group_id, (v_event.starts_at at time zone 'Europe/Bratislava')::date, 'zrusene', -v_sum,
            'Náklady zrušeného podujatia: ' || v_event.title, p_event, auth.uid());
  end if;

  update public.documents set status = 'zruseny' where event_id = p_event and status = 'vytvoreny';
  update public.outbox o set cancelled_at = now()
   where o.sent_at is null and o.cancelled_at is null
     and exists (select 1 from public.documents d where d.id = any (o.document_ids) and d.event_id = p_event);
  return v_sum;
end $$;

-- Uzavretie mesiaca: všetky nezrušené podujatia mesiaca musia byť vyúčtované.
create function public.close_month(p_group uuid, p_month date) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_open integer;
begin
  if not public.is_manager(p_group) then
    raise exception 'Mesiac uzatvára len manažér.' using errcode = '42501';
  end if;
  if extract(day from p_month) <> 1 then
    raise exception 'Neplatný mesiac.' using errcode = 'P0001';
  end if;
  if public.is_month_closed(p_group, p_month) then
    raise exception 'Mesiac je už uzavretý.' using errcode = 'P0001';
  end if;
  select count(*) into v_open from public.events
   where group_id = p_group and public.event_month(starts_at) = p_month and status not in ('zrusene', 'vyuctovane');
  if v_open > 0 then
    raise exception 'V mesiaci sú ešte nevyúčtované podujatia (%).', v_open using errcode = 'P0001';
  end if;
  insert into public.monthly_settlements (group_id, month, closed_by) values (p_group, p_month, auth.uid());
end $$;

-- Znovuotvorenie mesiaca: mesačné dokumenty sa zrušia, neodoslané e-maily k nim tiež.
create function public.reopen_month(p_group uuid, p_month date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_manager(p_group) then
    raise exception 'Mesiac otvára len manažér.' using errcode = '42501';
  end if;
  if not public.is_month_closed(p_group, p_month) then
    raise exception 'Mesiac nie je uzavretý.' using errcode = 'P0001';
  end if;
  update public.outbox o set cancelled_at = now()
   where o.group_id = p_group and o.sent_at is null and o.cancelled_at is null
     and exists (select 1 from public.documents d where d.id = any (o.document_ids) and d.period = p_month and d.role = 'mesacne');
  update public.documents set status = 'zruseny'
   where group_id = p_group and period = p_month and role = 'mesacne' and status = 'vytvoreny';
  delete from public.monthly_settlements where group_id = p_group and month = p_month;
end $$;

revoke execute on function public.cancel_event(uuid, uuid[]) from public, anon;
revoke execute on function public.close_month(uuid, date) from public, anon;
revoke execute on function public.reopen_month(uuid, date) from public, anon;
revoke execute on function public.template_version() from public, anon, authenticated;
revoke execute on function public.guard_month_settlement() from public, anon, authenticated;
revoke execute on function public.check_document() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Úložiská: predlohy (len manažér) a dokumenty (vlastník + manažér)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('templates', 'templates', false, 10485760, array['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('documents', 'documents', false, 10485760, array['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/pdf'])
on conflict (id) do nothing;

-- templates: {group_id}/{template_id}.docx
create policy templates_select on storage.objects for select to authenticated
  using (bucket_id = 'templates' and public.is_manager(((storage.foldername(name))[1])::uuid));
create policy templates_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'templates' and public.is_manager(((storage.foldername(name))[1])::uuid));

-- documents: {group_id}/{document_id}/{súbor}; prístup = prístup k riadku dokumentu
create policy documents_files_select on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (
    select 1 from public.documents d where d.id::text = (storage.foldername(name))[2] and d.group_id::text = (storage.foldername(name))[1]));
create policy documents_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and exists (
    select 1 from public.documents d where d.id::text = (storage.foldername(name))[2] and d.group_id::text = (storage.foldername(name))[1]
      and public.is_manager(d.group_id)));
