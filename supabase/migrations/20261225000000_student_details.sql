begin;

create table private.student_details (
  student_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (full_name ~ '[^[:space:]]' and char_length(full_name) <= 100),
  -- Text, because a school can also have a preparatory class.
  class text not null check (class ~ '[^[:space:]]' and char_length(class) <= 10),
  section text not null check (section ~ '[^[:space:]]' and char_length(section) <= 10),
  school_number text not null unique check (school_number ~ '^[1-9][0-9]{0,9}$')
);
alter table private.student_details enable row level security;
revoke all on private.student_details from public, anon, authenticated;

-- Callers must check access first. Never call these for a report without a student_id.
create function private.student_name(p_student uuid)
returns text language sql stable set search_path = '' as $$
  select coalesce(
    (select full_name from private.student_details where student_id = p_student),
    (select email from auth.users where id = p_student),
    p_student::text);
$$;
create function private.student_info(p_student uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('class', class, 'section', section, 'number', school_number)
  from private.student_details where student_id = p_student;
$$;
revoke all on function private.student_name(uuid), private.student_info(uuid)
  from public, anon, authenticated;

create function public.my_details()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not exists (select 1 from public.account_profiles where user_id = actor and role = 'student') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  -- Null until the school has added the student's details.
  return (select jsonb_build_object('name', full_name) || private.student_info(actor)
    from private.student_details where student_id = actor);
end;
$$;
revoke all on function public.my_details() from public, anon, authenticated;
grant execute on function public.my_details() to authenticated;

-- The two functions below keep their previous fields, so older app versions show the name as well.
create or replace function public.assigned_videos()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.student_id,
    'label',case when a.counselor_id = auth.uid() then private.student_name(a.student_id) end,
    'info',case when a.counselor_id = auth.uid() then private.student_info(a.student_id) end,
    'videos',coalesce((select jsonb_agg(v.video_id) from private.video_assignments v
      where v.student_id = a.student_id and v.counselor_id = a.counselor_id),'[]'::jsonb)
  ) order by private.student_name(a.student_id), a.student_id),'[]'::jsonb)
  from private.counselor_assignments a
    join public.account_profiles s on s.user_id = a.student_id and s.role = 'student'
    join public.account_profiles c on c.user_id = a.counselor_id and c.role = 'counselor'
  where auth.uid() in (a.student_id,a.counselor_id);
$$;

create or replace function public.meeting_overview()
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
      'student', case when account_role = 'counselor' then
        case when private.is_counselor_of(actor, m.student_id)
          then private.student_name(m.student_id) else m.student_id::text end end,
      'info', case when account_role = 'counselor' and private.is_counselor_of(actor, m.student_id)
        then private.student_info(m.student_id) end
    ) order by coalesce(m.met_at, m.created_at) desc, m.id)
    from private.meeting_requests m
    where (case account_role when 'student' then m.student_id else m.counselor_id end) = actor
      and (m.met_at is not null or private.is_counselor_of(m.counselor_id, m.student_id))), '[]'::jsonb)
  );
end;
$$;

-- The two functions below are for scripts/ogrenciler.mjs, which runs with the secret key on a trusted computer.
create function public.account_by_email(p_email text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', u.id, 'role', p.role,
    'ready', exists (select 1 from private.student_details d where d.student_id = u.id))
  from auth.users u left join public.account_profiles p on p.user_id = u.id
  where lower(u.email) = lower(p_email);
$$;

create function public.save_student(p_id uuid, p_counselor uuid, p_name text, p_class text,
  p_section text, p_number text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.account_profiles(user_id, role) values (p_id, 'student') on conflict (user_id) do nothing;
  if not exists (select 1 from public.account_profiles where user_id = p_id and role = 'student') then
    raise exception 'Not a student account' using errcode = '42501';
  end if;
  if not exists (select 1 from public.account_profiles where user_id = p_counselor and role = 'counselor') then
    raise exception 'Not a counselor account' using errcode = 'P0002';
  end if;
  insert into private.counselor_assignments(student_id, counselor_id) values (p_id, p_counselor)
    on conflict (student_id) do update set counselor_id = excluded.counselor_id;
  insert into private.student_details(student_id, full_name, class, section, school_number)
    values (p_id, p_name, p_class, p_section, p_number)
    on conflict (student_id) do update set full_name = excluded.full_name, class = excluded.class,
      section = excluded.section, school_number = excluded.school_number;
end;
$$;
revoke all on function public.account_by_email(text), public.save_student(uuid,uuid,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.account_by_email(text), public.save_student(uuid,uuid,text,text,text,text)
  to service_role;

commit;

-- Make the new functions visible to the app right away.
notify pgrst, 'reload schema';
