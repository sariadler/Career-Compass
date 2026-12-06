const fs = require('fs')
const source = fs.readFileSync('db/004_reliability.sql', 'utf8').replace(/\r\n/g, '\n')
const start = source.indexOf('create or replace function public.save_career_batch')
const end = source.indexOf('-- Reliability records')
if (start < 0 || end < 0) throw new Error('save function bounds missing')
let batch = source.slice(start, end)
const oldInsert = `      requirements_not_extracted,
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
    on conflict (analysis_id, score_sha256) do nothing`
const nextInsert = `      requirements_not_extracted,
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
    on conflict (analysis_id, profile_version_id, score_sha256) do nothing`
if (!batch.includes(oldInsert)) throw new Error('score insert not found')
batch = batch.replace(oldInsert, nextInsert)

const collection = `create or replace function public.record_collection_run(payload jsonb)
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
  if coalesce(payload->>'run_key', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}\\|[a-z0-9_]{1,40}$' then
    raise exception 'run key is not valid';
  end if;
  if payload->>'query_label' is null
     or payload->>'query_label' not in ('junior', 'backend', 'python', 'ai', 'ai_automation', 'solutions', 'remote')
     or payload->>'run_key' !~ ('\\|' || (payload->>'query_label') || '$') then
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
`

const rest = fs.readFileSync('scoring/_profile-sql-tail.sql', 'utf8')
const marker = 'create or replace function public.save_professional_profile'
const splitAt = rest.indexOf(marker)
if (splitAt < 0) throw new Error('profile function missing')
const header = `-- Profile versions and a collection summary that keeps an earlier non-empty search.
-- Applied 6 December 2026. RLS stays on. anon and authenticated get no grants.
-- The original CV file is not stored. The approved structured profile is.

`
fs.writeFileSync('db/005_profile.sql', header + rest.slice(0, splitAt) + batch + '\n' + collection + '\n' + rest.slice(splitAt))
console.log('wrote db/005_profile.sql', fs.statSync('db/005_profile.sql').size)
