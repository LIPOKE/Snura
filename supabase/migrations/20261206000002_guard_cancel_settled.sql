-- Vyúčtované (uzavreté) podujatie sa nedá zrušiť; najprv treba vyúčtovanie znova otvoriť.
create function public.guard_cancel_settled() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'zrusene' and old.status <> 'zrusene' and public.is_settlement_closed(old.id) then
    raise exception 'Vyúčtované podujatie sa nedá zrušiť. Najprv znova otvor vyúčtovanie.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger events_guard_cancel_settled before update of status on public.events
  for each row execute function public.guard_cancel_settled();
