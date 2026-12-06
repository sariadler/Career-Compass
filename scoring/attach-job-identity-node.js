const WEIGHT = { required: 3, unspecified: 2, preferred: 1 };
const COMPONENT_MAX = { skills: 70, experience: 20, education: 10 };
const SENIOR_LEVELS = new Set(['senior', 'staff', 'principal', 'lead', 'manager']);
const CS_FIELDS = new Set(['computer science', 'software engineering', 'computer engineering']);
const EVIDENCE_RANK = { professional: 3, project: 2, stated_skill: 1 };

const SYNONYMS = {
  'c c++': ['c++', 'c'],
  'c/c++': ['c++', 'c'],
  'c++': ['c++'],
  c: ['c'],
  'c#': ['c#'],
  javascript: ['javascript'],
  js: ['javascript'],
  typescript: ['typescript'],
  ts: ['typescript'],
  'node js': ['node.js'],
  nodejs: ['node.js'],
  'node.js': ['node.js'],
  git: ['git'],
  github: ['github'],
  postgres: ['postgresql'],
  postgresql: ['postgresql'],
  mongo: ['mongodb'],
  mongodb: ['mongodb'],
  'mongodb atlas': ['mongodb'],
  rest: ['rest api'],
  'rest api': ['rest api'],
  'rest apis': ['rest api'],
  'pl pgsql': ['plpgsql'],
  plpgsql: ['plpgsql'],
  'object oriented programming': ['oop', 'java'],
  oop: ['oop'],
  'database development': ['sql', 'postgresql', 'mongodb'],
  java: ['java'],
  python: ['python'],
  sql: ['sql'],
  html: ['html'],
  css: ['css'],
  linux: ['linux'],
  docker: ['docker'],
  kafka: ['kafka'],
  fastapi: ['fastapi'],
  flask: ['flask'],
  supabase: ['supabase'],
  'azure devops': ['azure devops'],
  qt: ['qt'],
  claude: ['claude'],
  n8n: ['n8n'],
  'gemini api': ['gemini api'],
  gemini: ['gemini api'],
  'ai workflows': ['ai workflows'],
};

const UNCERTAIN_SKILLS = new Set(['ai tools', 'experience', 'communication']);

