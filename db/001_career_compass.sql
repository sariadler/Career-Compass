-- Career Compass persistence. No personal profile and no secrets.
-- Free Supabase plan: 500 MB database, two active projects, $0.
-- A free project can pause after a week without activity.

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  external_id text not null,
  title text,
  company text,
  location text,
  apply_url text,
  is_remote boolean,
  posted_at text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (source, external_id)
);

create table if not exists public.job_descriptions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  body text not null,
  body_sha256 text not null,
  first_seen_at timestamptz not null default now(),
  unique (job_id, body_sha256)
);

create table if not exists public.job_analyses (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id),
  description_id uuid references public.job_descriptions (id),
  link_status text,
  link_note text,
  analysis jsonb,
  analysis_sha256 text not null,
  created_at timestamptz not null default now(),
  constraint job_analyses_version_key unique nulls not distinct (job_id, description_id, analysis_sha256)
);

create table if not exists public.match_scores (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.job_analyses (id),
  description_id uuid references public.job_descriptions (id),
  personal_match jsonb,
  personal_match_reason text,
  general_early_career_fit jsonb,
  general_fit_quote_verified boolean,
  quote_failures jsonb not null default '[]'::jsonb,
  requirements_not_extracted jsonb not null default '[]'::jsonb,
  score_sha256 text not null,
  created_at timestamptz not null default now(),
  unique (analysis_id, score_sha256)
);

create table if not exists public.skill_gaps (
  id uuid primary key default gen_random_uuid(),
  match_score_id uuid not null references public.match_scores (id),
  skill_name text not null,
  priority text not null check (priority in ('required', 'preferred', 'unspecified')),
  unique (match_score_id, skill_name, priority)
);

create table if not exists public.learning_plans (
  id uuid primary key default gen_random_uuid(),
  plan jsonb not null,
  plan_sha256 text not null unique,
  relevant_job_count int not null,
  recurrence_available boolean not null,
  created_at timestamptz not null default now()
);

create table if not exists public.learning_plan_jobs (
  plan_id uuid not null references public.learning_plans (id),
  job_id uuid not null references public.jobs (id),
  relationship text not null check (relationship in ('relevant', 'excluded')),
  exclusion_reason text,
  primary key (plan_id, job_id, relationship)
);

alter table public.jobs enable row level security;
alter table public.job_descriptions enable row level security;
alter table public.job_analyses enable row level security;
alter table public.match_scores enable row level security;
alter table public.skill_gaps enable row level security;
alter table public.learning_plans enable row level security;
alter table public.learning_plan_jobs enable row level security;

