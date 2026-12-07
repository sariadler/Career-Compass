-- Per-skill learning status on the existing progress row.
-- Applied as an additive change: no existing column, score, or grant is changed.
-- anon and authenticated receive no grants.

alter table public.learning_progress
  add column if not exists skill_log jsonb not null default '{}'::jsonb;

create or replace function public.set_skill_learning(p_plan_sha256 text, p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan_id uuid;
  v_target uuid;
  v_skill text;
  v_key text;
  v_status text;
  v_activity text;
  v_url text;
  v_previous jsonb := '{}'::jsonb;
  v_entry jsonb;
  v_started timestamptz;
  v_completed timestamptz;
  v_now timestamptz := now();
begin
  if p_plan_sha256 is null or p_plan_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'plan reference is not valid';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'learning update must be an object';
  end if;

  select id into v_plan_id
  from public.learning_plans
  where plan_sha256 = p_plan_sha256
    and coalesce(jsonb_array_length(plan -> 'missions'), 0) > 0;
  if v_plan_id is null then
    raise exception 'learning plan was not found';
  end if;

  v_skill := left(btrim(coalesce(p_patch->>'skill', '')), 80);
  v_key := lower(v_skill);
  if v_key = '' then
    raise exception 'skill is required';
  end if;
  v_status := p_patch->>'status';
  if v_status not in ('not_started', 'in_progress', 'completed') then
    raise exception 'status is not valid';
  end if;
  v_activity := coalesce(nullif(p_patch->>'activity', ''), 'study');
  if v_activity not in ('study', 'practice', 'project') then
    raise exception 'activity is not valid';
  end if;
  v_url := left(btrim(coalesce(p_patch->>'url', '')), 300);
  if v_url <> '' and v_url !~ '^https://' then
    raise exception 'link must be https or empty';
  end if;

  select pr.plan_id, entry.value
    into v_target, v_previous
  from public.learning_progress as pr
  cross join lateral jsonb_each(coalesce(pr.skill_log, '{}'::jsonb)) as entry
  where lower(btrim(coalesce(entry.value->>'skill', entry.key))) = v_key
  order by coalesce(entry.value->>'updated_at', '') desc
  limit 1;

  if v_target is null then
    v_target := v_plan_id;
    v_previous := '{}'::jsonb;
  end if;

  if v_status = 'not_started' then
    v_started := null;
    v_completed := null;
  elsif v_status = 'in_progress' then
    v_started := coalesce(nullif(v_previous->>'started_at', '')::timestamptz, v_now);
    v_completed := null;
  else
    v_started := coalesce(nullif(v_previous->>'started_at', '')::timestamptz, v_now);
    v_completed := coalesce(nullif(v_previous->>'completed_at', '')::timestamptz, v_now);
  end if;

  v_entry := jsonb_build_object(
    'skill', v_skill,
    'status', v_status,
    'activity', v_activity,
    'started_at', v_started,
    'completed_at', v_completed,
    'learned_he', left(btrim(coalesce(p_patch->>'learned_he', '')), 400),
    'practiced_he', left(btrim(coalesce(p_patch->>'practiced_he', '')), 400),
    'project_name', left(btrim(coalesce(p_patch->>'project_name', '')), 120),
    'output_he', left(btrim(coalesce(p_patch->>'output_he', '')), 400),
    'url', v_url,
    'profile_added_at', v_previous->'profile_added_at',
    'updated_at', v_now
  );

  insert into public.learning_progress (plan_id, completed_at, skill_log)
  values (v_target, null, '{}'::jsonb)
  on conflict (plan_id) do nothing;

  update public.learning_progress
  set skill_log = coalesce(skill_log, '{}'::jsonb) || jsonb_build_object(v_key, v_entry),
      updated_at = v_now
  where plan_id = v_target;

  return jsonb_build_object(
    'saved', true,
    'skill', v_skill,
    'status', v_status,
    'started_at', v_started,
    'completed_at', v_completed,
    'entry', v_entry
  );
end;
$$;

create or replace function public.mark_skill_profile_added(p_skill text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_key text := lower(left(btrim(coalesce(p_skill, '')), 80));
  v_plan_id uuid;
  v_entry jsonb;
begin
  if v_key = '' then
    raise exception 'skill is required';
  end if;
  select pr.plan_id, entry.value
    into v_plan_id, v_entry
  from public.learning_progress as pr
  cross join lateral jsonb_each(coalesce(pr.skill_log, '{}'::jsonb)) as entry
  where lower(btrim(coalesce(entry.value->>'skill', entry.key))) = v_key
  order by coalesce(entry.value->>'updated_at', '') desc
  limit 1;
  if v_plan_id is null then
    raise exception 'learning record was not found';
  end if;
  v_entry := v_entry || jsonb_build_object(
    'profile_added_at', coalesce(nullif(v_entry->>'profile_added_at', '')::timestamptz, now()),
    'updated_at', now()
  );
  update public.learning_progress
  set skill_log = skill_log || jsonb_build_object(v_key, v_entry),
      updated_at = now()
  where plan_id = v_plan_id;
  return jsonb_build_object('saved', true, 'skill', v_entry->>'skill', 'profile_added_at', v_entry->'profile_added_at');
end;
$$;

revoke all on function public.set_skill_learning(text, jsonb) from public, anon, authenticated;
revoke all on function public.mark_skill_profile_added(text) from public, anon, authenticated;
grant execute on function public.set_skill_learning(text, jsonb) to postgres, service_role;
grant execute on function public.mark_skill_profile_added(text) to postgres, service_role;
