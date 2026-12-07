with facts as (
  select public.weekly_report_facts(now()) as result
),
learned as (
  select jsonb_agg(jsonb_build_object(
    'skill', entry.value->>'skill',
    'completed_at', to_char((entry.value->>'completed_at')::timestamptz at time zone 'Asia/Jerusalem', 'DD.MM.YYYY')
  ) order by entry.value->>'completed_at') as items
  from public.learning_progress as pr
  cross join lateral jsonb_each(coalesce(pr.skill_log, '{}'::jsonb)) as entry
  where entry.value->>'status' = 'completed'
    and coalesce(entry.value->>'completed_at', '') <> ''
    and (entry.value->>'completed_at')::timestamptz >= now() - interval '7 days'
),
practices as (
  select jsonb_agg(jsonb_build_object(
    'skill', btrim(lp.plan #>> '{practice_task,skills,0}')
  ) order by pr.completed_at) as items
  from public.learning_progress as pr
  join public.learning_plans as lp on lp.id = pr.plan_id
  where pr.completed_at is not null
    and pr.completed_at >= now() - interval '7 days'
    and coalesce(btrim(lp.plan #>> '{practice_task,skills,0}'), '') <> ''
),
suggestions as (
  select jsonb_agg(jsonb_build_object(
    'text', 'כישור שסומן כהושלם ועדיין לא נוסף לפרופיל: ' || (entry.value->>'skill')
  ) order by entry.value->>'skill') as items
  from public.learning_progress as pr
  cross join lateral jsonb_each(coalesce(pr.skill_log, '{}'::jsonb)) as entry
  where entry.value->>'status' = 'completed'
    and coalesce(entry.value->>'profile_added_at', '') = ''
    and coalesce(entry.value->>'completed_at', '') <> ''
    and (entry.value->>'completed_at')::timestamptz >= now() - interval '7 days'
)
select jsonb_set(
  facts.result,
  '{report,growth}',
  jsonb_build_object(
    'learned', coalesce(learned.items, '[]'::jsonb),
    'practices', coalesce(practices.items, '[]'::jsonb),
    'profile_suggestions', coalesce(suggestions.items, '[]'::jsonb)
  )
) as result
from facts, learned, practices, suggestions
