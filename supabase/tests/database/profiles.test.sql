-- Run only against the disposable local Supabase stack: supabase test db.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'owner@example.invalid', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'other@example.invalid', 'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'empty@example.invalid', 'authenticated', 'authenticated');
insert into public.profiles (user_id, display_name) values
  ('22222222-2222-4222-8222-222222222222', 'Other');

select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'Profiles has RLS enabled');
select is((select count(*) from public.profiles), 1::bigint,
  'Creating auth users does not create profiles through a privileged trigger');

set local role anon;
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$ select * from public.profiles $$, '42501', null, 'Anonymous SELECT denied');
select throws_ok($$ insert into public.profiles (user_id, display_name)
  values ('33333333-3333-4333-8333-333333333333', 'Spoof') $$,
  '42501', null, 'Anonymous INSERT denied');
select throws_ok($$ update public.profiles set display_name = 'Spoof' $$,
  '42501', null, 'Anonymous UPDATE denied');
select throws_ok($$ delete from public.profiles $$, '42501', null, 'Anonymous DELETE denied');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok($$ insert into public.profiles (user_id, display_name, timezone, created_at, updated_at)
  values ('11111111-1111-4111-8111-111111111111', 'Owner', 'Asia/Seoul', '-infinity', 'infinity') $$,
  'Owner can INSERT with an IANA timezone; timestamps are database managed');
select is((select count(*) from public.profiles), 1::bigint, 'Owner SELECT sees only own profile');
select is((select display_name from public.profiles), 'Owner', 'Owner reads own profile');
select ok((select isfinite(created_at) and isfinite(updated_at) and created_at = updated_at
  from public.profiles), 'INSERT ignores caller-supplied timestamps');
select set_config('test.owner_created_at', (select created_at::text from public.profiles), true);

select throws_ok($$ insert into public.profiles (user_id, display_name)
  values ('33333333-3333-4333-8333-333333333333', 'Spoof') $$,
  '42501', null, 'Owner cannot INSERT a profile for another user');
select results_eq($$ update public.profiles set display_name = 'Stolen'
  where user_id = '22222222-2222-4222-8222-222222222222' returning user_id $$,
  $$ select null::uuid where false $$, 'Owner cannot UPDATE another profile');
select results_eq($$ delete from public.profiles
  where user_id = '22222222-2222-4222-8222-222222222222' returning user_id $$,
  $$ select null::uuid where false $$, 'Owner cannot DELETE another profile');
select throws_ok($$ update public.profiles
  set user_id = '33333333-3333-4333-8333-333333333333' $$,
  '42501', null, 'Owner cannot reassign ownership to an existing user without a profile');

select throws_ok($$ update public.profiles set display_name = '' $$,
  '23514', null, 'Empty display name rejected');
select throws_ok($$ update public.profiles set display_name = '   ' $$,
  '23514', null, 'Whitespace-only display name rejected');
select throws_ok($$ update public.profiles set display_name = ' Owner ' $$,
  '23514', null, 'Untrimmed display name rejected');
select throws_ok($$ update public.profiles set display_name = repeat('x', 81) $$,
  '23514', null, 'Display name longer than 80 characters rejected');
select throws_ok($$ update public.profiles set display_name = E'Owner\nName' $$,
  '23514', null, 'Display name with control characters rejected');
select throws_ok($$ update public.profiles set display_name = null $$,
  '23502', null, 'Null display name rejected');
select throws_ok($$ update public.profiles set timezone = 'Mars/Olympus' $$,
  '23514', null, 'Unknown timezone rejected');
select throws_ok($$ update public.profiles set timezone = '' $$,
  '23514', null, 'Empty timezone rejected');
select throws_ok($$ update public.profiles set timezone = ' Asia/Seoul ' $$,
  '23514', null, 'Timezone must match catalog exactly');
select throws_ok($$ update public.profiles set timezone = null $$,
  '23514', null, 'Null timezone rejected');
select lives_ok($$ update public.profiles set display_name = repeat('x', 80), timezone = 'UTC',
  created_at = '2000-01-01', updated_at = 'infinity' $$,
  'Owner can UPDATE valid boundary values');
select ok((select created_at = current_setting('test.owner_created_at')::timestamptz
  and isfinite(updated_at) and updated_at >= created_at from public.profiles),
  'UPDATE preserves creation time and ignores caller-supplied update time');
select lives_ok($$ insert into public.profiles (user_id, display_name, timezone)
  values ('11111111-1111-4111-8111-111111111111', 'Owner updated', 'Asia/Seoul')
  on conflict (user_id) do update
  set display_name = excluded.display_name, timezone = excluded.timezone $$,
  'Owner profile upsert follows RLS');
select is((select display_name from public.profiles), 'Owner updated', 'Upsert updates own profile');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is((select count(*) from public.profiles), 1::bigint, 'Other user SELECT sees one profile');
select is((select display_name from public.profiles), 'Other', 'Other user cannot read owner profile');
select results_eq($$ update public.profiles set display_name = 'Stolen'
  where user_id = '11111111-1111-4111-8111-111111111111' returning user_id $$,
  $$ select null::uuid where false $$, 'Other user cannot UPDATE owner profile');
select results_eq($$ delete from public.profiles
  where user_id = '11111111-1111-4111-8111-111111111111' returning user_id $$,
  $$ select null::uuid where false $$, 'Other user cannot DELETE owner profile');
select throws_ok($$ insert into public.profiles (user_id, display_name)
  values ('11111111-1111-4111-8111-111111111111', 'Stolen')
  on conflict (user_id) do update set display_name = excluded.display_name $$,
  '42501', null, 'Other user cannot upsert owner profile');

select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select is((select count(*) from public.profiles), 0::bigint, 'Authenticated role without a subject sees nothing');
select throws_ok($$ insert into public.profiles (user_id, display_name)
  values ('33333333-3333-4333-8333-333333333333', 'Spoof') $$,
  '42501', null, 'Authenticated role without a subject cannot INSERT');

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select results_eq($$ delete from public.profiles returning user_id $$,
  $$ values ('11111111-1111-4111-8111-111111111111'::uuid) $$, 'Owner can DELETE own profile');
select is((select count(*) from public.profiles), 0::bigint, 'Deleted profile is no longer visible');
select lives_ok($$ insert into public.profiles (user_id, display_name)
  values ('11111111-1111-4111-8111-111111111111', 'Owner restored') $$,
  'Owner can recreate profile after deletion');
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
select throws_ok($$ insert into public.profiles (user_id, display_name)
  values ('44444444-4444-4444-8444-444444444444', 'Missing auth user') $$,
  '23503', null, 'Profile requires a corresponding auth user');
reset role;

select is((select display_name from public.profiles where user_id = '22222222-2222-4222-8222-222222222222'),
  'Other', 'Forbidden writes preserved the other profile');
delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
select is((select count(*) from public.profiles where user_id = '11111111-1111-4111-8111-111111111111'),
  0::bigint, 'Deleting an auth user cascades to its profile');

select * from finish();
rollback;
