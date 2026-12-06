-- Profile versions and a collection summary that keeps an earlier non-empty search.
-- Applied 6 December 2026. RLS stays on. anon and authenticated get no grants.
-- The original CV file is not stored. The approved structured profile is.

create table public.professional_profiles (
  id uuid primary key default gen_random_uuid(),
  version_number integer not null unique check (version_number > 0),
  status text not null check (status in ('approved', 'superseded')),
  body jsonb not null,
  created_at timestamptz not null default now(),
  approved_at timestamptz not null default now()
);

create unique index professional_profiles_one_approved
  on public.professional_profiles (status)
  where status = 'approved';

create table public.profile_sources (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.professional_profiles (id),
  kind text not null check (kind in ('cv', 'github', 'linkedin', 'portfolio', 'manual', 'seed')),
  url text,
  analysis_status text not null check (analysis_status in (
    'analyzed', 'link_only', 'not_accessible', 'failed', 'not_provided', 'seeded'
  )),
  note text,
  created_at timestamptz not null default now()
);

alter table public.professional_profiles enable row level security;
alter table public.profile_sources enable row level security;

alter table public.match_scores
  add column profile_version_id uuid references public.professional_profiles (id);

do $$
declare
  v_name text;
begin
  for v_name in
    select con.conname
    from pg_constraint as con
    where con.conrelid = 'public.match_scores'::regclass
      and con.contype = 'u'
  loop
    execute format('alter table public.match_scores drop constraint %I', v_name);
  end loop;
end $$;

alter table public.match_scores
  add constraint match_scores_profile_version_key
  unique nulls not distinct (analysis_id, profile_version_id, score_sha256);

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
      score_sha256,
      profile_version_id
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
      v_result_row->>'score_sha256',
      (select p.id from public.professional_profiles as p where p.status = 'approved' limit 1)
    )
    on conflict (analysis_id, profile_version_id, score_sha256) do nothing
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
  v_incoming_received integer;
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

  v_incoming_received := coalesce(nullif(payload->>'received_count', '')::integer, 0);

  insert into public.collection_runs (
    run_key, query_label, api_requests, received_count, rejected, kept_count, analyses_ok, analyses_failed
  )
  values (
    payload->>'run_key',
    payload->>'query_label',
    coalesce(nullif(payload->>'api_requests', '')::integer, 0),
    v_incoming_received,
    v_rejected,
    coalesce(nullif(payload->>'kept_count', '')::integer, 0),
    coalesce(nullif(payload->>'analyses_ok', '')::integer, 0),
    coalesce(nullif(payload->>'analyses_failed', '')::integer, 0)
  )
  on conflict (run_key) do update
    set api_requests = public.collection_runs.api_requests + coalesce(nullif(payload->>'api_requests', '')::integer, 0),
        received_count = case
          when payload ? 'received_count'
            and v_incoming_received = 0
            and public.collection_runs.received_count > 0
          then public.collection_runs.received_count
          when payload ? 'received_count' then excluded.received_count
          else public.collection_runs.received_count
        end,
        kept_count = case
          when payload ? 'kept_count'
            and v_incoming_received = 0
            and public.collection_runs.received_count > 0
          then public.collection_runs.kept_count
          when payload ? 'kept_count' then excluded.kept_count
          else public.collection_runs.kept_count
        end,
        rejected = case
          when payload ? 'rejected'
            and v_incoming_received = 0
            and public.collection_runs.received_count > 0
          then (
            select coalesce(jsonb_agg(jsonb_build_object('reason', reason, 'count', total) order by reason), '[]'::jsonb)
            from (
              select parts.reason, sum(parts.count)::integer as total
              from (
                select item->>'reason' as reason, (item->>'count')::integer as count
                from jsonb_array_elements(public.collection_runs.rejected) as item
                union all
                select item->>'reason', (item->>'count')::integer
                from jsonb_array_elements(excluded.rejected) as item
              ) as parts
              group by parts.reason
            ) as merged
          )
          when payload ? 'rejected' then excluded.rejected
          else public.collection_runs.rejected
        end,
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

