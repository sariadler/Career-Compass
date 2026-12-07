-- Read-only dashboard query. It does not create, change, or delete rows.
-- One job is one row. The analysis and score are the latest verified pair
-- on the latest description. Older analysis versions stay in the tables
-- and are not counted again. The empty setup plan is not selected.

with latest_description as (
  select distinct on (d.job_id)
    d.job_id,
    d.id as description_id
  from public.job_descriptions as d
  order by d.job_id, d.first_seen_at desc, d.id desc
),
latest_analysis as (
  select distinct on (a.job_id)
    a.job_id,
    a.id as analysis_id,
    a.description_id,
    a.analysis
  from public.job_analyses as a
  join latest_description as ld
    on ld.job_id = a.job_id
   and ld.description_id = a.description_id
  where a.link_status = 'matched'
    and a.analysis is not null
    and jsonb_typeof(a.analysis) = 'object'
  order by a.job_id, a.created_at desc, a.id desc
),
latest_score as (
  select distinct on (s.analysis_id)
    s.id as score_id,
    s.analysis_id,
    s.personal_match,
    s.general_early_career_fit,
    s.requirements_not_extracted,
    s.created_at
  from public.match_scores as s
  join latest_analysis as la on la.analysis_id = s.analysis_id
  where s.general_fit_quote_verified is true
    and s.personal_match is not null
    and jsonb_typeof(s.personal_match) = 'object'
    and (
      s.profile_version_id = (
        select id from public.professional_profiles where status = 'approved' limit 1
      )
      or (
        s.profile_version_id is null
        and not exists (
          select 1 from public.professional_profiles where status = 'approved'
        )
      )
    )
  order by s.analysis_id, s.created_at desc, s.id desc
),
job_rows as (
  select jsonb_build_object(
    'source', j.source,
    'external_id', j.external_id,
    'title', j.title,
    'company', j.company,
    'location', j.location,
    'apply_url', j.apply_url,
    'is_remote', j.is_remote,
    'posted_at', j.posted_at,
    'last_seen_at', j.last_seen_at,
    'link_status', case
      when ld.description_id is null then 'description_missing'
      when la.analysis_id is null then 'latest_description_without_analysis'
      when ls.score_id is null then 'latest_description_without_score'
      else 'matched'
    end,
    'fit', case when ls.score_id is null then null else ls.general_early_career_fit end,
    'personal_match', case when ls.score_id is null then null else ls.personal_match end,
    'requirements_not_extracted', case
      when ls.score_id is null then '[]'::jsonb
      else coalesce(ls.requirements_not_extracted, '[]'::jsonb)
    end,
    'skills', case
      when ls.score_id is null then '[]'::jsonb
      else coalesce(la.analysis -> 'skills', '[]'::jsonb)
    end,
    'seniority', case when ls.score_id is null then null else la.analysis -> 'seniority' end,
    'education', case when ls.score_id is null then null else la.analysis -> 'education' end,
    'score_recorded_at', ls.created_at,
    'gaps', coalesce((
      select jsonb_agg(
        jsonb_build_object('skill', g.skill_name, 'priority', g.priority)
        order by g.skill_name
      )
      from public.skill_gaps as g
      where g.match_score_id = ls.score_id
    ), '[]'::jsonb)
  ) as job
  from public.jobs as j
  left join latest_description as ld on ld.job_id = j.id
  left join latest_analysis as la on la.job_id = j.id
  left join latest_score as ls on ls.analysis_id = la.analysis_id
),
current_plan as (
  select
    p.plan,
    p.plan_sha256,
    p.relevant_job_count,
    p.recurrence_available,
    p.created_at
  from public.learning_plans as p
  where p.plan_sha256 not like '61c920c9%'
    and coalesce(jsonb_array_length(p.plan -> 'missions'), 0)
      + coalesce(jsonb_array_length(p.plan -> 'relevant_jobs'), 0)
      + coalesce(jsonb_array_length(p.plan -> 'excluded_jobs'), 0) > 0
  order by
    coalesce(
      case
        when (select weekly_hours from public.learning_preferences where id = 1) is null
          then (p.plan #>> '{learning_time_budget,hours}') is null
        else (p.plan #>> '{learning_time_budget,hours}')
          = (select weekly_hours::text from public.learning_preferences where id = 1)
      end,
      false
    ) desc,
    p.created_at desc
  limit 1
)
select jsonb_build_object(
  'timezone', 'Asia/Jerusalem',
  'counts', jsonb_build_object(
    'jobs', (select count(*) from public.jobs),
    'descriptions', (select count(*) from public.job_descriptions),
    'analysis_versions', (select count(*) from public.job_analyses),
    'score_versions', (select count(*) from public.match_scores),
    'gap_rows', (select count(*) from public.skill_gaps),
    'stored_plans', (select count(*) from public.learning_plans)
  ),
  'jobs_last_seen_at', (select max(last_seen_at) from public.jobs),
  'jobs', coalesce((
    select jsonb_agg(job order by job ->> 'company', job ->> 'title')
    from job_rows
  ), '[]'::jsonb),
  'learning_history', coalesce((
    select jsonb_agg(jsonb_build_object(
      'plan_sha256', lp.plan_sha256,
      'created_at', lp.created_at,
      'practice_completed_at', pr.completed_at,
      'practice_skill', nullif(btrim(lp.plan #>> '{practice_task,skills,0}'), ''),
      'practice_goal', nullif(btrim(lp.plan #>> '{practice_task,measurable_goal_he}'), ''),
      'skill_log', coalesce(pr.skill_log, '{}'::jsonb)
    ) order by lp.created_at)
    from public.learning_plans as lp
    join public.learning_progress as pr on pr.plan_id = lp.id
    where pr.completed_at is not null
       or coalesce(pr.skill_log, '{}'::jsonb) <> '{}'::jsonb
  ), '[]'::jsonb),
  'weekly_plan', (
    select jsonb_build_object(
      'plan_sha256', plan_sha256,
      'created_at', created_at,
      'relevant_job_count', relevant_job_count,
      'recurrence_available', recurrence_available,
      'missions', plan -> 'missions',
      'practice_task', plan -> 'practice_task',
      'career_roi', plan -> 'career_roi',
      'learning_time_budget', plan -> 'learning_time_budget',
      'deferred_gaps', plan -> 'deferred_gaps',
      'relevant_jobs', plan -> 'relevant_jobs',
      'excluded_jobs', plan -> 'excluded_jobs',
      'practice_completed', coalesce((
        select pr.completed_at is not null
        from public.learning_plans as lp
        left join public.learning_progress as pr on pr.plan_id = lp.id
        where lp.plan_sha256 = current_plan.plan_sha256
      ), false),
      'practice_completed_at', (
        select pr.completed_at
        from public.learning_plans as lp
        join public.learning_progress as pr on pr.plan_id = lp.id
        where lp.plan_sha256 = current_plan.plan_sha256
      )
    )
    from current_plan
  ),
  'learning_preferences', (
    select jsonb_build_object(
      'weekly_hours', p.weekly_hours,
      'updated_at', p.updated_at,
      'report_email', (select destination_email from public.report_settings where id = 1)
    )
    from public.learning_preferences as p
    where p.id = 1
  ),
  'profile', (
    select jsonb_build_object(
      'id', p.id,
      'version_number', p.version_number,
      'approved_at', p.approved_at,
      'body', p.body,
      'sources', coalesce((
        select jsonb_agg(jsonb_build_object(
          'kind', src.kind,
          'url', src.url,
          'analysis_status', src.analysis_status,
          'note', src.note
        ) order by src.kind)
        from public.profile_sources as src
        where src.profile_id = p.id
      ), '[]'::jsonb)
    )
    from public.professional_profiles as p
    where p.status = 'approved'
  )
) as result;
