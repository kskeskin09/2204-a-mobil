begin;

drop function public.submit_report(text, boolean);

create function public.submit_report(p_message text, p_hide_name boolean, p_report_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_id uuid := auth.uid();
  assigned_counselor_id uuid;
begin
  if sender_id is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;

  if p_hide_name is null or p_report_id is null then
    raise exception 'A hide-name choice and report ID are required' using errcode = '22023';
  end if;

  if p_message is null or pg_catalog.char_length(p_message) > 2000
    or p_message !~ '[^[:space:]]'
  then
    raise exception 'A message of 1 to 2000 characters is required' using errcode = '22023';
  end if;

  select assignments.counselor_id into assigned_counselor_id
  from private.counselor_assignments as assignments
  where assignments.student_id = sender_id;

  if not found then
    raise exception 'No counselor is assigned to this account' using errcode = 'P0002';
  end if;

  insert into public.reports (id, counselor_id, student_id, message)
  values (
    p_report_id, assigned_counselor_id,
    case when p_hide_name then null else sender_id end,
    p_message
  )
  on conflict (id) do nothing;

  return p_report_id;
end;
$$;

revoke all on function public.submit_report(text, boolean, uuid) from public, anon, authenticated;
grant execute on function public.submit_report(text, boolean, uuid) to authenticated;

commit;
