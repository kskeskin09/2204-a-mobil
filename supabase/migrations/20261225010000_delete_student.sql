-- This file can be run again safely.
begin;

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
revoke all on function public.student_summary(uuid), public.delete_student_records(uuid) from public, anon, authenticated;
grant execute on function public.student_summary(uuid), public.delete_student_records(uuid) to service_role;

commit;

-- Make the new functions visible right away.
notify pgrst, 'reload schema';