create or replace function public.save_professional_profile(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_body jsonb;
  v_source jsonb;
  v_id uuid;
  v_version integer;
  v_kind text;
  v_status text;
  v_url text;
  v_note text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;
  v_body := payload->'body';
  if v_body is null or jsonb_typeof(v_body) <> 'object' then
    raise exception 'profile body is required';
  end if;
  if octet_length(v_body::text) > 120000 then
    raise exception 'profile body is too large';
  end if;
  if jsonb_typeof(v_body->'software_developer_employment') <> 'boolean' then
    raise exception 'employment flag is required';
  end if;
  if jsonb_typeof(v_body->'projects') <> 'array'
     or jsonb_typeof(v_body->'stated_skills') <> 'array'
     or jsonb_typeof(v_body->'professional_skills') <> 'array' then
    raise exception 'profile lists are required';
  end if;
  if jsonb_array_length(v_body->'projects') > 30
     or jsonb_array_length(v_body->'stated_skills') > 80
     or jsonb_array_length(v_body->'professional_skills') > 80 then
    raise exception 'profile list is too long';
  end if;

  select coalesce(max(version_number), 0) + 1 into v_version
  from public.professional_profiles;

  update public.professional_profiles
  set status = 'superseded'
  where status = 'approved';

  insert into public.professional_profiles (version_number, status, body)
  values (v_version, 'approved', v_body)
  returning id into v_id;

  if jsonb_typeof(payload->'sources') = 'array' then
    for v_source in select value from jsonb_array_elements(payload->'sources')
    loop
      v_kind := v_source->>'kind';
      v_status := v_source->>'analysis_status';
      v_url := nullif(v_source->>'url', '');
      v_note := left(coalesce(v_source->>'note', ''), 240);
      if v_kind not in ('cv', 'github', 'linkedin', 'portfolio', 'manual', 'seed') then
        raise exception 'source kind is not valid';
      end if;
      if v_status not in ('analyzed', 'link_only', 'not_accessible', 'failed', 'not_provided', 'seeded') then
        raise exception 'source status is not valid';
      end if;
      if v_url is not null and v_url !~ '^https://' then
        raise exception 'source url must be https';
      end if;
      insert into public.profile_sources (profile_id, kind, url, analysis_status, note)
      values (v_id, v_kind, v_url, v_status, nullif(v_note, ''));
    end loop;
  end if;

  return jsonb_build_object('id', v_id, 'version_number', v_version, 'status', 'approved');
end;
$$;

create or replace function public.scoring_inputs()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with current_profile as (
    select id, body
    from public.professional_profiles
    where status = 'approved'
    limit 1
  ),
  latest_description as (
    select distinct on (d.job_id)
      d.job_id,
      d.id as description_id,
      d.body
    from public.job_descriptions as d
    order by d.job_id, d.first_seen_at desc, d.id desc
  ),
  latest_analysis as (
    select distinct on (a.job_id)
      a.job_id,
      a.id as analysis_id,
      a.link_status,
      a.analysis
    from public.job_analyses as a
    join latest_description as ld
      on ld.job_id = a.job_id
     and ld.description_id = a.description_id
    where a.link_status = 'matched'
      and a.analysis is not null
      and jsonb_typeof(a.analysis) = 'object'
    order by a.job_id, a.created_at desc, a.id desc
  )
  select jsonb_build_object(
    'profile_id', (select id from current_profile),
    'profile', (select body from current_profile),
    'jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'source', j.source,
        'external_id', j.external_id,
        'title', j.title,
        'company', j.company,
        'apply_url', j.apply_url,
        'location', j.location,
        'is_remote', j.is_remote,
        'description', ld.body,
        'link_status', la.link_status,
        'analysis', la.analysis
      ) order by j.company, j.title)
      from public.jobs as j
      join latest_description as ld on ld.job_id = j.id
      join latest_analysis as la on la.job_id = j.id
    ), '[]'::jsonb)
  );
$$;

create or replace function public.save_rescore_batch(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_profile_id uuid;
  v_row jsonb;
  v_analysis_id uuid;
  v_description_id uuid;
  v_score_id uuid;
  v_gap jsonb;
  v_inserted integer := 0;
  v_existing integer := 0;
  v_skipped integer := 0;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;
  v_profile_id := nullif(payload->>'profile_id', '')::uuid;
  if v_profile_id is null or not exists (
    select 1 from public.professional_profiles where id = v_profile_id and status = 'approved'
  ) then
    raise exception 'approved profile was not found';
  end if;
  if jsonb_typeof(payload->'results') <> 'array' then
    raise exception 'results are required';
  end if;

  for v_row in select value from jsonb_array_elements(payload->'results')
  loop
    if coalesce(v_row->>'general_fit_quote_verified', '') <> 'true'
       or jsonb_typeof(v_row->'personal_match') <> 'object' then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    select a.id, a.description_id
      into v_analysis_id, v_description_id
    from public.job_analyses as a
    join public.jobs as j on j.id = a.job_id
    where j.source = v_row->>'source'
      and j.external_id = v_row->>'external_id'
      and a.link_status = 'matched'
      and a.analysis is not null
    order by a.created_at desc, a.id desc
    limit 1;
    if v_analysis_id is null then
      v_skipped := v_skipped + 1;
      continue;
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
      score_sha256,
      profile_version_id
    )
    values (
      v_analysis_id,
      v_description_id,
      v_row->'personal_match',
      nullif(v_row->>'personal_match_reason', ''),
      v_row->'general_early_career_fit',
      true,
      coalesce(v_row->'quote_failures', '[]'::jsonb),
      coalesce(v_row->'requirements_not_extracted', '[]'::jsonb),
      v_row->>'score_sha256',
      v_profile_id
    )
    on conflict (analysis_id, profile_version_id, score_sha256) do nothing
    returning id into v_score_id;
    if found then
      v_inserted := v_inserted + 1;
      for v_gap in select value from jsonb_array_elements(coalesce(v_row->'skill_gaps', '[]'::jsonb))
      loop
        insert into public.skill_gaps (match_score_id, skill_name, priority)
        values (v_score_id, v_gap->>'skill_name', v_gap->>'priority')
        on conflict (match_score_id, skill_name, priority) do nothing;
      end loop;
    else
      v_existing := v_existing + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'profile_id', v_profile_id,
    'scores_inserted', v_inserted,
    'scores_existing', v_existing,
    'scores_skipped', v_skipped
  );
