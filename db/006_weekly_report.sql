-- Weekly report settings and send log.
-- Applied after the approved profile exists.
-- RLS stays on. anon and authenticated receive no grants.
-- The original CV and the profile body are not copied here.

create table public.report_settings (
  id smallint primary key default 1 check (id = 1),
  destination_email text,
  updated_at timestamptz not null default now(),
  constraint report_email_shape check (
    destination_email is null
    or (
      char_length(destination_email) <= 254
      and destination_email ~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
    )
  )
);

insert into public.report_settings (id) values (1);

create table public.weekly_report_sends (
  week_key text primary key,
  plan_sha256 text,
  status text not null,
  error_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint weekly_report_status check (
    status in ('prepared', 'sent', 'failed', 'skipped_no_recipient', 'skipped_duplicate')
  )
);

alter table public.report_settings enable row level security;
alter table public.weekly_report_sends enable row level security;

create or replace function public.set_report_email(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_email text;
begin
  if p_email is null or btrim(p_email) = '' or lower(btrim(p_email)) = 'null' then
    v_email := null;
  else
    v_email := btrim(p_email);
    if char_length(v_email) > 254
       or v_email !~* '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
      raise exception 'report email is not valid';
    end if;
  end if;

  insert into public.report_settings (id, destination_email, updated_at)
  values (1, v_email, now())
  on conflict (id) do update
    set destination_email = excluded.destination_email,
        updated_at = now();

  return jsonb_build_object(
    'saved', true,
    'destination_set', v_email is not null
  );
end;
$$;

create or replace function public.weekly_report_facts(p_at timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  v_at timestamptz := coalesce(p_at, now());
  v_start timestamptz := v_at - interval '7 days';
  v_local date := (v_at at time zone 'Asia/Jerusalem')::date;
  v_week_key text := to_char(v_local - extract(dow from v_local)::integer, 'YYYY-MM-DD');
  v_plan public.learning_plans%rowtype;
  v_email text;
  v_sent boolean;
  v_report jsonb;
begin
  select destination_email into v_email
  from public.report_settings
  where id = 1;

  select exists (
    select 1 from public.weekly_report_sends
    where week_key = v_week_key and status = 'sent'
  ) into v_sent;

  select lp.* into v_plan
  from public.learning_plans lp
  where lp.plan_sha256 not like '61c920c9%'
    and coalesce(jsonb_array_length(lp.plan -> 'missions'), 0)
      + coalesce(jsonb_array_length(lp.plan -> 'relevant_jobs'), 0)
      + coalesce(jsonb_array_length(lp.plan -> 'excluded_jobs'), 0) > 0
  order by coalesce(
    case
      when (select weekly_hours from public.learning_preferences where id = 1) is null
        then (lp.plan #>> '{learning_time_budget,hours}') is null
      else (lp.plan #>> '{learning_time_budget,hours}')
        = (select weekly_hours::text from public.learning_preferences where id = 1)
    end,
    false
  ) desc, lp.created_at desc
  limit 1;

  with relevant as (
    select distinct job->>'source' as source, job->>'external_id' as external_id
    from jsonb_array_elements(coalesce(v_plan.plan -> 'relevant_jobs', '[]'::jsonb)) as job
    where coalesce(job->>'source', '') <> ''
      and coalesce(job->>'external_id', '') <> ''
  ),
  scored_job as (
    select distinct on (j.id)
      j.company,
      j.title,
      j.apply_url,
      (s.personal_match->>'score')::integer as score
    from relevant r
    join public.jobs j
      on j.source = r.source and j.external_id = r.external_id
    join public.job_descriptions d on d.job_id = j.id
    join public.job_analyses a
      on a.job_id = j.id
     and a.description_id = d.id
     and a.link_status = 'matched'
     and jsonb_typeof(a.analysis) = 'object'
    join public.match_scores s on s.analysis_id = a.id
    join public.professional_profiles p
      on p.id = s.profile_version_id and p.status = 'approved'
    where s.general_fit_quote_verified is true
      and jsonb_typeof(s.personal_match) = 'object'
      and coalesce(s.personal_match->>'score', '') ~ '^[0-9]+$'
    order by j.id, d.first_seen_at desc, s.created_at desc
  ),
  skill_rows as (
    select skill->>'name' as name, count(distinct j.id)::integer as job_count
    from relevant r
    join public.jobs j on j.source = r.source and j.external_id = r.external_id
    join lateral (
      select a.analysis
      from public.job_descriptions d
      join public.job_analyses a
        on a.description_id = d.id
       and a.link_status = 'matched'
       and jsonb_typeof(a.analysis) = 'object'
      where d.job_id = j.id
      order by d.first_seen_at desc, a.created_at desc
      limit 1
    ) latest on true
    cross join lateral jsonb_array_elements(coalesce(latest.analysis -> 'skills', '[]'::jsonb)) as skill
    where coalesce(skill->>'name', '') <> ''
    group by skill->>'name'
    order by count(distinct j.id) desc, skill->>'name'
    limit 8
  )
  select jsonb_build_object(
    'period', jsonb_build_object(
      'start', v_start,
      'end', v_at,
      'start_label', to_char(v_start at time zone 'Asia/Jerusalem', 'DD.MM.YYYY'),
      'end_label', to_char(v_at at time zone 'Asia/Jerusalem', 'DD.MM.YYYY'),
      'timezone', 'Asia/Jerusalem'
    ),
    'counts', jsonb_build_object(
      'collected', (
        select count(*)::integer from public.jobs j
        where j.created_at >= v_start and j.created_at < v_at
      ),
      'relevant', coalesce(v_plan.relevant_job_count, 0),
      'scored', (
        select count(distinct j.id)::integer
        from public.jobs j
        join public.job_analyses a on a.job_id = j.id and a.link_status = 'matched'
        join public.match_scores s on s.analysis_id = a.id
        join public.professional_profiles p
          on p.id = s.profile_version_id and p.status = 'approved'
        where j.created_at >= v_start and j.created_at < v_at
          and s.general_fit_quote_verified is true
          and jsonb_typeof(s.personal_match) = 'object'
      )
    ),
    'top_jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'company', company,
        'title', title,
        'score', score,
        'apply_url', apply_url
      ) order by score desc, company, title)
      from (
        select company, title, score, apply_url
        from scored_job
        order by score desc, company, title
        limit 3
      ) top_rows
    ), '[]'::jsonb),
    'demanded_skills', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'job_count', job_count) order by job_count desc, name)
      from skill_rows
    ), '[]'::jsonb),
    'missions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skill', mission->>'skill',
        'hours', mission #>> '{effort,hours}',
        'resources', coalesce(mission->'resources', '[]'::jsonb)
      ) order by ordinality)
      from jsonb_array_elements(coalesce(v_plan.plan -> 'missions', '[]'::jsonb)) with ordinality as item(mission, ordinality)
    ), '[]'::jsonb),
    'budget', coalesce(v_plan.plan -> 'learning_time_budget', '{}'::jsonb),
    'practice', v_plan.plan -> 'practice_task',
    'progress', jsonb_build_object(
      'current_completed', exists (
        select 1 from public.learning_progress pr
        where pr.plan_id = v_plan.id and pr.completed_at is not null
      ),
      'current_skill', v_plan.plan #>> '{practice_task,skills,0}',
      'earlier', coalesce((
        select jsonb_agg(jsonb_build_object(
          'skill', lp.plan #>> '{practice_task,skills,0}',
          'completed', true
        ) order by pr.completed_at)
        from public.learning_progress pr
        join public.learning_plans lp on lp.id = pr.plan_id
        where pr.completed_at is not null
          and pr.plan_id is distinct from v_plan.id
          and coalesce(lp.plan #>> '{practice_task,skills,0}', '') <> ''
      ), '[]'::jsonb)
    )
  ) into v_report;

  return jsonb_build_object(
    'week_key', v_week_key,
    'plan_sha256', v_plan.plan_sha256,
    'already_sent', v_sent,
    'destination_email', v_email,
    'report', v_report
  );
