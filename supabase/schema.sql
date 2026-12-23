-- City Car Wash (Supabase / PostgreSQL)
-- Run this whole file once: SQL Editor > New query > Run. It is safe to run again.

create extension if not exists pgcrypto;

-- ---------- staff accounts ----------
-- New accounts are INACTIVE until an admin switches them on, so a stranger who signs up gets nothing.
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  authentication_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role text not null default 'attendant' check (role in ('admin','attendant')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_staff() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.staff (authentication_id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email)
  on conflict (authentication_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_staff();

-- picks up accounts created before this file was run
insert into public.staff (authentication_id, full_name, email)
select id, split_part(email,'@',1), email from auth.users where email is not null
on conflict (authentication_id) do nothing;

create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where authentication_id = auth.uid() and active
$$;

-- ---------- price list (GH₵). null = that service is not offered ----------
create table if not exists public.vehicle_types (
  name text primary key,
  sort_order int not null default 0,
  active boolean not null default true,
  wash numeric(10,2) check (wash >= 0),
  engine numeric(10,2) check (engine >= 0),
  blow numeric(10,2) check (blow >= 0),
  under numeric(10,2) check (under >= 0),
  vacuum numeric(10,2) check (vacuum >= 0),
  premium numeric(10,2) check (premium >= 0),
  interior numeric(10,2) check (interior >= 0)
);
alter table public.vehicle_types add column if not exists active boolean not null default true;
insert into public.vehicle_types (name, sort_order, wash, engine, blow, under, vacuum, premium, interior)
select seed.* from (values
  ('Saloon / Sedan',    1,  20, 20, 15, 20, 30, 120, 100),
  ('SUV / 4x4',         2,  30, 30, 25, 30, 30, 150, 120),
  ('Motorbike (Motto)', 3,  15, null, null, null, null, null, null),
  ('Aboboya',           4,  20, null, null, null, null, null, null),
  ('Sprinter',          5,  40, 40, 30, 40, 30, null, null),
  ('Mini Kia',          6,  20, 20, 15, 20, 30, null, null),
  ('Kia Bongo',         7,  30, 30, 25, 30, 30, null, null),
  ('Kia Mighty',        8,  40, 40, 35, 40, 30, null, null),
  ('Coaster Bus',       9,  60, 60, 50, 60, 30, null, null),
  ('Kia Rhino',        10,  50, 50, 40, 50, 30, null, null),
  ('Heavy Duty',       11, 100, null, 90, null, 30, null, null),
  ('Urvan',            12,  30, 30, 25, 30, 30, null, null)
) as seed(name, sort_order, wash, engine, blow, under, vacuum, premium, interior)
where not exists (select 1 from public.vehicle_types)
on conflict (name) do nothing;

-- ---------- one row per car washed ----------
create table if not exists public.wash_records (
  id uuid primary key default gen_random_uuid(),
  wash_date date not null default ((now() at time zone 'Africa/Accra')::date),
  car_number text not null check (length(btrim(car_number)) > 0),
  washer_name text not null check (length(btrim(washer_name)) > 0),
  vehicle_type text not null references public.vehicle_types(name) on update cascade,
  services text[] not null check (
    cardinality(services) > 0 and
    services <@ array['body','engine','under','blow','vacuum','premium','interior','paint','tyre','waxing','rim']::text[]),
  amount numeric(10,2) not null check (amount >= 0),
  status text not null default 'washing' check (status in ('washing','done')),
  notes text not null default '',
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wash_records_date_idx on public.wash_records (wash_date desc, created_at desc);

create or replace function public.tidy_wash_record() returns trigger language plpgsql as $$
begin
  new.car_number = upper(btrim(new.car_number));
  new.washer_name = btrim(new.washer_name);
  new.updated_at = now();
  if tg_op = 'UPDATE' then new.created_by = old.created_by; new.created_at = old.created_at; end if;
  return new;
end $$;
drop trigger if exists wash_records_tidy on public.wash_records;
create trigger wash_records_tidy before insert or update on public.wash_records
  for each row execute function public.tidy_wash_record();

-- ---------- totals: one row per day, and per washer per day ----------
create or replace view public.daily_totals with (security_invoker = true) as
  select wash_date, count(*)::int as cars, sum(amount)::numeric(12,2) as total
  from public.wash_records group by wash_date;
create or replace view public.washer_totals with (security_invoker = true) as
  select wash_date, min(washer_name) as washer_name, count(*)::int as cars, sum(amount)::numeric(12,2) as total
  from public.wash_records group by wash_date, lower(washer_name);

-- ---------- security ----------
alter table public.staff enable row level security;
alter table public.vehicle_types enable row level security;
alter table public.wash_records enable row level security;

revoke all on public.staff, public.vehicle_types, public.wash_records, public.daily_totals, public.washer_totals from anon, authenticated;
grant select, update on public.staff to authenticated;
grant select on public.vehicle_types to anon;
grant select, insert, update on public.vehicle_types to authenticated;
grant select, insert, update, delete on public.wash_records to authenticated;
grant select on public.daily_totals, public.washer_totals to authenticated;

drop policy if exists staff_read on public.staff;
create policy staff_read on public.staff for select to authenticated
  using (authentication_id = auth.uid() or public.staff_role() = 'admin');
drop policy if exists staff_admin_update on public.staff;
create policy staff_admin_update on public.staff for update to authenticated
  using (public.staff_role() = 'admin' and authentication_id <> auth.uid())
  with check (public.staff_role() = 'admin');

drop policy if exists prices_read on public.vehicle_types;
create policy prices_read on public.vehicle_types for select to authenticated using (public.staff_role() is not null);
drop policy if exists prices_public_read on public.vehicle_types;
create policy prices_public_read on public.vehicle_types for select to anon using (active);
drop policy if exists prices_insert on public.vehicle_types;
create policy prices_insert on public.vehicle_types for insert to authenticated
  with check (public.staff_role() = 'admin');
drop policy if exists prices_update on public.vehicle_types;
create policy prices_update on public.vehicle_types for update to authenticated
  using (public.staff_role() = 'admin') with check (public.staff_role() = 'admin');

drop policy if exists wash_read on public.wash_records;
create policy wash_read on public.wash_records for select to authenticated using (public.staff_role() is not null);
drop policy if exists wash_add on public.wash_records;
create policy wash_add on public.wash_records for insert to authenticated with check (public.staff_role() is not null);
drop policy if exists wash_edit on public.wash_records;
create policy wash_edit on public.wash_records for update to authenticated
  using (public.staff_role() is not null) with check (public.staff_role() is not null);
drop policy if exists wash_delete on public.wash_records;
create policy wash_delete on public.wash_records for delete to authenticated using (public.staff_role() = 'admin');
