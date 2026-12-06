const SENIOR_LEVELS = new Set(['senior', 'staff', 'principal', 'lead', 'manager']);
const WEEKLY_MISSION_LIMIT = 3;

function skillKey(name) {
  return String(name).toLowerCase().replace(/\s+/g, ' ').trim();
}

function exclusionReason(item) {
  if (!item || item.link_status !== 'matched') return 'not_matched';
  if (!item.personal_match) return 'no_personal_score';
  const seniority = item.analysis && item.analysis.seniority;
  const years = item.analysis && item.analysis.years_of_experience;
  if (seniority && seniority.status === 'stated' && SENIOR_LEVELS.has(seniority.value)) return 'senior_role';
  if (years && years.status === 'stated' && typeof years.minimum === 'number' && years.minimum >= 3) return 'minimum_years_at_least_3';
  const fit = item.general_early_career_fit && item.general_early_career_fit.value;
  if (fit === 'not_suitable') return 'not_suitable';
  if (fit !== 'suitable' && fit !== 'potentially_suitable') return 'fit_not_relevant';
  return null;
}

function jobRef(item) {
  return {
    source: item.source || null,
    external_id: item.external_id || null,
    title: item.title || null,
    company: item.company || null,
  };
}

function collectGaps(item) {
  const match = item.personal_match || {};
  return [
    ...(match.missing_required_skills || []).map((name) => ({ name, priority: 'required', weight: 3 })),
    ...(match.missing_unspecified_skills || []).map((name) => ({ name, priority: 'unspecified', weight: 2 })),
    ...(match.missing_preferred_skills || []).map((name) => ({ name, priority: 'preferred', weight: 1 })),
  ];
}

function missionText(skill, jobs, repeated) {
  const names = jobs.map((job) => [job.title, job.company].filter(Boolean).join(' של ')).join(', ');
  const source = repeated
    ? `הפער חזר ב-${jobs.length} משרות רלוונטיות: ${names}.`
    : `יש כרגע משרה רלוונטית אחת, ולכן זו אינה חזרה בין כמה משרות. המקור: ${names}.`;
  return `לתרגל ${skill} בשינוי קטן בפרויקט קיים. ${source}`;
}

function buildWeeklyPlan(items) {
  const relevant = [];
  const excluded = [];
  for (const item of items || []) {
    const reason = exclusionReason(item);
    if (reason) excluded.push({ ...jobRef(item), reason });
    else relevant.push(item);
  }

  const grouped = new Map();
  for (const item of relevant) {
    const seenInJob = new Set();
    for (const gap of collectGaps(item)) {
      const key = skillKey(gap.name);
      if (!key || seenInJob.has(key)) continue;
      seenInJob.add(key);
      const current = grouped.get(key) || {
        skill: gap.name,
        priority: gap.priority,
        weight: gap.weight,
        job_count: 0,
        jobs: [],
      };
      current.job_count += 1;
      current.jobs.push(jobRef(item));
      if (gap.weight > current.weight) {
        current.weight = gap.weight;
        current.priority = gap.priority;
        current.skill = gap.name;
      }
      grouped.set(key, current);
    }
  }

  const ranked = [...grouped.values()].sort((left, right) => {
    if (right.job_count !== left.job_count) return right.job_count - left.job_count;
    if (right.weight !== left.weight) return right.weight - left.weight;
    return skillKey(left.skill).localeCompare(skillKey(right.skill));
  });
  const repeatedOnly = relevant.length >= 2;
  const selected = ranked.filter((gap) => !repeatedOnly || gap.job_count >= 2);
  const heldBack = repeatedOnly ? ranked.filter((gap) => gap.job_count < 2) : [];
  const missions = selected.slice(0, WEEKLY_MISSION_LIMIT).map((gap) => ({
    skill: gap.skill,
    priority: gap.priority,
    job_count: gap.job_count,
    repeated: repeatedOnly && gap.job_count >= 2,
    jobs: gap.jobs,
    task_he: missionText(gap.skill, gap.jobs, repeatedOnly && gap.job_count >= 2),
  }));

  return {
    schema_version: '1',
    mission_limit: WEEKLY_MISSION_LIMIT,
    recurrence_available: repeatedOnly,
    relevant_jobs: relevant.map(jobRef),
    excluded_jobs: excluded,
    missions,
    deferred_gaps: selected.slice(WEEKLY_MISSION_LIMIT).map((gap) => gap.skill),
    seen_once: heldBack.map((gap) => gap.skill),
    ignored_inputs: ['experience_gaps', 'requirements_not_extracted', 'location', 'language', 'target_role'],
  };
}


const items = $input.all().map((item) => item.json);
return [{ json: buildWeeklyPlan(items) }];