function normalizeText(value) {
  return String(value)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeName(value) {
  return String(value)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[./]/g, ' ')
    .replace(/[^a-z0-9+#\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formsOf(name) {
  const key = normalizeName(name);
  return new Set([key, ...(SYNONYMS[key] || [])]);
}

function editDistance(left, right) {
  if (left === right) return 0;
  if (!left || !right) return Number.POSITIVE_INFINITY;
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let corner = previous[0];
    previous[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const upper = previous[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      previous[j] = cost === 0 ? corner : Math.min(corner, upper, previous[j - 1]) + 1;
      corner = upper;
    }
  }
  return previous[right.length];
}

function validateAnalysis(analysis) {
  const errors = [];
  if (!analysis || analysis.schema_version !== '2' || !analysis.job_ref) {
    errors.push('schema');
    return errors;
  }
  checkStated(errors, 'seniority', analysis.seniority, analysis.seniority && analysis.seniority.value !== 'unknown');
  if (analysis.seniority && analysis.seniority.value === 'unknown' && analysis.seniority.status === 'stated') {
    errors.push('seniority_unknown_stated');
  }
  const years = analysis.years_of_experience;
  if (!years) errors.push('years_missing');
  else if (years.status === 'stated') {
    if (!years.evidence) errors.push('years_evidence');
    if (years.minimum === null && years.maximum === null) errors.push('years_value');
  } else if (years.status === 'not_stated') {
    if (years.evidence !== null || years.minimum !== null || years.maximum !== null) errors.push('years_not_stated');
  } else if (years.status === 'unclear') {
    if (!years.evidence || years.minimum !== null || years.maximum !== null) errors.push('years_unclear');
  } else errors.push('years_status');
  const education = analysis.education;
  if (!education) errors.push('education_missing');
  else if (education.status === 'stated' && !education.evidence) errors.push('education_evidence');
  else if (education.status === 'not_stated' && (education.evidence !== null || education.level !== null || (education.fields || []).length || education.equivalent_accepted)) {
    errors.push('education_not_stated');
  }
  const fit = analysis.early_career_fit;
  if (!fit || fit.basis !== 'job_text_only') errors.push('fit');
  else if (fit.status === 'stated' && !fit.evidence) errors.push('fit_evidence');
  else if (fit.status === 'not_stated' && fit.evidence !== null) errors.push('fit_not_stated');
  if (!Array.isArray(analysis.skills)) errors.push('skills');
  else {
    for (const skill of analysis.skills) {
      if (!skill.name || !skill.evidence || !WEIGHT[skill.priority]) errors.push('skill_item');
    }
  }
  return errors;
}

function checkStated(errors, label, field, hasValue) {
  if (!field || !field.status) {
    errors.push(`${label}_missing`);
    return;
  }
  if (field.status === 'stated' && (!field.evidence || !hasValue)) errors.push(`${label}_stated`);
  if (field.status === 'not_stated' && field.evidence !== null) errors.push(`${label}_not_stated`);
  if (field.status === 'unclear' && !field.evidence) errors.push(`${label}_unclear`);
}

function attachOriginalJob(sourceJob, modelOutput) {
  const raw = modelOutput && modelOutput.schema_version
    ? modelOutput
    : modelOutput && modelOutput.output
      ? modelOutput.output
      : null;
  if (!sourceJob || !sourceJob.source || !sourceJob.external_id) {
    return {
      link_status: 'source_unpaired',
      link_note: 'deduplicated job item was not linked',
      external_id: null,
      source: null,
      title: null,
      company: null,
      apply_url: null,
      location: null,
      description: null,
      analysis: raw,
    };
  }
  return {
    link_status: 'matched',
    link_note: null,
    external_id: sourceJob.external_id,
    source: sourceJob.source,
    title: sourceJob.title ?? null,
    company: sourceJob.company ?? null,
    apply_url: sourceJob.apply_url ?? null,
    location: sourceJob.location ?? null,
    description: typeof sourceJob.description === 'string' ? sourceJob.description : null,
    is_remote: typeof sourceJob.is_remote === 'boolean' ? sourceJob.is_remote : null,
    posted_at: sourceJob.posted_at ?? null,
    analysis: raw,
  };
}

function linkAnalysis(jobs, payload) {
  const raw = payload && payload.schema_version ? payload : payload && payload.output ? payload.output : null;
  const ref = raw && raw.job_ref ? raw.job_ref : null;
  const externalId = ref ? ref.external_id : null;
  const source = ref ? ref.source : null;
  const echoedTitle = ref ? ref.title : null;
  let job = (jobs || []).find((item) => item.external_id === externalId && item.source === source);
  let linkNote = null;

  if (!job && echoedTitle) {
    const titleHits = (jobs || []).filter((item) => item.source === source && item.title === echoedTitle);
    if (titleHits.length === 1 && editDistance(titleHits[0].external_id, externalId) <= 1) {
      job = titleHits[0];
      linkNote = 'external_id differed by one character; the title matched one stored job';
    }
  }

  if (!raw || !ref || !job) {
    return {
      link_status: 'unmatched',
      link_note: null,
      external_id: externalId,
      source,
      title: null,
      company: null,
      apply_url: null,
      location: null,
      description: null,
      analysis: raw,
    };
  }

  return {
    link_status: job.title === echoedTitle ? 'matched' : 'conflict',
    link_note: job.title === echoedTitle ? linkNote : null,
    external_id: job.external_id,
    source: job.source,
    title: job.title,
    company: job.company,
    apply_url: job.apply_url,
    location: job.location ?? null,
    description: job.description ?? null,
    analysis: raw,
  };
}

function quoteFailures(analysis, description) {
  const haystack = normalizeText(description);
  const failures = [];
  const pairs = [
    ['seniority', analysis.seniority && analysis.seniority.evidence],
    ['years_of_experience', analysis.years_of_experience && analysis.years_of_experience.evidence],
    ['education', analysis.education && analysis.education.evidence],
    ['early_career_fit', analysis.early_career_fit && analysis.early_career_fit.evidence],
  ];
  for (const skill of analysis.skills || []) pairs.push([`skill:${skill.name}`, skill.evidence]);
  for (const [label, quote] of pairs) {
    if (quote && !haystack.includes(normalizeText(quote))) failures.push(label);
  }
  return failures;
}

function profileCatalog(profile) {
  const catalog = [];
  const add = (name, evidenceKind, source) => {
    catalog.push({ name, evidence_kind: evidenceKind, source });
  };
  for (const skill of profile.professional_skills || []) add(skill.name, 'professional', skill.source);
  for (const project of profile.projects || []) {
    for (const skill of project.skills || []) add(skill, 'project', project.name);
  }
  for (const skill of profile.stated_skills || []) add(skill, 'stated_skill', 'stated skill list');
  return catalog;
}

function bestProfileMatch(jobSkill, catalog) {
  let best = null;
  for (const entry of catalog) {
    const jobForms = formsOf(jobSkill);
    const profileForms = formsOf(entry.name);
    let matchType = null;
    if (normalizeName(jobSkill) === normalizeName(entry.name)) matchType = 'exact';
    else {
      for (const form of jobForms) {
        if (profileForms.has(form)) {
          matchType = 'synonym';
          break;
        }
      }
    }
    if (!matchType) continue;
    const rank = EVIDENCE_RANK[entry.evidence_kind] || 0;
    if (!best || rank > best.rank) {
      best = { ...entry, match_type: matchType, rank };
    }
  }
  return best;
}

function dedupeSkills(skills) {
  const byName = new Map();
  for (const skill of skills) {
    const key = normalizeName(skill.name);
    const current = byName.get(key);
    if (!current || WEIGHT[skill.priority] > WEIGHT[current.priority]) byName.set(key, skill);
  }
  return [...byName.values()];
}

function educationDecision(analysis, profile) {
  const education = analysis.education;
  const evidence = education.evidence || '';
  const phrase = /related field|or equivalent|equivalent work experience/i.test(evidence);
  const equivalent = education.equivalent_accepted === true || phrase;
  const fields = (education.fields || []).map((field) => field.toLowerCase().trim());
  const ownField = profile.education && profile.education.field ? profile.education.field.toLowerCase() : '';
  const fieldMatch = fields.some((field) => CS_FIELDS.has(field) && ownField === 'computer science');
  const level = (education.level || '').toLowerCase();
  const higherDegree = ['master', 'msc', 'm.sc', 'phd', 'doctorate'].includes(level);
  let points = 0;
  let rule = 'education_not_matched';
  if (fieldMatch && !higherDegree) {
    points = COMPONENT_MAX.education;
    rule = 'computer_science_degree_matches_named_field';
  } else if (fieldMatch && higherDegree && equivalent) {
    points = COMPONENT_MAX.education;
    rule = 'higher_degree_accepts_equivalent';
  } else if (!fieldMatch && equivalent && ownField === 'computer science' && !higherDegree) {
    points = COMPONENT_MAX.education;
    rule = 'equivalent_field_accepted';
  }
  return {
    max: COMPONENT_MAX.education,
    points,
    rule,
    correction: phrase && education.equivalent_accepted === false
      ? 'evidence mentions a related field or equivalent, while equivalent_accepted is false'
      : null,
  };
}

function experienceDecision(analysis, profile) {
  const years = analysis.years_of_experience;
  const seniority = analysis.seniority;
  const gaps = [];
  const minimum = years.status === 'stated' ? years.minimum : null;
  const seniorStated = seniority && seniority.status === 'stated' && SENIOR_LEVELS.has(seniority.value);
  const employmentAnswer = profile.software_developer_employment;
  const employmentText = employmentAnswer === false
    ? 'בפרופיל צוין שאין ניסיון תעסוקתי כמפתחת תוכנה'
    : employmentAnswer === true
      ? 'בפרופיל צוין ניסיון תעסוקתי כמפתחת תוכנה'
      : 'בפרופיל לא צוין אם יש ניסיון תעסוקתי כמפתחת תוכנה';
  const hasProjects = Array.isArray(profile.projects) && profile.projects.length > 0;
  if (years.status === 'unclear') {
    return {
      included: false,
      max: 0,
      points: 0,
      rule: 'years_unclear',
      gaps,
      uncertain: years.evidence,
    };
  }
  if (years.status !== 'stated' && !seniorStated) {
    return { included: false, max: 0, points: 0, rule: 'years_not_stated', gaps, uncertain: null };
  }
  if (seniorStated) {
    gaps.push({
      type: 'seniority',
      stated: seniority.value,
      explanation_he: `המשרה מגדירה רמת בכירות בכירה. ${employmentText}. זה פער, והמשרה לא נמחקת מהרשימה.`,
    });
  }
  if (typeof minimum === 'number' && minimum >= 3) {
    gaps.push({
      type: 'years',
      minimum,
      explanation_he: `המשרה דורשת לפחות ${minimum} שנות ניסיון. ${employmentText}. זה פער ניסיון, והמשרה לא נמחקת.`,
    });
    return { included: true, max: COMPONENT_MAX.experience, points: 0, rule: 'minimum_three_or_more', gaps, uncertain: null };
  }
  if (typeof minimum === 'number' && (minimum === 1 || minimum === 2)) {
    gaps.push({
      type: 'years_review',
      minimum,
      explanation_he: hasProjects
        ? `המשרה דורשת ${minimum} שנות ניסיון. ${employmentText}, ויש ניסיון פרויקטים. המשרה נשארת לבדיקה ולא נפסלת אוטומטית.`
        : `המשרה דורשת ${minimum} שנות ניסיון. ${employmentText}. המשרה נשארת לבדיקה ולא נפסלת אוטומטית.`,
    });
    return {
      included: true,
      max: COMPONENT_MAX.experience,
      points: seniorStated ? 0 : 10,
      rule: seniorStated ? 'seniority_and_short_experience' : 'one_or_two_years_not_rejected',
      gaps,
      uncertain: null,
    };
  }
  if (typeof minimum === 'number' && minimum === 0 && !seniorStated) {
    return { included: true, max: COMPONENT_MAX.experience, points: 20, rule: 'zero_professional_years_allowed', gaps, uncertain: null };
  }
  if (seniorStated) {
    return { included: true, max: COMPONENT_MAX.experience, points: 0, rule: 'seniority_without_year_count', gaps, uncertain: null };
  }
  return { included: false, max: 0, points: 0, rule: 'years_not_usable', gaps, uncertain: years.evidence || null };
}

function resolveProfile(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  if (payload.profile && typeof payload.profile === 'object' && !Array.isArray(payload.profile)) return payload.profile;
  if (payload.schema_version || payload.education || payload.stated_skills || payload.projects) return payload;
  return null;
}

function analysisForOutput(analysis) {
  if (!analysis || !Array.isArray(analysis.skills)) return analysis || null;
  return { ...analysis, skills: dedupeSkills(analysis.skills) };
}

function requirementsNotExtracted(description, skills) {
  const requirementsText = String(description).split(/equal opportunity|why us\?|who we are\?|instagram/i)[0];
  const covered = (skills || []).map((skill) => normalizeName(skill.name));
  const checks = [
    ['Python', /\bpython\b/i],
    ['Desktop applications', /desktop applications/i],
    ['PCB', /\bpcb\b/i],
    ['English communication', /communication skills in english|skills in english|hebrew and english/i],
    ['Hebrew communication', /hebrew and english|communication skills in hebrew/i],
  ];
  return checks
    .filter(([name, pattern]) => pattern.test(requirementsText))
    .filter(([name]) => !covered.some((skill) => skill.includes(normalizeName(name).split(' ')[0])))
    .map(([name]) => name);
}

function scorePersonalMatch(item, profile) {
  const analysis = analysisForOutput(item && item.analysis);
  const base = {
    link_status: item && item.link_status ? item.link_status : 'unmatched',
    link_note: item && item.link_note ? item.link_note : null,
    external_id: item && item.external_id ? item.external_id : null,
    source: item && item.source ? item.source : null,
    title: item && item.title ? item.title : null,
    company: item && item.company ? item.company : null,
    apply_url: item && item.apply_url ? item.apply_url : null,
    general_early_career_fit: analysis ? analysis.early_career_fit : null,
    general_fit_quote_verified: false,
    requirements_not_extracted: [],
    personal_match: null,
    personal_match_reason: null,
    quote_failures: [],
    analysis,
  };
  const resolvedProfile = resolveProfile(profile);
  if (!item || item.link_status === 'analysis_failed') return { ...base, personal_match_reason: 'analysis_failed' };
  if (item.link_status === 'unmatched') return { ...base, personal_match_reason: 'unmatched' };
  if (item.link_status === 'conflict') return { ...base, personal_match_reason: 'conflict' };
  if (item.link_status !== 'matched') return { ...base, personal_match_reason: 'unmatched' };
  const errors = validateAnalysis(analysis);
  if (errors.length) return { ...base, personal_match_reason: 'invalid_analysis', validation_errors: errors };
  if (typeof item.description === 'string' && item.description.trim()) {
    const failures = quoteFailures(analysis, item.description);
    const fitQuote = analysis.early_career_fit && analysis.early_career_fit.evidence;
    base.general_fit_quote_verified = Boolean(fitQuote && !failures.includes('early_career_fit'));
    base.quote_failures = failures;
    base.requirements_not_extracted = requirementsNotExtracted(item.description, analysis.skills);
  }
  if (!resolvedProfile) return { ...base, personal_match_reason: 'profile_not_loaded' };
  if (typeof item.description !== 'string' || !item.description.trim()) {
    return { ...base, personal_match_reason: 'quote_check_not_completed' };
  }
  if (base.quote_failures.length) return { ...base, personal_match_reason: 'evidence_not_in_description' };
  if (!analysis.skills.length) return { ...base, personal_match_reason: 'skills_not_extracted' };

  const catalog = profileCatalog(resolvedProfile);
  const skills = dedupeSkills(item.analysis.skills);
  const matched = [];
  const missingRequired = [];
  const missingPreferred = [];
  const missingUnspecified = [];
  const uncertain = [];
  let earnedWeight = 0;
  let possibleWeight = 0;

  for (const skill of skills) {
    if (UNCERTAIN_SKILLS.has(normalizeName(skill.name))) {
      uncertain.push({ name: skill.name, priority: skill.priority, evidence: skill.evidence, reason: 'generic_requirement' });
      continue;
    }
    const weight = WEIGHT[skill.priority];
    possibleWeight += weight;
    const found = bestProfileMatch(skill.name, catalog);
    if (found) {
      earnedWeight += weight;
      matched.push({
        name: skill.name,
        priority: skill.priority,
        evidence_kind: found.evidence_kind,
        match_type: found.match_type,
        profile_skill: found.name,
        source: found.source,
      });
    } else if (skill.priority === 'required') missingRequired.push(skill.name);
    else if (skill.priority === 'preferred') missingPreferred.push(skill.name);
    else missingUnspecified.push(skill.name);
  }

  const experience = experienceDecision(analysis, resolvedProfile);
  const education = educationDecision(analysis, resolvedProfile);
  if (experience.uncertain) {
    uncertain.push({ name: 'years_of_experience', evidence: experience.uncertain, reason: experience.rule });
  }
  const skillPoints = possibleWeight === 0 ? 0 : (COMPONENT_MAX.skills * earnedWeight) / possibleWeight;
  const earned = skillPoints + experience.points + education.points;
  const possible = (possibleWeight === 0 ? 0 : COMPONENT_MAX.skills) + experience.max + education.max;
  if (possible === 0) return { ...base, personal_match_reason: 'insufficient_requirements' };

  return {
    ...base,
    personal_match_reason: null,
    personal_match: {
      score: Math.round((100 * earned) / possible),
      rejected: false,
      formula: '100 * (skill_points + experience_points + education_points) / (skill_max + experience_max + education_max)',
      not_evaluated: ['location', 'language', 'target_role'],
      separate_from_general_fit: true,
      components: {
        skills: {
          max: possibleWeight === 0 ? 0 : COMPONENT_MAX.skills,
          points: Math.round(skillPoints * 100) / 100,
          earned_weight: earnedWeight,
          possible_weight: possibleWeight,
        },
        experience: {
          max: experience.max,
          points: experience.points,
          rule: experience.rule,
        },
        education: {
          max: education.max,
          points: education.points,
          rule: education.rule,
          correction: education.correction,
        },
      },
      matched_skills: matched,
      missing_required_skills: missingRequired,
      missing_preferred_skills: missingPreferred,
      missing_unspecified_skills: missingUnspecified,
      experience_gaps: experience.gaps,
      uncertain_requirements: uncertain,
    },
  };
}


let sourceJob = null;
try {
  sourceJob = $('Deduplicate Jobs').item.json;
} catch (error) {
  sourceJob = null;
}
return { json: attachOriginalJob(sourceJob, $json) };
