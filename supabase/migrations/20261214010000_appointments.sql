begin;

create table private.appointments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id),
  counselor_id uuid not null references auth.users(id),
  school_day date not null check (extract(isodow from school_day) between 1 and 5),
  lesson smallint not null check (lesson between 1 and 10),
  status text not null default 'pending' check (status in ('pending','approved','cancelled','declined')),
  created_at timestamptz not null default now(),
  unread boolean not null default false
);
alter table private.appointments enable row level security;
revoke all on private.appointments from public, anon, authenticated;
create unique index appointments_one_per_day on private.appointments(counselor_id, school_day)
  where status = 'approved';
create unique index appointments_one_request on private.appointments(student_id, school_day)
  where status in ('pending','approved');
create index appointments_student on private.appointments(student_id, school_day desc);
create index appointments_counselor on private.appointments(counselor_id, school_day desc);

create function public.appointment_overview(p_week integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  account_role text;
  advisor uuid;
  today date := (now() at time zone 'Europe/Istanbul')::date;
  monday date;
begin
  select role into account_role from public.account_profiles where user_id = actor;
  if account_role is null or account_role not in ('student','counselor') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_week is null or p_week < 0 or p_week > 400000 then
    raise exception 'Invalid week' using errcode = '22023';
  end if;
  monday := today - (extract(isodow from today)::int - 1) + 7 * p_week;
  if account_role = 'student' then
    select a.counselor_id into advisor from private.counselor_assignments a
      join public.account_profiles p on p.user_id = a.counselor_id and p.role = 'counselor'
      where a.student_id = actor;
  end if;
  return jsonb_build_object('today', today, 'assigned', advisor is not null,
    'days', (select jsonb_agg(jsonb_build_object('day', monday+i, 'full', exists (
      select 1 from private.appointments where counselor_id = advisor
        and school_day = monday+i and status = 'approved'
    )) order by i) from generate_series(0,4) i),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'day', school_day, 'lesson', lesson, 'status', status,
      'student', case when account_role = 'counselor' then coalesce((
        select u.email from auth.users u join private.counselor_assignments a on a.student_id = u.id
        where u.id = appointments.student_id and a.counselor_id = actor
      ),student_id::text) end,
      'unread', account_role = 'student' and unread
    ) order by school_day desc, created_at desc, id)
    from private.appointments where
      (account_role = 'student' and student_id = actor) or
      (account_role = 'counselor' and counselor_id = actor)), '[]'::jsonb)
  );
end;
$$;

create function public.request_appointment(p_day date, p_lesson integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  advisor uuid;
begin
  if p_day is null or p_day < (now() at time zone 'Europe/Istanbul')::date
    or not isfinite(p_day) or extract(isodow from p_day) > 5
    or p_lesson is null or p_lesson not between 1 and 10 then
    raise exception 'Invalid day or lesson' using errcode = '22023';
  end if;
  select a.counselor_id into advisor from private.counselor_assignments a
    join public.account_profiles p on p.user_id = a.counselor_id and p.role = 'counselor'
    join public.account_profiles s on s.user_id = a.student_id and s.role = 'student'
    where a.student_id = actor;
  if advisor is null then raise exception 'No assignment' using errcode = '42501'; end if;

  -- Serialize requests and decisions for the same counselor and school day.
  perform pg_advisory_xact_lock(hashtext(advisor::text), p_day - date '2000-01-01');
  if exists (select 1 from private.appointments where counselor_id = advisor
    and school_day = p_day and status = 'approved') then
    raise exception 'Full day' using errcode = 'P0001';
  end if;
  insert into private.appointments(student_id,counselor_id,school_day,lesson)
    values(actor,advisor,p_day,p_lesson);
end;
$$;

create function public.appointment_action(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_day date;
begin
  if p_action = 'read' then
    update private.appointments set unread = false
      where id = p_id and student_id = actor and status in ('cancelled','declined')
      and exists (select 1 from public.account_profiles where user_id = actor and role = 'student');
    return;
  end if;
  if p_action is null or p_action not in ('approve','decline','cancel')
    or not exists (select 1 from public.account_profiles where user_id = actor and role = 'counselor') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select school_day into target_day from private.appointments where id = p_id and counselor_id = actor;
  if target_day is null or target_day < (now() at time zone 'Europe/Istanbul')::date then
    raise exception 'Unavailable' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtext(actor::text), target_day - date '2000-01-01');
  update private.appointments set
    status = case p_action when 'approve' then 'approved' when 'cancel' then 'cancelled' else 'declined' end,
    unread = p_action <> 'approve'
    where id = p_id and counselor_id = actor
      and status = case when p_action = 'cancel' then 'approved' else 'pending' end
      and (p_action <> 'approve' or exists (
        select 1 from private.counselor_assignments a join public.account_profiles p
          on p.user_id = a.student_id and p.role = 'student'
        where a.student_id = appointments.student_id and a.counselor_id = actor
      ));
  if not found then raise exception 'State changed' using errcode = 'P0002'; end if;
  if p_action = 'approve' then
    update private.appointments set status = 'declined', unread = true
      where counselor_id = actor and school_day = target_day and status = 'pending';
  end if;
end;
$$;

revoke all on function public.appointment_overview(integer), public.request_appointment(date,integer),
  public.appointment_action(uuid,text) from public, anon, authenticated;
grant execute on function public.appointment_overview(integer), public.request_appointment(date,integer),
  public.appointment_action(uuid,text) to authenticated;
commit;