-- One call is one transaction. There is no exception handler, so any error rolls the batch back.
create or replace function public.save_career_batch(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_job jsonb;
  v_result_row jsonb;
  v_plan jsonb;
  v_link_record record;
  v_gap jsonb;
  v_job_id uuid;
  v_description_id uuid;
  v_analysis_id uuid;
  v_score_id uuid;
  v_plan_id uuid;
  v_jobs_inserted int := 0;
  v_jobs_existing int := 0;
  v_descriptions_inserted int := 0;
  v_analyses_inserted int := 0;
  v_analyses_existing int := 0;
  v_scores_inserted int := 0;
  v_scores_existing int := 0;
  v_gaps_inserted int := 0;
  v_plans_inserted int := 0;
  v_plans_existing int := 0;
  v_plan_links_inserted int := 0;
  v_plan_links_skipped int := 0;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;

  for v_job in select value from jsonb_array_elements(coalesce(payload->'jobs', '[]'::jsonb))
  loop
    if coalesce(v_job->>'source', '') = '' or coalesce(v_job->>'external_id', '') = '' then
      raise exception 'job source and external_id are required';
    end if;

    v_job_id := null;
    insert into public.jobs (source, external_id, title, company, location, apply_url, is_remote, posted_at)
    values (
      v_job->>'source',
      v_job->>'external_id',
      v_job->>'title',
      v_job->>'company',
      v_job->>'location',
      v_job->>'apply_url',
      case when jsonb_typeof(v_job->'is_remote') = 'boolean' then (v_job->>'is_remote')::boolean else null end,
      v_job->>'posted_at'
    )
    on conflict (source, external_id) do nothing
    returning id into v_job_id;

    if found then
      v_jobs_inserted := v_jobs_inserted + 1;
    else
      v_jobs_existing := v_jobs_existing + 1;
      update public.jobs as j
      set title = v_job->>'title',
          company = v_job->>'company',
          location = v_job->>'location',
          apply_url = v_job->>'apply_url',
          is_remote = case when jsonb_typeof(v_job->'is_remote') = 'boolean' then (v_job->>'is_remote')::boolean else null end,
          posted_at = v_job->>'posted_at',
          last_seen_at = now()
      where j.source = v_job->>'source' and j.external_id = v_job->>'external_id'
      returning j.id into v_job_id;
    end if;

    if v_job_id is null then
      raise exception 'job id was not resolved';
    end if;

    if coalesce(v_job->>'description_sha256', '') <> '' and coalesce(v_job->>'description', '') <> '' then
      insert into public.job_descriptions (job_id, body, body_sha256)
      values (v_job_id, v_job->>'description', v_job->>'description_sha256')
      on conflict (job_id, body_sha256) do nothing;
      if found then
        v_descriptions_inserted := v_descriptions_inserted + 1;
      end if;
    end if;
  end loop;

  for v_result_row in select value from jsonb_array_elements(coalesce(payload->'results', '[]'::jsonb))
  loop
    if coalesce(v_result_row->>'source', '') = '' or coalesce(v_result_row->>'external_id', '') = '' then
      raise exception 'result source and external_id are required';
    end if;

    v_job_id := null;
    select j.id into v_job_id
    from public.jobs as j
    where j.source = v_result_row->>'source' and j.external_id = v_result_row->>'external_id';

    if v_job_id is null then
      raise exception 'result job was not found';
    end if;

    v_description_id := null;
    if coalesce(v_result_row->>'description_sha256', '') <> '' then
      select d.id into v_description_id
      from public.job_descriptions as d
      where d.job_id = v_job_id and d.body_sha256 = v_result_row->>'description_sha256';
      if v_description_id is null then
        raise exception 'description version was not stored for this job';
      end if;
    end if;

    v_analysis_id := null;
    insert into public.job_analyses (job_id, description_id, link_status, link_note, analysis, analysis_sha256)
    values (
      v_job_id,
      v_description_id,
      v_result_row->>'link_status',
      v_result_row->>'link_note',
      v_result_row->'analysis',
      v_result_row->>'analysis_sha256'
    )
    on conflict on constraint job_analyses_version_key do nothing
    returning id into v_analysis_id;

    if found then
      v_analyses_inserted := v_analyses_inserted + 1;
    else
      v_analyses_existing := v_analyses_existing + 1;
      select a.id into v_analysis_id
      from public.job_analyses as a
      where a.job_id = v_job_id
        and a.description_id is not distinct from v_description_id
        and a.analysis_sha256 = v_result_row->>'analysis_sha256';
    end if;

    if v_analysis_id is null then
      raise exception 'analysis id was not resolved';
    end if;

    v_score_id := null;
    insert into public.match_scores (
      analysis_id,
      description_id,
      personal_match,
      personal_match_reason,
      general_early_career_fit,
      general_fit_quote_verified,
      quote_failures,
      requirements_not_extracted,
      score_sha256
    )
    values (
      v_analysis_id,
      v_description_id,
      v_result_row->'personal_match',
      v_result_row->>'personal_match_reason',
      v_result_row->'general_early_career_fit',
      coalesce((v_result_row->>'general_fit_quote_verified')::boolean, false),
      coalesce(v_result_row->'quote_failures', '[]'::jsonb),
      coalesce(v_result_row->'requirements_not_extracted', '[]'::jsonb),
      v_result_row->>'score_sha256'
    )
    on conflict (analysis_id, score_sha256) do nothing
    returning id into v_score_id;

    if found then
      v_scores_inserted := v_scores_inserted + 1;
      for v_gap in select value from jsonb_array_elements(coalesce(v_result_row->'skill_gaps', '[]'::jsonb))
      loop
        insert into public.skill_gaps (match_score_id, skill_name, priority)
        values (v_score_id, v_gap->>'skill_name', v_gap->>'priority')
        on conflict (match_score_id, skill_name, priority) do nothing;
        if found then
          v_gaps_inserted := v_gaps_inserted + 1;
        end if;
      end loop;
    else
      v_scores_existing := v_scores_existing + 1;
    end if;
  end loop;

  v_plan := payload->'learning_plan';
  if v_plan is not null and jsonb_typeof(v_plan) = 'object' and coalesce(v_plan->>'plan_sha256', '') <> '' then
    v_plan_id := null;
    insert into public.learning_plans (plan, plan_sha256, relevant_job_count, recurrence_available)
    values (
      v_plan,
      v_plan->>'plan_sha256',
      coalesce(jsonb_array_length(v_plan->'relevant_jobs'), 0),
      coalesce((v_plan->>'recurrence_available')::boolean, false)
    )
    on conflict (plan_sha256) do nothing
    returning id into v_plan_id;

    if found then
      v_plans_inserted := v_plans_inserted + 1;
    else
      v_plans_existing := v_plans_existing + 1;
      select p.id into v_plan_id
      from public.learning_plans as p
      where p.plan_sha256 = v_plan->>'plan_sha256';
    end if;

    if v_plan_id is null then
      raise exception 'plan id was not resolved';
    end if;

    for v_link_record in
      select value as job_ref, 'relevant'::text as relationship, null::text as exclusion_reason
      from jsonb_array_elements(coalesce(v_plan->'relevant_jobs', '[]'::jsonb))
      union all
      select value, 'excluded'::text, value->>'reason'
      from jsonb_array_elements(coalesce(v_plan->'excluded_jobs', '[]'::jsonb))
    loop
      v_job_id := null;
      if coalesce(v_link_record.job_ref->>'source', '') = ''
         or coalesce(v_link_record.job_ref->>'external_id', '') = '' then
        v_plan_links_skipped := v_plan_links_skipped + 1;
      else
        select j.id into v_job_id
        from public.jobs as j
        where j.source = v_link_record.job_ref->>'source'
          and j.external_id = v_link_record.job_ref->>'external_id';
        if v_job_id is null then
          v_plan_links_skipped := v_plan_links_skipped + 1;
        else
          insert into public.learning_plan_jobs (plan_id, job_id, relationship, exclusion_reason)
          values (v_plan_id, v_job_id, v_link_record.relationship, v_link_record.exclusion_reason)
          on conflict (plan_id, job_id, relationship) do nothing;
          if found then
            v_plan_links_inserted := v_plan_links_inserted + 1;
          end if;
        end if;
      end if;
    end loop;
  end if;

  return jsonb_build_object(
    'jobs_inserted', v_jobs_inserted,
    'jobs_existing', v_jobs_existing,
    'descriptions_inserted', v_descriptions_inserted,
    'analyses_inserted', v_analyses_inserted,
    'analyses_existing', v_analyses_existing,
    'scores_inserted', v_scores_inserted,
    'scores_existing', v_scores_existing,
    'gaps_inserted', v_gaps_inserted,
    'plans_inserted', v_plans_inserted,
    'plans_existing', v_plans_existing,
    'plan_links_inserted', v_plan_links_inserted,
    'plan_links_skipped', v_plan_links_skipped
  );
end;
$$;

revoke all on function public.save_career_batch(jsonb) from public;
revoke all on function public.save_career_batch(jsonb) from anon;
revoke all on function public.save_career_batch(jsonb) from authenticated;
grant execute on function public.save_career_batch(jsonb) to postgres;
grant execute on function public.save_career_batch(jsonb) to service_role;

revoke all on table public.jobs from public, anon, authenticated;
revoke all on table public.job_descriptions from public, anon, authenticated;
revoke all on table public.job_analyses from public, anon, authenticated;
revoke all on table public.match_scores from public, anon, authenticated;
revoke all on table public.skill_gaps from public, anon, authenticated;
revoke all on table public.learning_plans from public, anon, authenticated;
revoke all on table public.learning_plan_jobs from public, anon, authenticated;
