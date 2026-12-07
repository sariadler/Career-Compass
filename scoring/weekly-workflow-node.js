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

const SENIOR_LEVELS = new Set(['senior', 'staff', 'principal', 'lead', 'manager']);
const WEEKLY_MISSION_LIMIT = 3;

function skillKey(name) {
  return String(name).toLowerCase().replace(/\s+/g, ' ').trim();
}

function exclusionReason(item, targetRoles) {
  if (!item || item.link_status !== 'matched') return item && item.link_status ? item.link_status : 'not_matched';
  if (!item.personal_match) return 'no_personal_score';
  const seniority = item.analysis && item.analysis.seniority;
  const years = item.analysis && item.analysis.years_of_experience;
  if (seniority && seniority.status === 'stated' && SENIOR_LEVELS.has(seniority.value)) return 'senior_role';
  if (years && years.status === 'stated' && typeof years.minimum === 'number' && years.minimum >= 3) return 'minimum_years_at_least_3';
  const fit = item.general_early_career_fit && item.general_early_career_fit.value;
  if (fit === 'not_suitable') return 'not_suitable';
  if (fit !== 'suitable' && fit !== 'potentially_suitable') return 'fit_not_relevant';
  if (Array.isArray(targetRoles) && !matchesTargetRole(item.title, targetRoles)) return 'outside_target_roles';
  return null;
}

function matchesTargetRole(title, targetRoles) {
  const text = String(title || '').toLowerCase();
  if (/\b(developer|engineer|backend|python|software|automation|solutions)\b/.test(text)) return true;
  return (targetRoles || []).some((role) => {
    const tokens = String(role).toLowerCase().split(/[^a-z]+/).filter((token) => (
      token.length > 3 && !['junior', 'relevant', 'entry', 'level', 'software', 'engineering', 'roles', 'including', 'without', 'title'].includes(token)
    ));
    return tokens.some((token) => text.includes(token));
  });
}

function latestBy(rows, field) {
  return [...(rows || [])].sort((left, right) => {
    const byTime = String(right[field] || '').localeCompare(String(left[field] || ''));
    if (byTime !== 0) return byTime;
    return String(right.id || '').localeCompare(String(left.id || ''));
  })[0] || null;
}

