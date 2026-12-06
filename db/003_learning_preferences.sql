-- Learning preferences and practice progress.
-- Applied in Supabase on 6 December 2026.
-- Does not change jobs, descriptions, analyses, scores, skill gaps, or saved plans.
-- RLS stays on. anon and authenticated receive no grants.

create table public.learning_preferences (
  id smallint primary key default 1 check (id = 1),
  weekly_hours integer check (weekly_hours is null or (weekly_hours >= 0 and weekly_hours <= 40)),
  updated_at timestamptz not null default now()
);

insert into public.learning_preferences (id, weekly_hours)
values (1, null);

create table public.learning_progress (
  plan_id uuid primary key references public.learning_plans (id) on delete cascade,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.learning_preferences enable row level security;
alter table public.learning_progress enable row level security;

create or replace function public.set_learning_hours(p_hours text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_hours integer;
begin
  if p_hours is null or btrim(p_hours) = '' or lower(btrim(p_hours)) = 'null' then
    v_hours := null;
  elsif btrim(p_hours) ~ '^[0-9]+$' then
    v_hours := btrim(p_hours)::integer;
    if v_hours > 40 then
      raise exception 'weekly hours must be from 0 to 40';
    end if;
  else
    raise exception 'weekly hours must be an integer from 0 to 40 or empty';
  end if;

  insert into public.learning_preferences (id, weekly_hours, updated_at)
  values (1, v_hours, now())
  on conflict (id) do update
    set weekly_hours = excluded.weekly_hours,
        updated_at = now();

  return jsonb_build_object(
    'saved', true,
    'weekly_hours', v_hours
  );
end;
$$;

create or replace function public.set_learning_progress(p_plan_sha256 text, p_completed boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan_id uuid;
  v_completed_at timestamptz;
begin
  if p_completed is null then
    raise exception 'completed must be true or false';
  end if;
  if p_plan_sha256 is null or p_plan_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'plan reference is not valid';
  end if;

  select id into v_plan_id
  from public.learning_plans
  where plan_sha256 = p_plan_sha256
    and coalesce(jsonb_array_length(plan -> 'missions'), 0) > 0;

  if v_plan_id is null then
    raise exception 'learning plan was not found';
  end if;

  if p_completed then
    insert into public.learning_progress (plan_id, completed_at, updated_at)
    values (v_plan_id, now(), now())
    on conflict (plan_id) do update
      set completed_at = coalesce(public.learning_progress.completed_at, excluded.completed_at),
          updated_at = now();
  else
    insert into public.learning_progress (plan_id, completed_at, updated_at)
    values (v_plan_id, null, now())
    on conflict (plan_id) do update
      set completed_at = null,
          updated_at = now();
  end if;

  select completed_at into v_completed_at
  from public.learning_progress
  where plan_id = v_plan_id;

  return jsonb_build_object(
    'saved', true,
    'plan_sha256', p_plan_sha256,
    'completed', v_completed_at is not null,
    'completed_at', v_completed_at
  );
end;
$$;

revoke all on table public.learning_preferences from public, anon, authenticated;
revoke all on table public.learning_progress from public, anon, authenticated;
revoke all on function public.set_learning_hours(text) from public, anon, authenticated;
revoke all on function public.set_learning_progress(text, boolean) from public, anon, authenticated;
grant execute on function public.set_learning_hours(text) to postgres, service_role;
grant execute on function public.set_learning_progress(text, boolean) to postgres, service_role;
