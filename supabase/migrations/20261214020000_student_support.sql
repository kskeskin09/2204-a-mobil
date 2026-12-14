begin;
create table private.weekly_journal (
  student_id uuid references auth.users(id) on delete cascade,
  monday date not null,
  mood smallint not null check (mood between 1 and 5),
  note text not null check (char_length(note) <= 500),
  primary key(student_id,monday)
);
create table private.video_assignments (
  counselor_id uuid references auth.users(id) on delete cascade,
  student_id uuid references auth.users(id) on delete cascade,
  video_id text check (video_id in ('stress','introverts','speaking','procrastination','grit')),
  primary key(counselor_id,student_id,video_id)
);
alter table private.weekly_journal enable row level security;
alter table private.video_assignments enable row level security;
revoke all on private.weekly_journal, private.video_assignments from public, anon, authenticated;

create function public.weekly_diary(p_action text default 'list', p_mood integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  week_start date := date_trunc('week',now() at time zone 'Europe/Istanbul')::date;
begin
  if not exists (select 1 from public.account_profiles where user_id = actor and role = 'student') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_action = 'save' then
    insert into private.weekly_journal(student_id,monday,mood,note) values(actor,week_start,p_mood,p_note)
      on conflict(student_id,monday) do update set mood = excluded.mood, note = excluded.note;
  elsif p_action = 'delete' then
    delete from private.weekly_journal where student_id = actor and monday = week_start;
  end if;
  return jsonb_build_object('week',week_start,'entries',coalesce((
    select jsonb_agg(jsonb_build_object('week',monday,'mood',mood,'note',note) order by monday desc)
    from private.weekly_journal where student_id = actor),'[]'::jsonb));
end;
$$;

create function public.assigned_videos()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',a.student_id,
    'label',case when a.counselor_id = auth.uid() then coalesce(u.email,a.student_id::text) end,
    'videos',coalesce((select jsonb_agg(v.video_id) from private.video_assignments v
      where v.student_id = a.student_id and v.counselor_id = a.counselor_id),'[]'::jsonb)
  ) order by u.email),'[]'::jsonb)
  from private.counselor_assignments a
    join public.account_profiles s on s.user_id = a.student_id and s.role = 'student'
    join public.account_profiles c on c.user_id = a.counselor_id and c.role = 'counselor'
    join auth.users u on u.id = a.student_id
  where auth.uid() in (a.student_id,a.counselor_id);
$$;

create function public.set_video_assignment(p_student uuid,p_video text,p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if p_enabled is null or not exists (
    select 1 from private.counselor_assignments a
      join public.account_profiles c on c.user_id = a.counselor_id and c.role = 'counselor'
      join public.account_profiles s on s.user_id = a.student_id and s.role = 'student'
    where a.counselor_id = actor and a.student_id = p_student
  ) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_enabled then
    insert into private.video_assignments values(actor,p_student,p_video) on conflict do nothing;
  else
    delete from private.video_assignments where counselor_id = actor and student_id = p_student and video_id = p_video;
  end if;
end;
$$;
revoke all on function public.weekly_diary(text,integer,text), public.assigned_videos(),
  public.set_video_assignment(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.weekly_diary(text,integer,text), public.assigned_videos(),
  public.set_video_assignment(uuid,text,boolean) to authenticated;
commit;
