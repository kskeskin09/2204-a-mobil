begin;

-- For scripts/ogrenciler.mjs. Removes the records that would block deleting the Auth user, which the script does
-- next. Moods, notes, videos, details and the role go together with that user.
-- Reports sent without a name have no student_id, so nobody can tell that they belong to this student.
create function public.delete_student_records(p_id uuid)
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
revoke all on function public.delete_student_records(uuid) from public, anon, authenticated;
grant execute on function public.delete_student_records(uuid) to service_role;

commit;

-- Make the new function visible right away.
notify pgrst, 'reload schema';