end;
$$;

create or replace function public.record_weekly_report(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_key text;
  v_status text;
  v_existing text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;
  v_key := payload->>'week_key';
  v_status := payload->>'status';
  if v_key is null or v_key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'week key is not valid';
  end if;
  if v_status not in ('prepared', 'sent', 'failed', 'skipped_no_recipient', 'skipped_duplicate') then
    raise exception 'report status is not valid';
  end if;

  select status into v_existing
  from public.weekly_report_sends
  where week_key = v_key;

  if v_existing = 'sent' then
    return jsonb_build_object('recorded', false, 'status', 'skipped_duplicate', 'week_key', v_key);
  end if;

  insert into public.weekly_report_sends (week_key, plan_sha256, status, error_note, sent_at, updated_at)
  values (
    v_key,
    nullif(payload->>'plan_sha256', ''),
    v_status,
    left(nullif(payload->>'error_note', ''), 240),
    case when v_status = 'sent' then now() else null end,
    now()
  )
  on conflict (week_key) do update
    set plan_sha256 = excluded.plan_sha256,
        status = excluded.status,
        error_note = excluded.error_note,
        sent_at = case when excluded.status = 'sent' then now() else public.weekly_report_sends.sent_at end,
        updated_at = now()
  where public.weekly_report_sends.status is distinct from 'sent';

  return jsonb_build_object('recorded', true, 'status', v_status, 'week_key', v_key);
end;
$$;

revoke all on table public.report_settings from public, anon, authenticated;
revoke all on table public.weekly_report_sends from public, anon, authenticated;
revoke all on function public.set_report_email(text) from public, anon, authenticated;
revoke all on function public.weekly_report_facts(timestamptz) from public, anon, authenticated;
revoke all on function public.record_weekly_report(jsonb) from public, anon, authenticated;
grant execute on function public.set_report_email(text) to postgres, service_role;
grant execute on function public.weekly_report_facts(timestamptz) to postgres, service_role;
grant execute on function public.record_weekly_report(jsonb) to postgres, service_role;
