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

function buildWeeklySavePayload(plan) {
  const planBody = {
    missions: plan && plan.missions ? plan.missions : [],
    practice_task: plan && plan.practice_task ? plan.practice_task : null,
    learning_time_budget: plan && plan.learning_time_budget ? plan.learning_time_budget : null,
    deferred_gaps: plan && Array.isArray(plan.deferred_gaps) ? plan.deferred_gaps : [],
    career_roi: plan && plan.career_roi ? plan.career_roi : null,
    relevant_jobs: plan && plan.relevant_jobs ? plan.relevant_jobs : [],
    excluded_jobs: plan && plan.excluded_jobs ? plan.excluded_jobs : [],
    recurrence_available: !!(plan && plan.recurrence_available),
  };
  return {
    payload: {
      jobs: [],
      results: [],
      learning_plan: { ...planBody, plan_sha256: sha256(planBody) },
    },
  };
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
  if (!item.personal_match || typeof item.personal_match !== 'object') return 'no_personal_score';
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

function restoreJobItems(items) {
  return (items || []).map((item, index) => ({
    json: item && item.json ? item.json : item,
    pairedItem: {
      item: index,
      sourceOverwrite: {
        previousNode: 'Deduplicate Jobs',
        previousNodeOutput: 0,
        previousNodeRun: 0,
      },
    },
  }));
}

function emptyStore() {
  return {
    jobs: new Map(),
    descriptions: new Set(),
    analyses: new Set(),
    scores: new Set(),
    gaps: new Set(),
    plans: new Set(),
    planLinks: new Set(),
  };
}

function applyPersistence(store, payload) {
  const counts = {
    jobs_inserted: 0,
    jobs_existing: 0,
    descriptions_inserted: 0,
    analyses_inserted: 0,
    analyses_existing: 0,
    scores_inserted: 0,
    scores_existing: 0,
    gaps_inserted: 0,
    plans_inserted: 0,
    plans_existing: 0,
    plan_links_inserted: 0,
    plan_links_skipped: 0,
  };
  const jobIds = new Map();
  for (const key of store.jobs.keys()) jobIds.set(key, key);
  for (const job of payload.jobs || []) {
    if (!job.source || !job.external_id) throw new Error('job source and external_id are required');
    const key = jobKey(job.source, job.external_id);
    if (store.jobs.has(key)) {
      counts.jobs_existing += 1;
      store.jobs.get(key).last_seen_at = 'updated';
    } else {
      counts.jobs_inserted += 1;
      store.jobs.set(key, { ...job, id: key });
    }
    jobIds.set(key, key);
    if (job.description_sha256) {
      const descriptionKey = `${key}\n${job.description_sha256}`;
      if (!store.descriptions.has(descriptionKey)) {
        store.descriptions.add(descriptionKey);
        counts.descriptions_inserted += 1;
      }
    }
  }
  for (const result of payload.results || []) {
    if (!result.source || !result.external_id) throw new Error('result source and external_id are required');
    const key = jobKey(result.source, result.external_id);
    const analysisKey = `${key}\n${result.description_sha256 || ''}\n${result.analysis_sha256}`;
    if (store.analyses.has(analysisKey)) counts.analyses_existing += 1;
    else {
      store.analyses.add(analysisKey);
      counts.analyses_inserted += 1;
    }
    const scoreKey = `${analysisKey}\n${result.score_sha256}`;
    if (store.scores.has(scoreKey)) counts.scores_existing += 1;
    else {
      store.scores.add(scoreKey);
      counts.scores_inserted += 1;
      for (const gap of result.skill_gaps || []) {
        const gapKey = `${scoreKey}\n${gap.priority}\n${gap.skill_name}`;
        if (!store.gaps.has(gapKey)) {
          store.gaps.add(gapKey);
          counts.gaps_inserted += 1;
        }
      }
    }
  }
  const plan = payload.learning_plan;
  if (plan && plan.plan_sha256) {
    if (store.plans.has(plan.plan_sha256)) counts.plans_existing += 1;
    else {
      store.plans.add(plan.plan_sha256);
      counts.plans_inserted += 1;
    }
    const links = [
      ...(plan.relevant_jobs || []).map((job) => ({ job, relationship: 'relevant' })),
      ...(plan.excluded_jobs || []).map((job) => ({ job, relationship: 'excluded' })),
    ];
    for (const link of links) {
      if (!link.job.source || !link.job.external_id) {
        counts.plan_links_skipped += 1;
        continue;
      }
      const key = jobKey(link.job.source, link.job.external_id);
      if (!jobIds.has(key)) {
        counts.plan_links_skipped += 1;
        continue;
      }
      const linkKey = `${plan.plan_sha256}\n${key}\n${link.relationship}`;
      if (!store.planLinks.has(linkKey)) {
        store.planLinks.add(linkKey);
        counts.plan_links_inserted += 1;
      }
    }
  }
  return counts;
}

module.exports = {
  applyPersistence,
  buildAnalysisSavePayload,
  buildDailyPersistencePayload,
  buildJobSavePayload,
  buildWeeklySavePayload,
  buildPersistencePayload,
  emptyStore,
  restoreJobItems,
  sha256,
};
