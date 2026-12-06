const crypto = require('crypto');

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

function sha256(value) {
  return crypto.createHash('sha256').update(stable(value)).digest('hex');
}

function jobKey(source, externalId) {
  return `${source || ''}\n${externalId || ''}`;
}

function gapsFromMatch(match) {
  if (!match) return [];
  return [
    ...(match.missing_required_skills || []).map((skill) => ({ skill_name: skill, priority: 'required' })),
    ...(match.missing_unspecified_skills || []).map((skill) => ({ skill_name: skill, priority: 'unspecified' })),
    ...(match.missing_preferred_skills || []).map((skill) => ({ skill_name: skill, priority: 'preferred' })),
  ];
}

function buildPersistencePayload({ scoredItems, attachedItems, learningPlan }) {
  const attached = new Map();
  for (const item of attachedItems || []) {
    if (item && item.external_id) attached.set(jobKey(item.source, item.external_id), item);
  }

  const jobs = [];
  const seenJobs = new Set();
  const results = [];
  for (const item of scoredItems || []) {
    if (!item || !item.source || !item.external_id) continue;
    const key = jobKey(item.source, item.external_id);
    const sourceJob = attached.get(key) || {};
    const description = typeof sourceJob.description === 'string' ? sourceJob.description : null;
    if (!seenJobs.has(key)) {
      seenJobs.add(key);
      jobs.push({
        source: item.source,
        external_id: item.external_id,
        title: sourceJob.title || item.title || null,
        company: sourceJob.company || item.company || null,
        location: sourceJob.location || null,
        apply_url: sourceJob.apply_url || item.apply_url || null,
        is_remote: typeof sourceJob.is_remote === 'boolean' ? sourceJob.is_remote : null,
        posted_at: sourceJob.posted_at || null,
        description,
        description_sha256: description ? sha256(description) : null,
      });
    }
    const analysis = item.analysis || null;
    results.push({
      source: item.source,
      external_id: item.external_id,
      description_sha256: description ? sha256(description) : null,
      link_status: item.link_status || null,
      link_note: item.link_note || null,
      analysis,
      analysis_sha256: sha256(analysis),
      general_early_career_fit: item.general_early_career_fit || null,
      general_fit_quote_verified: item.general_fit_quote_verified === true,
      quote_failures: item.quote_failures || [],
      requirements_not_extracted: item.requirements_not_extracted || [],
      personal_match: item.personal_match || null,
      personal_match_reason: item.personal_match_reason || null,
      skill_gaps: gapsFromMatch(item.personal_match),
      score_sha256: sha256({
        analysis,
        personal_match: item.personal_match || null,
        personal_match_reason: item.personal_match_reason || null,
        general_early_career_fit: item.general_early_career_fit || null,
        general_fit_quote_verified: item.general_fit_quote_verified === true,
      }),
    });
  }

  let plan = null;
  if (learningPlan && Array.isArray(learningPlan.missions)) {
    const planBody = {
      missions: learningPlan.missions,
      relevant_jobs: learningPlan.relevant_jobs || [],
      excluded_jobs: learningPlan.excluded_jobs || [],
      recurrence_available: learningPlan.recurrence_available === true,
    };
    plan = { ...planBody, plan_sha256: sha256(planBody) };
  }

  return { jobs, results, learning_plan: plan };
}

function buildDailyPersistencePayload({ scoredItems, attachedItems }) {
  return buildPersistencePayload({ scoredItems, attachedItems, learningPlan: null });
}

function jobRecord(item) {
  const description = typeof item.description === 'string' ? item.description : null;
  return {
    source: item.source,
    external_id: item.external_id,
    title: item.title || null,
    company: item.company || null,
    location: item.location || null,
    apply_url: item.apply_url || null,
    is_remote: typeof item.is_remote === 'boolean' ? item.is_remote : null,
    posted_at: item.posted_at || null,
    description,
    description_sha256: description ? sha256(description) : null,
  };
}

function buildJobSavePayload(dedupedJobs) {
  const jobs = [];
  const seen = new Set();
  const skipped = [];
  for (const item of dedupedJobs || []) {
    if (!item || !item.source || !item.external_id) {
      skipped.push({ source: item && item.source || null, external_id: item && item.external_id || null, reason: 'missing_identity' });
      continue;
    }
    const key = jobKey(item.source, item.external_id);
    if (seen.has(key)) continue;
    seen.add(key);
    jobs.push(jobRecord(item));
  }
  return { payload: { jobs, results: [], learning_plan: null }, skipped };
}

function savableReason(item) {
  if (!item || item.link_status !== 'matched') return 'not_matched';
  if (!item.source || !item.external_id) return 'missing_identity';
  if (!item.analysis || typeof item.analysis !== 'object') return 'invalid_analysis';
  return null;
}

function buildAnalysisSavePayload({ scoredItems, attachedItems }) {
  const attached = new Map();
  for (const item of attachedItems || []) {
    if (item && item.source && item.external_id) attached.set(jobKey(item.source, item.external_id), item);
  }
  const results = [];
  const notSaved = [];
  for (const item of scoredItems || []) {
    const reason = savableReason(item);
    if (reason) {
      notSaved.push({ source: item && item.source || null, external_id: item && item.external_id || null, reason });
      continue;
    }
    const sourceJob = attached.get(jobKey(item.source, item.external_id)) || {};
    const description = typeof sourceJob.description === 'string' ? sourceJob.description : null;
    if (!description) {
      notSaved.push({ source: item.source, external_id: item.external_id, reason: 'description_missing' });
      continue;
    }
    const analysis = item.analysis;
    results.push({
      source: item.source,
      external_id: item.external_id,
      description_sha256: sha256(description),
      link_status: item.link_status,
      link_note: item.link_note || null,
      analysis,
      analysis_sha256: sha256(analysis),
      general_early_career_fit: item.general_early_career_fit || null,
      general_fit_quote_verified: item.general_fit_quote_verified === true,
      quote_failures: item.quote_failures || [],
      requirements_not_extracted: item.requirements_not_extracted || [],
      personal_match: item.personal_match,
      personal_match_reason: item.personal_match_reason || null,
      skill_gaps: gapsFromMatch(item.personal_match),
      score_sha256: sha256({
        analysis,
        personal_match: item.personal_match,
        personal_match_reason: item.personal_match_reason || null,
        general_early_career_fit: item.general_early_career_fit || null,
        general_fit_quote_verified: item.general_fit_quote_verified === true,
      }),
    });
  }
  return { payload: { jobs: [], results, learning_plan: null }, not_saved: notSaved };
}

const scoredItems = $('Score Personal Match').all().map((item) => item.json);
const attachedItems = $('Attach Job Identity').all().map((item) => item.json);
return [{ json: buildAnalysisSavePayload({ scoredItems, attachedItems }) }];
