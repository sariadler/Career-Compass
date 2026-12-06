-- Read-only weekly selection. Do not edit the seven tables or save_career_batch.
-- Applied in Supabase on 6 December 2026 through the n8n Postgres credential.
-- The seven tables and save_career_batch were not changed.

create or replace function public.week_match_rows(
  p_since timestamptz default now() - interval '7 days'
)
returns jsonb
language sql
stable
security invoker
set search_path = pg_catalog, public
as $$
  with windowed as (
    select j.id, j.source, j.external_id, j.title, j.company, j.last_seen_at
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
          'link_status', case
            when ld.description_id is null then 'description_missing'
            when la.analysis_id is null then 'latest_description_without_analysis'
            when ls.analysis_id is null then 'latest_description_without_score'
            else 'matched'
          end,
          'analysis', case when ls.analysis_id is null then null else la.analysis end,
          'personal_match', ls.personal_match,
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

revoke all on function public.week_match_rows(timestamptz) from public;
revoke all on function public.week_match_rows(timestamptz) from anon;
revoke all on function public.week_match_rows(timestamptz) from authenticated;
grant execute on function public.week_match_rows(timestamptz) to postgres;
grant execute on function public.week_match_rows(timestamptz) to service_role;
