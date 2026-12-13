begin;

create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create table private.counselor_assignments (
  student_id uuid primary key references auth.users (id),
  counselor_id uuid not null references auth.users (id),
  constraint different_student_and_counselor check (student_id <> counselor_id)
);

alter table private.counselor_assignments enable row level security;
revoke all on table private.counselor_assignments from public, anon, authenticated;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  counselor_id uuid not null references auth.users (id),
  student_id uuid references auth.users (id),
  message text not null check (
    char_length(message) <= 2000 and message ~ '[^[:space:]]'
  ),
  category text check (
    category in ('physical_bullying', 'verbal_or_psychological_bullying', 'personal_issue')
  ),
  risk_level smallint check (risk_level between 1 and 5),
  created_at timestamptz not null default now()
);

create index reports_counselor_inbox_idx
  on public.reports (counselor_id, category, risk_level desc nulls last, created_at desc);

alter table public.reports enable row level security;
revoke all on table public.reports from public, anon, authenticated;
grant select on table public.reports to authenticated;

create policy counselors_read_their_reports
  on public.reports
  for select
  to authenticated
  using (counselor_id = (select auth.uid()));

create function public.submit_report(p_message text, p_hide_name boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_id uuid := auth.uid();
  assigned_counselor_id uuid;
  report_id uuid;
begin
  if sender_id is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;

  if p_hide_name is null then
    raise exception 'A hide-name choice is required' using errcode = '22023';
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
    raise exception 'No counselor is assigned to this account' using errcode = '42501';
  end if;

  insert into public.reports (counselor_id, student_id, message)
  values (
    assigned_counselor_id,
    case when p_hide_name then null else sender_id end,
    p_message
  )
  returning id into report_id;

  return report_id;
end;
$$;

revoke all on function public.submit_report(text, boolean) from public, anon, authenticated;
grant execute on function public.submit_report(text, boolean) to authenticated;

commit;
