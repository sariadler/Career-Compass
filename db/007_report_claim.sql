alter table public.weekly_report_sends
  drop constraint if exists weekly_report_sends_status_check;

alter table public.weekly_report_sends
  drop constraint if exists weekly_report_status;

alter table public.weekly_report_sends
  add constraint weekly_report_sends_status_check
  check (status in (
    'prepared',
    'sending',
    'sent',
    'failed',
    'skipped_no_recipient',
    'skipped_duplicate'
  ));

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
  if v_status not in ('prepared', 'sending', 'sent', 'failed', 'skipped_no_recipient', 'skipped_duplicate') then
    raise exception 'report status is not valid';
  end if;

  perform pg_advisory_xact_lock(hashtext('career-compass-weekly-report'), hashtext(v_key));

  select status into v_existing
  from public.weekly_report_sends
  where week_key = v_key
  for update;

  if v_existing = 'sent' or (v_existing = 'sending' and v_status not in ('sent', 'failed')) then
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
  where public.weekly_report_sends.status is distinct from 'sent'
    and (
      public.weekly_report_sends.status is distinct from 'sending'
      or excluded.status in ('sent', 'failed')
    );

  return jsonb_build_object('recorded', true, 'status', v_status, 'week_key', v_key);
end;
$$;

create or replace function public.claim_weekly_report(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_key text;
  v_claimed text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a json object';
  end if;
  v_key := payload->>'week_key';
  if v_key is null or v_key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'week key is not valid';
  end if;

  perform pg_advisory_xact_lock(hashtext('career-compass-weekly-report'), hashtext(v_key));

  insert into public.weekly_report_sends (week_key, plan_sha256, status, error_note, updated_at)
  values (v_key, nullif(payload->>'plan_sha256', ''), 'sending', null, now())
  on conflict (week_key) do update
    set plan_sha256 = excluded.plan_sha256,
        status = 'sending',
        error_note = null,
        updated_at = now()
  where public.weekly_report_sends.status is distinct from 'sent'
    and (
      public.weekly_report_sends.status is distinct from 'sending'
      or public.weekly_report_sends.updated_at < now() - interval '15 minutes'
    )
  returning week_key into v_claimed;

  if v_claimed is null then
    return jsonb_build_object('claimed', false, 'status', 'skipped_duplicate', 'week_key', v_key);
  end if;
  return jsonb_build_object('claimed', true, 'status', 'sending', 'week_key', v_key);
end;
$$;

revoke all on function public.record_weekly_report(jsonb) from public, anon, authenticated;
revoke all on function public.claim_weekly_report(jsonb) from public, anon, authenticated;
grant execute on function public.record_weekly_report(jsonb) to postgres, service_role;
grant execute on function public.claim_weekly_report(jsonb) to postgres, service_role;
