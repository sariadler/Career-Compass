-- Reliability for daily collection. Applied in Supabase on 6 December 2026.
-- Replaces save_career_batch so a later run cannot erase a known publish date with an empty one.
-- Does not grant anon or authenticated, and does not weaken RLS.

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
          posted_at = coalesce(nullif(btrim(v_job->>'posted_at'), ''), j.posted_at),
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


-- Reliability records. Applied on 6 December 2026.
-- A missing publish date does not replace a date already stored.
-- A failed analysis is recorded here and is not inserted as a matched analysis or a score.
-- RLS stays on. anon and authenticated receive no grants.

create table public.analysis_failures (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  description_id uuid references public.job_descriptions (id) on delete cascade,
  error_class text not null check (error_class in (
    'rate_limit', 'server_error', 'empty_response', 'timeout', 'invalid_output', 'analysis_failed'
  )),
  created_at timestamptz not null default now(),
  unique nulls not distinct (job_id, description_id, error_class)
);

create table public.collection_runs (
  run_key text primary key check (run_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}\|[a-z0-9_]{1,40}$'),
  query_label text not null check (query_label in (
    'junior', 'backend', 'python', 'ai', 'ai_automation', 'solutions', 'remote'
  )),
  api_requests integer not null default 0 check (api_requests >= 0 and api_requests <= 50),
  received_count integer not null default 0 check (received_count >= 0 and received_count <= 100),
  rejected jsonb not null default '[]'::jsonb,
  kept_count integer not null default 0 check (kept_count >= 0 and kept_count <= 100),
  analyses_ok integer not null default 0 check (analyses_ok >= 0 and analyses_ok <= 100),
  analyses_failed integer not null default 0 check (analyses_failed >= 0 and analyses_failed <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.analysis_failures enable row level security;
alter table public.collection_runs enable row level security;

create or replace function public.record_analysis_failure(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_job_id uuid;
  v_description_id uuid;
  v_error_class text;
  v_inserted uuid;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    return jsonb_build_object('saved', false, 'reason', 'invalid_input');
  end if;
  if coalesce(payload->>'source', '') !~ '^[a-z0-9_]{1,32}$'
     or coalesce(payload->>'external_id', '') = ''
     or length(payload->>'external_id') > 200 then
    return jsonb_build_object('saved', false, 'reason', 'invalid_input');
  end if;
  v_error_class := payload->>'error_class';
  if v_error_class not in ('rate_limit', 'server_error', 'empty_response', 'timeout', 'invalid_output', 'analysis_failed') then
    return jsonb_build_object('saved', false, 'reason', 'invalid_input');
  end if;

  select j.id into v_job_id
  from public.jobs as j
  where j.source = payload->>'source' and j.external_id = payload->>'external_id';
  if v_job_id is null then
    return jsonb_build_object('saved', false, 'reason', 'job_not_found');
  end if;

  select d.id into v_description_id
  from public.job_descriptions as d
  where d.job_id = v_job_id
  order by d.first_seen_at desc, d.id desc
  limit 1;

  insert into public.analysis_failures (job_id, description_id, error_class)
  values (v_job_id, v_description_id, v_error_class)
  on conflict (job_id, description_id, error_class) do nothing
  returning id into v_inserted;

  return jsonb_build_object(
    'saved', v_inserted is not null,
    'existing', v_inserted is null
  );
end;
$$;

create or replace function public.record_collection_run(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_rejected jsonb := '[]'::jsonb;
  v_item jsonb;
  v_reason text;
  v_count integer;
  v_row public.collection_runs%rowtype;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;
  if coalesce(payload->>'run_key', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}\|[a-z0-9_]{1,40}$' then
    raise exception 'run key is not valid';
  end if;
  if payload->>'query_label' is null
     or payload->>'query_label' not in ('junior', 'backend', 'python', 'ai', 'ai_automation', 'solutions', 'remote')
     or payload->>'run_key' !~ ('\|' || (payload->>'query_label') || '$') then
    raise exception 'query label is not valid';
  end if;
  if jsonb_typeof(payload->'rejected') = 'array' then
    for v_item in select value from jsonb_array_elements(payload->'rejected')
    loop
      v_reason := v_item->>'reason';
      v_count := nullif(v_item->>'count', '')::integer;
      if v_reason !~ '^[a-z0-9_]{1,40}$' or v_count is null or v_count < 0 or v_count > 100 then
        raise exception 'rejection record is not valid';
      end if;
      v_rejected := v_rejected || jsonb_build_array(jsonb_build_object('reason', v_reason, 'count', v_count));
    end loop;
  elsif payload ? 'rejected' and payload->'rejected' is not null and jsonb_typeof(payload->'rejected') <> 'null' then
    raise exception 'rejection record is not valid';
  end if;

  insert into public.collection_runs (
    run_key, query_label, api_requests, received_count, rejected, kept_count, analyses_ok, analyses_failed
  )
  values (
    payload->>'run_key',
    payload->>'query_label',
    coalesce(nullif(payload->>'api_requests', '')::integer, 0),
    coalesce(nullif(payload->>'received_count', '')::integer, 0),
    v_rejected,
    coalesce(nullif(payload->>'kept_count', '')::integer, 0),
    coalesce(nullif(payload->>'analyses_ok', '')::integer, 0),
    coalesce(nullif(payload->>'analyses_failed', '')::integer, 0)
  )
  on conflict (run_key) do update
    set api_requests = public.collection_runs.api_requests + coalesce(nullif(payload->>'api_requests', '')::integer, 0),
        received_count = case when payload ? 'received_count' then excluded.received_count else public.collection_runs.received_count end,
        rejected = case when payload ? 'rejected' then excluded.rejected else public.collection_runs.rejected end,
        kept_count = case when payload ? 'kept_count' then excluded.kept_count else public.collection_runs.kept_count end,
        analyses_ok = case when payload ? 'analyses_ok' then excluded.analyses_ok else public.collection_runs.analyses_ok end,
        analyses_failed = case when payload ? 'analyses_failed' then excluded.analyses_failed else public.collection_runs.analyses_failed end,
        updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'run_key', v_row.run_key,
    'query_label', v_row.query_label,
    'api_requests', v_row.api_requests,
    'received_count', v_row.received_count,
    'rejected', v_row.rejected,
    'kept_count', v_row.kept_count,
    'analyses_ok', v_row.analyses_ok,
    'analyses_failed', v_row.analyses_failed
  );
end;
$$;

revoke all on table public.analysis_failures from public, anon, authenticated;
revoke all on table public.collection_runs from public, anon, authenticated;
revoke all on function public.record_analysis_failure(jsonb) from public, anon, authenticated;
revoke all on function public.record_collection_run(jsonb) from public, anon, authenticated;
grant execute on function public.record_analysis_failure(jsonb) to postgres, service_role;
grant execute on function public.record_collection_run(jsonb) to postgres, service_role;
