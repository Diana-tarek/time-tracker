-- Time Tracker schema. Paste the whole file into Supabase > SQL Editor > Run.
create extension if not exists pgcrypto;

create type user_role as enum ('employee', 'manager', 'admin');
create type entry_status as enum ('pending', 'approved', 'corrected');
create type shift_status as enum ('planned', 'cancelled');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  role user_role not null default 'employee',
  weekly_target_hours numeric(4,1) not null default 40,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  planned_start timestamptz not null,
  planned_end timestamptz not null,
  location text not null,
  status shift_status not null default 'planned',
  check (planned_end > planned_start)
);
create index shifts_user_start on shifts(user_id, planned_start);

create table time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  shift_id uuid references shifts(id) on delete set null,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  status entry_status not null default 'pending',
  corrected_by uuid references profiles(id) on delete set null,
  correction_note text,
  check (clock_out is null or clock_out > clock_in)
);
create index time_entries_user_in on time_entries(user_id, clock_in desc);
-- the database itself guarantees only one open entry per employee (double taps, retries)
create unique index one_open_entry on time_entries(user_id) where clock_out is null;

create table breaks (
  id uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references time_entries(id) on delete cascade,
  start_at timestamptz not null default now(),
  end_at timestamptz,
  check (end_at is null or end_at >= start_at)
);
create index breaks_entry on breaks(time_entry_id);
create unique index one_open_break on breaks(time_entry_id) where end_at is null;

create table break_rules (
  id uuid primary key default gen_random_uuid(),
  min_work_minutes int not null check (min_work_minutes > 0),
  required_break_minutes int not null check (required_break_minutes > 0)
);
insert into break_rules (min_work_minutes, required_break_minutes) values (360, 30), (540, 45);

-- New auth user -> profile. Role is NEVER taken from user input.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Mirror profiles.role into the JWT "app_metadata.role" claim (users cannot edit app_metadata).
create function sync_role_claim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new.role)
   where id = new.id;
  return new;
end $$;
create trigger on_profile_role after insert or update of role on profiles
  for each row execute function sync_role_claim();

create function is_staff() returns boolean language sql stable as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('admin', 'manager')
$$;

-- Row Level Security: signed-in users may only READ (own rows, or everything for staff).
-- There are deliberately no insert/update/delete policies: all writes go through the API.
alter table profiles enable row level security;
alter table shifts enable row level security;
alter table time_entries enable row level security;
alter table breaks enable row level security;
alter table break_rules enable row level security;

create policy read_profiles on profiles for select to authenticated
  using (id = auth.uid() or is_staff());
create policy read_shifts on shifts for select to authenticated
  using (user_id = auth.uid() or is_staff());
create policy read_entries on time_entries for select to authenticated
  using (user_id = auth.uid() or is_staff());
create policy read_breaks on breaks for select to authenticated
  using (is_staff() or exists (
    select 1 from time_entries t where t.id = time_entry_id and t.user_id = auth.uid()));
create policy read_rules on break_rules for select to authenticated using (true);

revoke all on profiles, shifts, time_entries, breaks, break_rules from anon, authenticated;
grant select on profiles, shifts, time_entries, breaks, break_rules to authenticated;
grant all on profiles, shifts, time_entries, breaks, break_rules to service_role;

-- live dashboard
alter publication supabase_realtime add table time_entries, breaks;

-- storage: public avatars, private CSV exports (only the API writes to them)
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true), ('exports', 'exports', false)
on conflict (id) do nothing;
