-- This file can be run again safely.
begin;

-- A student asks for deletion in the app. The account stays usable, and the request can be withdrawn until
-- scripts/ogrenciler.mjs deletes the account.
create table if not exists private.deletion_requests (
  student_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table private.deletion_requests enable row level security;
revoke all on private.deletion_requests from public, anon, authenticated;

-- Without a value it only tells whether a request is open.
create or replace function public.deletion_request(p_wanted boolean default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from public.account_profiles where user_id = actor and role = 'student') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_wanted then
    insert into private.deletion_requests(student_id) values (actor) on conflict do nothing;
  elsif not p_wanted then
    delete from private.deletion_requests where student_id = actor;
  end if;
  return exists (select 1 from private.deletion_requests where student_id = actor);
end;
$$;
revoke all on function public.deletion_request(boolean) from public, anon, authenticated;
grant execute on function public.deletion_request(boolean) to authenticated;

create or replace function public.open_deletion_requests()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', private.student_name(r.student_id),
    'info', private.student_info(r.student_id), 'at', r.requested_at) order by r.requested_at), '[]'::jsonb)
  from private.deletion_requests r;
$$;

-- Shown by scripts/ogrenciler.mjs before it asks whether to delete the account.
create or replace function public.student_summary(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', private.student_name(p_id), 'info', private.student_info(p_id),
    'reports', (select count(*) from public.reports where student_id = p_id),
    'moods', (select count(*) from private.mood_entries where student_id = p_id),
    'meetings', (select count(*) from private.meeting_requests where student_id = p_id));
$$;

-- For scripts/ogrenciler.mjs. Removes the records that would block deleting the Auth user, which the script does
-- next. Moods, notes, videos, details and the role go together with that user.
-- Reports sent without a name have no student_id, so nobody can tell that they belong to this student.
create or replace function public.delete_student_records(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.account_profiles where user_id = p_id and role = 'student') then
    raise exception 'Not a student account' using errcode = '42501';
  end if;
  delete from public.reports where student_id = p_id;
  delete from private.meeting_requests where student_id = p_id;
  delete from private.appointments where student_id = p_id;
  delete from private.counselor_assignments where student_id = p_id;
end;
$$;
revoke all on function public.open_deletion_requests(), public.student_summary(uuid), public.delete_student_records(uuid) from public, anon, authenticated;
grant execute on function public.open_deletion_requests(), public.student_summary(uuid), public.delete_student_records(uuid) to service_role;

commit;

-- Make the new functions visible right away.
notify pgrst, 'reload schema';