end;
$$;

create or replace function public.job_outside_preference(
  p_location text,
  p_remote boolean,
  p_preferences jsonb
)
returns boolean
language plpgsql
immutable
as $$
declare
  v_area text := coalesce(p_preferences->>'area', 'israel');
  v_remote text := coalesce(p_preferences->>'remote', 'preferred');
  v_location text := lower(coalesce(p_location, ''));
  v_is_remote boolean := p_remote is true or v_location ~ 'remote';
  v_center boolean;
begin
  if v_remote = 'required' and not v_is_remote then
    return v_location <> '';
  end if;
  if v_area <> 'center' then
    return false;
  end if;
  if v_is_remote or v_location = '' then
    return false;
  end if;
  v_center := v_location ~ '(tel aviv|tel-aviv|ramat gan|herzliya|petah tikva|petach tikva|givatayim|rishon|holon|netanya|ra.?anana|kfar saba|modiin|rehovot|ramat hasharon|hod hasharon|airport city|givat shmuel|yehud|or yehuda)';
  return not v_center;
end;
$$;

create or replace function public.week_match_rows(
  p_since timestamptz default now() - interval '7 days'
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  with current_profile as (
    select id, coalesce(body->'preferences', '{}'::jsonb) as preferences
    from public.professional_profiles
    where status = 'approved'
    limit 1
  ),
  windowed as (
    select j.id, j.source, j.external_id, j.title, j.company, j.location, j.is_remote, j.last_seen_at
    from public.jobs as j
    where j.last_seen_at >= p_since
  ),
  latest_description as (
    select distinct on (d.job_id)
      d.job_id,
      d.id as description_id
    from public.job_descriptions as d
    join windowed as w on w.id = d.job_id
    order by d.job_id, d.first_seen_at desc, d.id desc
  ),
  latest_analysis as (
    select distinct on (a.job_id)
      a.job_id,
      a.id as analysis_id,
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
      s.analysis_id,
      s.personal_match,
      s.general_early_career_fit
    from public.match_scores as s
    join latest_analysis as la on la.analysis_id = s.analysis_id
    where s.general_fit_quote_verified is true
      and s.personal_match is not null
      and jsonb_typeof(s.personal_match) = 'object'
      and (
        s.profile_version_id = (select id from current_profile)
        or (
          s.profile_version_id is null
          and not exists (select 1 from current_profile)
        )
      )
    order by s.analysis_id, s.created_at desc, s.id desc
  )
  select jsonb_build_object(
    'timezone', 'Asia/Jerusalem',
    'window_start', p_since,
    'window_end', now(),
    'jobs', coalesce((
      select jsonb_agg(job_row order by job_row->>'source', job_row->>'external_id')
      from (
        select jsonb_build_object(
          'source', w.source,
          'external_id', w.external_id,
          'title', w.title,
          'company', w.company,
          'location', w.location,
          'is_remote', w.is_remote,
          'link_status', case
            when ld.description_id is null then 'description_missing'
            when la.analysis_id is null then 'latest_description_without_analysis'
            when ls.analysis_id is null then 'latest_description_without_score'
            when public.job_outside_preference(w.location, w.is_remote, (select preferences from current_profile))
              then 'outside_area'
            else 'matched'
          end,
          'analysis', case when ls.analysis_id is null then null else la.analysis end,
          'personal_match', case
            when public.job_outside_preference(w.location, w.is_remote, (select preferences from current_profile))
              then null
            else ls.personal_match
          end,
          'general_early_career_fit', ls.general_early_career_fit
        ) as job_row
        from windowed as w
        left join latest_description as ld on ld.job_id = w.id
        left join latest_analysis as la on la.job_id = w.id
        left join latest_score as ls on ls.analysis_id = la.analysis_id
      ) as rows
    ), '[]'::jsonb)
  );
$$;

revoke all on table public.professional_profiles from public, anon, authenticated;
revoke all on table public.profile_sources from public, anon, authenticated;
revoke all on function public.save_professional_profile(jsonb) from public, anon, authenticated;
revoke all on function public.scoring_inputs() from public, anon, authenticated;
revoke all on function public.save_rescore_batch(jsonb) from public, anon, authenticated;
revoke all on function public.week_match_rows(timestamptz) from public, anon, authenticated;
revoke all on function public.job_outside_preference(text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.save_professional_profile(jsonb) to postgres, service_role;
grant execute on function public.scoring_inputs() to postgres, service_role;
grant execute on function public.save_rescore_batch(jsonb) to postgres, service_role;
grant execute on function public.week_match_rows(timestamptz) to postgres, service_role;
grant execute on function public.job_outside_preference(text, boolean, jsonb) to postgres, service_role;

update public.collection_runs
set received_count = 10,
    kept_count = 10
where run_key = '2026-12-06|junior'
  and received_count = 0
  and kept_count = 0
  and analyses_ok = 10
  and api_requests = 3;
