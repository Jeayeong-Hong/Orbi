begin;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_valid check (
    char_length(display_name) between 1 and 80
    and display_name = btrim(display_name)
    and display_name !~ '[[:cntrl:]]'
  ),
  constraint profiles_timestamps_valid check (
    isfinite(created_at) and isfinite(updated_at) and updated_at >= created_at
  )
);

-- Invoker rights only: no auth.users trigger or privileged profile creation.
-- The empty search path and qualified catalog access prevent object shadowing.
create function public.prepare_profile_write()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1 from pg_catalog.pg_timezone_names
    where name = new.timezone
      and name <> 'localtime'
      and name not like 'posix/%'
      and name not like 'right/%'
  ) then
    raise exception using
      errcode = '23514',
      message = 'Invalid profile timezone',
      constraint = 'profiles_timezone_valid';
  end if;

  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.clock_timestamp();
    new.updated_at := new.created_at;
  else
    new.created_at := old.created_at;
    new.updated_at := greatest(old.updated_at, pg_catalog.clock_timestamp());
  end if;
  return new;
end;
$$;

revoke all on function public.prepare_profile_write() from public, anon, authenticated;

create trigger profiles_prepare_write
before insert or update on public.profiles
for each row execute function public.prepare_profile_write();

alter table public.profiles enable row level security;

-- Remove inherited Supabase defaults before granting only the required operations.
revoke all on table public.profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.profiles to authenticated;

create policy profiles_select_own on public.profiles
for select to authenticated
using ((select auth.uid()) = user_id);

create policy profiles_insert_own on public.profiles
for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy profiles_update_own on public.profiles
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy profiles_delete_own on public.profiles
for delete to authenticated
using ((select auth.uid()) = user_id);

comment on table public.profiles is
  'Owner-managed profile. Application uses verified identity and normal RLS-bound upsert.';
comment on column public.profiles.timezone is
  'Exact timezone catalog name (IANA zones/aliases, including UTC); checked on every write.';
comment on column public.profiles.created_at is 'Database managed and preserved on update.';
comment on column public.profiles.updated_at is 'Database managed on every write.';

commit;
