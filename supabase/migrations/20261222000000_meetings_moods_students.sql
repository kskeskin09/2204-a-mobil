begin;

-- Meetings no longer have a day or lesson. The old appointments table is kept as a record.
create table private.meeting_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id),
  counselor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  met_at timestamptz
);
alter table private.meeting_requests enable row level security;
revoke all on private.meeting_requests from public, anon, authenticated;
create unique index meeting_requests_one_open on private.meeting_requests(student_id) where met_at is null;
create index meeting_requests_counselor on private.meeting_requests(counselor_id, created_at desc);
create index meeting_requests_student on private.meeting_requests(student_id, created_at desc);

-- Carry over requests that were still waiting for a conversation.
insert into private.meeting_requests(student_id, counselor_id, created_at)
select old.student_id, a.counselor_id, min(old.created_at)
from private.appointments old
  join private.counselor_assignments a
    on a.student_id = old.student_id and a.counselor_id = old.counselor_id
where old.status in ('pending','approved')
  and old.school_day >= (now() at time zone 'Europe/Istanbul')::date
group by old.student_id, a.counselor_id;

drop function public.appointment_overview(integer);
drop function public.request_appointment(date, integer);
drop function public.appointment_action(uuid, text);

create function private.is_counselor_of(p_counselor uuid, p_student uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.counselor_assignments a
      join public.account_profiles c on c.user_id = a.counselor_id and c.role = 'counselor'
      join public.account_profiles s on s.user_id = a.student_id and s.role = 'student'
    where a.counselor_id = p_counselor and a.student_id = p_student
  );
$$;
revoke all on function private.is_counselor_of(uuid,uuid) from public, anon, authenticated;

create function public.meeting_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  account_role text;
begin
  select role into account_role from public.account_profiles where user_id = actor;
  if account_role is null or account_role not in ('student','counselor') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'assigned', account_role = 'student' and exists (
      select 1 from private.counselor_assignments a
      where a.student_id = actor and private.is_counselor_of(a.counselor_id, actor)),
    -- An open request counts only while the student is still assigned to that counselor.
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', m.id, 'created_at', m.created_at, 'met_at', m.met_at,
      'student', case when account_role = 'counselor' then coalesce((
        select u.email from auth.users u
        where u.id = m.student_id and private.is_counselor_of(actor, m.student_id)
      ), m.student_id::text) end
    ) order by coalesce(m.met_at, m.created_at) desc, m.id)
    from private.meeting_requests m
    where (case account_role when 'student' then m.student_id else m.counselor_id end) = actor
      and (m.met_at is not null or private.is_counselor_of(m.counselor_id, m.student_id))), '[]'::jsonb)
  );
end;
$$;

create function public.request_meeting()
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  advisor uuid;
begin
  select a.counselor_id into advisor from private.counselor_assignments a
    where a.student_id = actor and private.is_counselor_of(a.counselor_id, actor);
  if advisor is null then raise exception 'No assignment' using errcode = '42501'; end if;
  -- Repeating a request is harmless. After a counselor change it moves to the new counselor.
  insert into private.meeting_requests(student_id, counselor_id) values (actor, advisor)
    on conflict (student_id) where met_at is null
    do update set counselor_id = excluded.counselor_id, created_at = excluded.created_at
    where meeting_requests.counselor_id <> excluded.counselor_id;
end;
$$;

create function public.complete_meeting(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from public.account_profiles where user_id = actor and role = 'counselor') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- Keep the first completion time when the same confirmation is retried.
  update private.meeting_requests set met_at = coalesce(met_at, now())
    where id = p_id and counselor_id = actor
      and (met_at is not null or private.is_counselor_of(actor, student_id));
  if not found then raise exception 'Unavailable' using errcode = 'P0002'; end if;
end;
$$;

-- Existing entries were saved under a promise that only the student sees them, so they stay unshared.
alter table private.weekly_journal add column mood_shared boolean not null default false;

-- Older app versions still show that promise. Dropping their function stops them from saving.
drop function public.weekly_diary(text, integer, text);

create function public.mood_diary(p_action text default 'list', p_mood integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  week_start date := date_trunc('week',now() at time zone 'Europe/Istanbul')::date;
begin
  if not exists (select 1 from public.account_profiles where user_id = actor and role = 'student') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_action = 'save' then
    insert into private.weekly_journal(student_id,monday,mood,note,mood_shared)
      values(actor,week_start,p_mood,p_note,true)
      on conflict(student_id,monday) do update
      set mood = excluded.mood, note = excluded.note, mood_shared = true;
  elsif p_action = 'delete' then
    delete from private.weekly_journal where student_id = actor and monday = week_start;
  end if;
  return jsonb_build_object('week',week_start,'entries',coalesce((
    select jsonb_agg(jsonb_build_object('week',monday,'mood',mood,'note',note,'shared',mood_shared)
      order by monday desc)
    from private.weekly_journal where student_id = actor),'[]'::jsonb));
end;
$$;

-- Never add counts or dates of anonymous reports here: they could point to the sender.
create function public.student_detail(p_student uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or p_student is null or not private.is_counselor_of(actor, p_student) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'moods', coalesce((select jsonb_agg(jsonb_build_object('week',monday,'mood',mood) order by monday desc)
      from private.weekly_journal where student_id = p_student and mood_shared), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id',id,'created_at',created_at,'message',message) order by created_at desc, id)
      from public.reports where student_id = p_student and counselor_id = actor), '[]'::jsonb),
    'meetings', coalesce((select jsonb_agg(jsonb_build_object(
        'id',id,'created_at',created_at,'met_at',met_at) order by created_at desc, id)
      from private.meeting_requests where student_id = p_student and counselor_id = actor), '[]'::jsonb),
    'videos', coalesce((select jsonb_agg(video_id order by video_id)
      from private.video_assignments where student_id = p_student and counselor_id = actor), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.meeting_overview(), public.request_meeting(), public.complete_meeting(uuid),
  public.mood_diary(text,integer,text), public.student_detail(uuid) from public, anon, authenticated;
grant execute on function public.meeting_overview(), public.request_meeting(), public.complete_meeting(uuid),
  public.mood_diary(text,integer,text), public.student_detail(uuid) to authenticated;

commit;
