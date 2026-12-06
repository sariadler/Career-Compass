-- Allows an explicit unknown answer for software employment.
-- true and false stay booleans. null is an answer, not a missing false.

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
  if not (v_body ? 'software_developer_employment')
     or jsonb_typeof(v_body->'software_developer_employment') not in ('boolean', 'null') then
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
