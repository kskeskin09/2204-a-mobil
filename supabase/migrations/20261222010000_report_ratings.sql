begin;

-- The type and urgency were always empty until now, so the first draft of the type list can be replaced.
alter table public.reports drop constraint reports_category_check;
alter table public.reports add constraint reports_category_check check (category in (
  'self_harm','abuse','threat',
  'physical_bullying','psychological_bullying','cyberbullying','sexual_harassment','fight','exclusion',
  'family','grief','substance','eating_body','other',
  'academic_anxiety','low_confidence','friendship','loneliness','motivation','anger','sleep_screen',
  'future','regret','fear'));

alter table public.reports
  -- True while the rating is only the AI's suggestion. False once the counselor has set it.
  add column ai_rated boolean not null default false,
  add column handled_at timestamptz;

-- Open reports come first. An unrated one sits right below the most urgent, so a failed rating never hides it.
alter table public.reports add column priority smallint not null generated always as (
  case when handled_at is not null then 0 when risk_level is null then 45 else risk_level * 10 end
) stored;

drop index public.reports_counselor_inbox_idx;
create index reports_counselor_priority on public.reports(counselor_id, priority desc, created_at desc, id desc);
create index reports_counselor_recent on public.reports(counselor_id, created_at desc, id desc);

-- Called by the rate-report Edge Function only. Never overwrites an existing rating.
create function public.save_ai_rating(p_id uuid, p_category text, p_risk integer)
returns void language sql security definer set search_path = '' as $$
  update public.reports set
    category = p_category,
    risk_level = case when p_category in ('self_harm','abuse','threat') then 5 else p_risk end,
    ai_rated = true
  where id = p_id and risk_level is null and category is null;
$$;

create function public.rate_report(p_id uuid, p_category text, p_risk integer)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if p_category is null or p_risk is null then
    raise exception 'A type and urgency are required' using errcode = '22023';
  end if;
  update public.reports set category = p_category, risk_level = p_risk, ai_rated = false
  where id = p_id and counselor_id = actor
    and exists (select 1 from public.account_profiles where user_id = actor and role = 'counselor');
  if not found then raise exception 'Forbidden' using errcode = '42501'; end if;
end;
$$;

create function public.set_report_handled(p_id uuid, p_handled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  update public.reports set handled_at = case when p_handled then coalesce(handled_at, now()) end
  where id = p_id and counselor_id = actor
    and exists (select 1 from public.account_profiles where user_id = actor and role = 'counselor');
  if not found then raise exception 'Forbidden' using errcode = '42501'; end if;
end;
$$;

revoke all on function public.save_ai_rating(uuid,text,integer), public.rate_report(uuid,text,integer),
  public.set_report_handled(uuid,boolean) from public, anon, authenticated;
grant execute on function public.rate_report(uuid,text,integer), public.set_report_handled(uuid,boolean)
  to authenticated;
grant execute on function public.save_ai_rating(uuid,text,integer) to service_role;
grant select on public.reports to service_role;

commit;

notify pgrst, 'reload schema';