function selectLatestMatch(job) {
  const identity = {
    source: job.source || null,
    external_id: job.external_id || null,
    title: job.title || null,
    company: job.company || null,
  };
  const latestDescription = latestBy(job.descriptions, 'first_seen_at');
  if (!latestDescription) {
    return { ...identity, link_status: 'description_missing', analysis: null, personal_match: null, general_early_career_fit: null };
  }
  const analysisRow = latestBy(
    (latestDescription.analyses || []).filter((row) => row && row.link_status === 'matched' && row.analysis && typeof row.analysis === 'object'),
    'created_at'
  );
  if (!analysisRow) {
    return { ...identity, link_status: 'latest_description_without_analysis', analysis: null, personal_match: null, general_early_career_fit: null };
  }
  const scoreRow = latestBy(
    (analysisRow.scores || []).filter((row) => (
      row && row.personal_match && typeof row.personal_match === 'object' && row.general_fit_quote_verified === true
    )),
    'created_at'
  );
  if (!scoreRow) {
    return { ...identity, link_status: 'latest_description_without_score', analysis: null, personal_match: null, general_early_career_fit: null };
  }
  return {
    ...identity,
    link_status: 'matched',
    analysis: analysisRow.analysis,
    personal_match: scoreRow.personal_match,
    general_early_career_fit: scoreRow.general_early_career_fit || null,
  };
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

const RESOURCE_CATALOG = {
  react: [{
    name: 'React Learn',
    kind: 'official_docs',
    url: 'https://react.dev/learn',
    why_he: 'התיעוד הרשמי לצעדים הראשונים ב-React.',
  }],
  typescript: [{
    name: 'TypeScript Documentation',
    kind: 'official_docs',
    url: 'https://www.typescriptlang.org/docs/',
    why_he: 'התיעוד הרשמי של TypeScript.',
  }],
  figma: [{
    name: 'Figma Help: Get started',
    kind: 'official_docs',
    url: 'https://help.figma.com/hc/en-us/categories/360002042553-Get-started',
    why_he: 'מרכז ההתחלה הרשמי של Figma.',
  }],
  'github copilot': [{
    name: 'GitHub Copilot quickstart',
    kind: 'official_docs',
    url: 'https://docs.github.com/en/copilot/get-started/quickstart-for-using-github-copilot-on-github-com',
    why_he: 'מדריך ההתחלה הרשמי של GitHub Copilot ב-GitHub.com.',
  }],
  storybook: [{
    name: 'Storybook docs',
    kind: 'official_docs',
    url: 'https://storybook.js.org/docs',
    why_he: 'התיעוד הרשמי של Storybook.',
  }],
};

const FIRST_EXERCISE_HOURS = {
  figma: 3,
  react: 4,
  storybook: 3,
  typescript: 4,
  'github copilot': 2,
};

function readBudget(options) {
  if (!options || !Object.prototype.hasOwnProperty.call(options, 'weeklyHours') || options.weeklyHours == null || options.weeklyHours === '') {
    return { hours: null, set: false };
  }
  const hours = Number(options.weeklyHours);
  if (!Number.isInteger(hours) || hours < 0 || hours > 40) return { hours: null, set: false };
  return { hours, set: true };
}

function completedSet(options) {
  const names = options && Array.isArray(options.completedSkills) ? options.completedSkills : [];
  const fromStatus = options && Array.isArray(options.skillStatuses)
    ? options.skillStatuses.filter((row) => row && row.status === 'completed').map((row) => row.skill)
    : [];
  return new Set([...names, ...fromStatus].map((name) => skillKey(name)).filter(Boolean));
}

function effortFor(skill) {
  const key = skillKey(skill);
  if (!Object.prototype.hasOwnProperty.call(FIRST_EXERCISE_HOURS, key)) {
    return { hours: null, measured: false, basis: 'unavailable' };
  }
  return { hours: FIRST_EXERCISE_HOURS[key], measured: false, basis: 'first_exercise_assumption' };
}

function resourcesFor(skill) {
  const rows = RESOURCE_CATALOG[skillKey(skill)] || [];
  return rows.map((row) => ({ ...row, verified: true }));
}

function scheduleNote(gap, reason, effort) {
  return {
    skill: gap.skill,
    reason,
    estimate_hours: effort.hours,
    estimate_basis: effort.basis,
  };
}

function otherSkillsClause(names) {
  const rest = names.slice(1);
  if (!rest.length) return '';
  const list = rest.length === 1 ? rest[0] : `${rest.slice(0, -1).join(', ')} ו-${rest[rest.length - 1]}`;
  return ` במסלול השבוע נבחרו גם ${list}. המשימה עצמה מתמקדת ב-${names[0]}, כדי שיהיה תוצר אחד שאפשר לסיים.`;
}

function practiceCopy(skill, names) {
  const key = skillKey(skill);
  const tail = otherSkillsClause(names);
  if (key === 'figma') {
    return {
      goal: `לבנות ב-Figma קומפוננטה לשימוש חוזר ומסך אחד שעונה על צורך קיים בפרויקט.${tail}`,
      steps: [
        'לבחור צורך אחד שכבר קיים בפרויקט, לפי דרישה שמופיעה במשרה.',
        'ליצור קומפוננטה לשימוש חוזר שעונה על הצורך.',
        'לסדר את הקומפוננטה עם Auto Layout.',
        'להרכיב מהקומפוננטה מסך אחד בתוך הפרויקט.',
      ],
      output: 'קומפוננטה לשימוש חוזר ומסך אחד בפרויקט הקיים.',
      success: 'אפשר לשכפל את הקומפוננטה, Auto Layout פעיל בה, והמסך משתמש בה ועונה על הצורך שנבחר. פתיחה מחדש של הקובץ לבדה אינה הצלחה.',
    };
  }
  if (key === 'storybook') {
    return {
      goal: `להוסיף story אחת ב-Storybook בתוך פרויקט קיים, ולהריץ אותה פעם אחת בלי שגיאה.${tail}`,
      steps: [
        'בפרויקט קיים, להוסיף story אחת לקומפוננטה שקשורה לדרישה מהמשרה.',
        'להריץ את Storybook פעם אחת.',
        'לבדוק שה-story נפתחת.',
      ],
      output: 'story אחת בפרויקט הקיים.',
      success: 'Storybook רץ, וה-story נפתחת בלי שגיאה.',
    };
  }
  if (key === 'github copilot') {
    return {
      goal: `לבקש מ-GitHub Copilot שינוי אחד בפרויקט קיים, לקרוא אותו, ולשמור רק שינוי שאפשר להסביר.${tail}`,
      steps: [
        'בפרויקט קיים, לבקש מ-GitHub Copilot שינוי אחד ממוקד שקשור לדרישה מהמשרה.',
        'לקרוא את ההצעה לפני שמירה.',
        'לשמור רק שינוי שאפשר להסביר.',
      ],
      output: 'שינוי אחד שנשמר אחרי קריאה.',
      success: 'השינוי רץ פעם אחת בלי שגיאה, ואפשר להסביר מה הוא עושה.',
    };
  }
  if (key === 'react' || key === 'typescript') {
    return {
      goal: `להוסיף שימוש אחד ב-${skill} בפרויקט קיים, ולהריץ את השינוי פעם אחת בלי שגיאה.${tail}`,
      steps: [
        `בפרויקט קיים, להוסיף שימוש אחד ב-${skill} שקשור לדרישה מהמשרה.`,
        'להריץ את הפרויקט פעם אחת.',
        'לתקן רק אם הריצה נעצרת בשגיאה.',
      ],
      output: 'שינוי קוד קטן בפרויקט הקיים.',
      success: 'הריצה מסתיימת בלי שגיאה, והשימוש החדש נשאר בקוד.',
    };
  }
  return {
    goal: `להוסיף שימוש אחד ב-${skill} בפרויקט קיים, ולשמור תוצר שאפשר להצביע עליו.${tail}`,
    steps: [
      'לבחור דרישה אחת מהמשרה שקשורה לכישור.',
      'להוסיף שימוש אחד בפרויקט קיים.',
      'לבדוק שהשינוי נשמר.',
    ],
    output: 'שינוי שמור בפרויקט הקיים.',
    success: 'אפשר להצביע על השינוי השמור. אין כאן טענה שהשינוי רץ, כי אין מספיק מידע על סוג הכישור.',
  };
}

function compareGaps(left, right, budget, completed) {
  const leftDone = completed.has(skillKey(left.skill)) ? 1 : 0;
  const rightDone = completed.has(skillKey(right.skill)) ? 1 : 0;
  if (leftDone !== rightDone) return leftDone - rightDone;
  if (right.job_count !== left.job_count) return right.job_count - left.job_count;
  if (right.weight !== left.weight) return right.weight - left.weight;
  if (budget.set) {
    const leftHours = effortFor(left.skill).hours;
    const rightHours = effortFor(right.skill).hours;
    const leftKnown = typeof leftHours === 'number' ? 0 : 1;
    const rightKnown = typeof rightHours === 'number' ? 0 : 1;
    if (leftKnown !== rightKnown) return leftKnown - rightKnown;
    if (leftKnown === 0 && leftHours !== rightHours) return leftHours - rightHours;
  }
  return skillKey(left.skill).localeCompare(skillKey(right.skill));
}

function careerRoi(gap, effort, budget, rank, sampleSize) {
  const demand = gap.job_count * 10 + gap.weight;
  return {
    score: demand,
    demand_score: demand,
    basis: 'unique_relevant_jobs_then_requirement_weight',
    acceptance_probability: false,
    unique_relevant_jobs: gap.job_count,
    requirement_weight: gap.weight,
    evidence: 'no_profile_evidence',
    evidence_note_he: 'אין עדות בפרופיל. זה לא אומר שהכישור לא מוכר.',
    effort_hours: effort.hours,
    effort_measured: false,
    effort_basis: effort.basis,
    budget_hours: budget.hours,
    budget_applied: budget.set,
    personal_rank: rank,
    personal_rule: budget.set ? 'demand_then_lower_effort_when_tied_then_budget_fit' : 'demand_then_name',
    sample_size: sampleSize,
    precision_note_he: sampleSize < 3
      ? `הביקוש נספר ${sampleSize === 1 ? 'ממשרה רלוונטית אחת' : `מ-${sampleSize} משרות רלוונטיות`}. זה מספר שלם מהספירה, לא מדד שוק.`
      : null,
  };
}

function buildWeeklyPlan(items, options) {
  const targetRoles = options && Array.isArray(options.targetRoles) ? options.targetRoles : null;
  const relevant = [];
  const excluded = [];
  for (const item of items || []) {
    const reason = exclusionReason(item, targetRoles);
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
  const budget = readBudget(options);
  const completed = completedSet(options);
  const repeatedOnly = relevant.length >= 2;
  const selected = ranked.filter((gap) => !repeatedOnly || gap.job_count >= 2);
  const heldBack = repeatedOnly ? ranked.filter((gap) => gap.job_count < 2) : [];
  const ordered = [...selected].sort((left, right) => compareGaps(left, right, budget, completed));
  const chosen = [];
  const notScheduled = [];
  let usedHours = 0;
  if (!budget.set) {
    chosen.push(...ordered.slice(0, WEEKLY_MISSION_LIMIT));
    for (const gap of ordered.slice(WEEKLY_MISSION_LIMIT)) {
      notScheduled.push(scheduleNote(
        gap,
        completed.has(skillKey(gap.skill)) ? 'practice_already_completed' : 'mission_limit',
        effortFor(gap.skill),
      ));
    }
  } else {
    for (const gap of ordered) {
      const effort = effortFor(gap.skill);
      if (chosen.length >= WEEKLY_MISSION_LIMIT) {
        notScheduled.push(scheduleNote(gap, 'mission_limit', effort));
        continue;
      }
      if (effort.hours == null) {
        notScheduled.push(scheduleNote(gap, 'no_time_estimate', effort));
        continue;
      }
      if (usedHours + effort.hours > budget.hours) {
        notScheduled.push(scheduleNote(gap, 'over_budget', effort));
        continue;
      }
      usedHours += effort.hours;
      chosen.push(gap);
    }
  }
  const missions = chosen.map((gap, index) => {
    const effort = effortFor(gap.skill);
    const resources = resourcesFor(gap.skill);
    const practiced = completed.has(skillKey(gap.skill));
    return {
      skill: gap.skill,
      priority: gap.priority,
      job_count: gap.job_count,
      repeated: repeatedOnly && gap.job_count >= 2,
      jobs: gap.jobs,
      learning_sources: gap.jobs.map((job) => ({ ...job, kind: 'job_posting' })),
      resources,
      resource_status: resources.length ? 'verified' : 'none_verified',
      resource_note_he: resources.length ? null : 'לא נמצא מקור למידה מאומת לכישור הזה. לא נוסף קישור.',
      effort,
      practice_completed_before: practiced,
      career_roi: careerRoi(gap, effort, budget, index + 1, relevant.length),
      task_he: missionText(gap.skill, gap.jobs, repeatedOnly && gap.job_count >= 2),
    };
  });
  const practiceNames = missions.map((mission) => mission.skill);
  const leadEffort = missions[0] ? missions[0].effort : null;
  const practiceHours = leadEffort && typeof leadEffort.hours === 'number' ? leadEffort.hours : null;
  const copy = missions[0] ? practiceCopy(missions[0].skill, practiceNames) : null;
  const practicedLead = Boolean(missions[0] && missions[0].practice_completed_before);
  const practiceTask = copy ? {
    skills: practiceNames,
    existing_project: true,
    learning_sources: missions.flatMap((mission) => mission.learning_sources),
    measurable_goal_he: practicedLead
      ? `${copy.goal} התרגול הקודם בכישור הזה סומן כבוצע. זו לא עדות לשליטה, וציון ההתאמה לא משתנה.`
      : copy.goal,
    steps_he: copy.steps,
    output_he: copy.output,
    success_criteria_he: copy.success,
    task_he: missions[0].task_he,
    estimated_hours: practiceHours,
    estimate_basis: practiceHours == null ? 'unavailable' : 'first_exercise_assumption',
    measured: false,
    included_in_learning_hours: true,
    fits_budget: budget.set ? true : null,
    note_he: budget.set
      ? `זמן המשימה הוא הערכת התרגול של ${missions[0].skill} בלבד, והוא כלול בשעות הלמידה של הכישור. הוא לא נספר פעם נוספת. ההערכה אינה מדידה.`
      : 'לא הוגדר תקציב שעות, ולכן המשימה לא קוצרה לפי זמן. זמן המשימה הוא הערכת הכישור הראשון בלבד, והוא לא מתווסף שוב להערכות הכישורים האחרים.',
  } : null;

  return {
    schema_version: '2',
    mission_limit: WEEKLY_MISSION_LIMIT,
    recurrence_available: repeatedOnly,
    career_roi: {
      meaning: 'learning_priority',
      acceptance_probability: false,
      rule: 'unique_job_count_then_requirement_weight_then_name',
      budget_filter: budget.set ? 'all_relevant_skills_then_up_to_three_that_fit' : 'not_applied',
      factors_he: 'הביקוש הוא מספר המשרות הרלוונטיות הייחודיות כפול 10, ועוד משקל הדרישה. הוא לא משתנה בגלל מאמץ או תקציב. העדיפות האישית היא סדר בחירה: קודם כישור שהתרגול שלו עוד לא סומן, אחר כך ביקוש גבוה יותר, ובשוויון עם תקציב קודם הערכה קטנה יותר. אחר כך נכנסים עד שלושה כישורים שההערכה שלהם נשארת בתוך השעות. אין כאן חלוקה של ביקוש בשעות, כי זה מערבב יחידות. זה סדר למידה, לא סיכוי להתקבל.',
    },
    learning_time_budget: {
      practice_tasks: 1,
      skill_limit: WEEKLY_MISSION_LIMIT,
      hours: budget.set ? budget.hours : null,
      hours_source: budget.set ? 'user' : 'not_set',
      scheduled_hours: budget.set ? usedHours : null,
      note_he: budget.set
        ? `התקציב שנשמר הוא ${budget.hours} שעות. נבדקו כל הכישורים הרלוונטיים, ונכנסו עד שלושה שהערכת התרגול שלהם נשארת בתוך השעות. שעות המשימה המעשית כלולות בהערכת הכישור הראשון ולא נספרות שוב. ההערכות אינן מדידה.`
        : 'לא הוגדר תקציב שעות. המסלול לא מניח זמינות, ולא הוריד כישורים בגלל זמן.',
      not_scheduled: notScheduled,
    },
    relevant_jobs: relevant.map(jobRef),
    excluded_jobs: excluded,
    missions,
    practice_task: practiceTask,
    deferred_gaps: budget.set
      ? notScheduled.filter((item) => item.reason === 'mission_limit').map((item) => item.skill)
      : ordered.slice(WEEKLY_MISSION_LIMIT).map((gap) => gap.skill),
    seen_once: heldBack.map((gap) => gap.skill),
    ignored_inputs: ['experience_gaps', 'requirements_not_extracted', 'location', 'language', 'window_timestamps'],
  };
}


const rolesItem = $('Target Roles').first().json;
const targetRoles = rolesItem.target_roles;
if (!Array.isArray(targetRoles) || targetRoles.length === 0) {
  return [];
}
let packet = $('Read Week Matches').first().json.result || $('Read Week Matches').first().json;
if (typeof packet === 'string') packet = JSON.parse(packet);
const jobs = [...(packet.jobs || [])].sort((left, right) => {
  const source = String(left.source || '').localeCompare(String(right.source || ''));
  if (source !== 0) return source;
  return String(left.external_id || '').localeCompare(String(right.external_id || ''));
});
let weeklyHours = null;
let completedSkills = [];
try {
  let context = $('Read Learning Context').first().json.result || $('Read Learning Context').first().json;
  if (typeof context === 'string') context = JSON.parse(context);
  if (context && Object.prototype.hasOwnProperty.call(context, 'weekly_hours')) weeklyHours = context.weekly_hours;
  if (context && Array.isArray(context.completed_skills)) completedSkills = context.completed_skills;
  if (context && Array.isArray(context.skill_statuses)) {
    for (const row of context.skill_statuses) {
      if (row && row.status === 'completed' && row.skill) completedSkills.push(row.skill);
    }
  }
} catch (error) {
  weeklyHours = null;
  completedSkills = [];
}
const plan = buildWeeklyPlan(jobs, { targetRoles, weeklyHours, completedSkills });
const saved = buildWeeklySavePayload(plan);
return [{ json: { plan, payload: saved.payload, status: 'ready' } }];
