import { mergeHistory } from '../../../scoring/learning-growth.js'
import { readingFacts, ruleLabel } from '../model.js'

const EMPTY = {
  timezone: 'Asia/Jerusalem',
  jobs_last_seen_at: null,
  counts: { jobs: 0, analysis_versions: 0, stored_plans: 0 },
  learning_preferences: { weekly_hours: null, updated_at: null, report_email: '' },
  profile: null,
  weekly_plan: null,
  jobs: [],
  methodology_notes_he: [],
  learning_history: { skills: [], practices: [] },
}

function text(value) {
  return String(value || '').trim()
}

function skillName(item) {
  if (typeof item === 'string') return text(item)
  return text(item?.name || item?.skill)
}

function gapSentence(gap) {
  if (typeof gap === 'string') return gap
  if (gap?.explanation_he) return gap.explanation_he
  if (gap?.type === 'years' && gap.minimum != null) return `מינימום ${gap.minimum} שנים`
  if (gap?.stated) return `בכירות שנרשמה: ${gap.stated}`
  return ''
}

function uncertainLabel(item) {
  if (typeof item === 'string') return item
  const name = item?.name === 'years_of_experience' ? 'שנות ניסיון' : text(item?.name)
  const reason = item?.reason ? ruleLabel(item.reason) : ''
  return [name, reason].filter(Boolean).join(' · ')
}

function extractedLabel(item) {
  if (typeof item === 'string') return item
  return text(item?.name || item?.skill)
}

function normalizeJob(job) {
  const match = job?.personal_match && typeof job.personal_match === 'object' ? job.personal_match : null
  const score = match && Number.isFinite(Number(match.score)) ? Number(match.score) : null
  return {
    source: job?.source || '',
    external_id: job?.external_id || '',
    title: job?.title || '',
    company: job?.company || '',
    location: job?.location || null,
    is_remote: job?.is_remote === true ? true : job?.is_remote === false ? false : null,
    apply_url: job?.apply_url || '',
    posted_at: job?.posted_at || null,
    last_seen_at: job?.last_seen_at || null,
    quote: job?.fit?.evidence || '',
    fit: {
      value: job?.fit?.value || '',
      evidence: job?.fit?.evidence || '',
    },
    skills: (job?.skills || []).map((item) => ({ name: skillName(item), priority: item?.priority || null })).filter((item) => item.name),
    gaps: (job?.gaps || []).map((item) => {
      const name = skillName(item)
      return { name, skill: name, priority: item?.priority || null }
    }).filter((item) => item.name),
    personal_match: match ? {
      score,
      components: match.components || null,
      matched_skills: (match.matched_skills || []).map((item) => ({
        name: skillName(item),
        evidence_kind: item.evidence_kind || '',
        source: item.source || '',
      })).filter((item) => item.name),
      experience_gaps: (match.experience_gaps || []).map(gapSentence).filter(Boolean),
      uncertain_requirements: (match.uncertain_requirements || []).map(uncertainLabel).filter(Boolean),
      not_evaluated: Array.isArray(match.not_evaluated) ? match.not_evaluated.map((item) => text(item)).filter(Boolean) : [],
    } : null,
    requirements_not_extracted: (job?.requirements_not_extracted || []).map(extractedLabel).filter(Boolean),
  }
}

function normalizeProject(project) {
  const sources = Array.isArray(project?.sources) && project.sources.length
    ? project.sources
    : project?.source ? [project.source] : []
  return {
    name: project?.name || '',
    skills: (project?.skills || []).map(skillName).filter(Boolean),
    source: project?.source || sources[0] || '',
    sources,
  }
}

function normalizeProfile(profile) {
  if (!profile?.body) return null
  const body = profile.body
  return {
    version_number: profile.version_number,
    approved_at: profile.approved_at || null,
    sources: profile.sources || [],
    body: {
      education: {
        credential: body.education?.credential || '',
        field: body.education?.field || '',
        institution: body.education?.institution || '',
      },
      software_developer_employment: body.software_developer_employment === true
        ? true
        : body.software_developer_employment === false
          ? false
          : null,
      professional_skills: (body.professional_skills || []).map(skillName).filter(Boolean),
      stated_skills: (body.stated_skills || []).map(skillName).filter(Boolean),
      projects: (body.projects || []).map(normalizeProject).filter((item) => item.name),
      preferences: {
        roles: body.preferences?.roles || [],
        area: body.preferences?.area === 'center' ? 'center' : 'israel',
        remote: body.preferences?.remote || 'preferred',
      },
    },
    rawBody: body,
  }
}

function scheduleReason(item) {
  if (item.reason === 'over_budget') {
    return item.estimate_hours == null
      ? 'ההערכה לא נכנסת בתקציב השעות.'
      : `הערכה של ${item.estimate_hours} שעות, והיא לא נכנסת בתקציב. זו הנחה, לא מדידה.`
  }
  if (item.reason === 'no_time_estimate') return 'אין מספיק מידע להערכת זמן, אז הכישור לא נכנס כאילו הוא מתאים.'
  if (item.reason === 'practice_already_completed') return 'התרגול הקודם סומן כבוצע. הכישור נשאר פער, בלי שינוי בציון ההתאמה.'
  return 'נשאר מחוץ לשלושת הכישורים של השבוע.'
}

function skippedSkills(plan) {
  const listed = plan?.learning_time_budget?.not_scheduled || []
  const seen = new Set(listed.map((item) => skillName(item.skill || item).toLowerCase()))
  const overflow = (plan?.deferred_gaps || [])
    .filter((name) => !seen.has(skillName(name).toLowerCase()))
    .map((name) => ({ skill: skillName(name), reason: 'mission_limit' }))
  return [...listed, ...overflow].map((item) => ({
    skill: skillName(item.skill || item),
    reason_he: item.reason_he || scheduleReason(item),
  })).filter((item) => item.skill)
}

function normalizeMission(mission, index) {
  const roi = mission?.career_roi || {}
  return {
    ...mission,
    skill: mission?.skill || '',
    priority: mission?.priority || null,
    job_count: mission?.job_count ?? roi.unique_relevant_jobs ?? null,
    task_he: mission?.task_he || '',
    career_roi: {
      score: roi.score ?? null,
      demand_score: roi.demand_score ?? roi.score ?? null,
      unique_relevant_jobs: roi.unique_relevant_jobs ?? null,
      requirement_weight: roi.requirement_weight ?? null,
      personal_rank: roi.personal_rank ?? index + 1,
      precision_note_he: roi.precision_note_he || '',
    },
    effort: {
      hours: mission?.effort?.hours ?? null,
      basis: mission?.effort?.basis || 'unknown',
    },
    learning_sources: mission?.learning_sources || [],
    resources: mission?.resources || [],
  }
}

function normalizePlan(plan) {
  if (!plan) return null
  const missions = (plan.missions || []).map(normalizeMission)
  const task = plan.practice_task
  const firstSkill = task?.skills?.find(Boolean) || missions[0]?.skill || ''
  const practice = task || firstSkill ? {
    skills: task?.skills?.filter(Boolean).length ? task.skills.filter(Boolean) : (firstSkill ? [firstSkill] : []),
    measurable_goal_he: task?.measurable_goal_he || '',
    steps_he: task?.steps_he || [],
    output_he: task?.output_he || '',
    success_criteria_he: task?.success_criteria_he || '',
    estimated_hours: task?.estimated_hours ?? null,
    note_he: task?.note_he || '',
  } : null
  return {
    ...plan,
    missions,
    practice_task: practice && practice.skills.length ? practice : null,
    learning_time_budget: {
      hours: plan.learning_time_budget?.hours ?? null,
      note_he: plan.learning_time_budget?.note_he || '',
      not_scheduled: plan.learning_time_budget?.not_scheduled || [],
    },
    skipped_skills: skippedSkills(plan),
    relevant_jobs: plan.relevant_jobs || [],
    excluded_jobs: plan.excluded_jobs || [],
    previous_practice_marked: missions.some((mission) => mission.practice_completed_before),
  }
}

export function normalizeDashboard(payload) {
  const jobs = (payload?.jobs || []).map(normalizeJob)
  const view = {
    counts: payload?.counts || { jobs: jobs.length, analysis_versions: 0, stored_plans: 0 },
    jobs,
  }
  return {
    ...EMPTY,
    timezone: payload?.timezone || 'Asia/Jerusalem',
    jobs_last_seen_at: payload?.jobs_last_seen_at || null,
    counts: view.counts,
    learning_preferences: {
      weekly_hours: payload?.learning_preferences?.weekly_hours ?? null,
      updated_at: payload?.learning_preferences?.updated_at || null,
      report_email: payload?.learning_preferences?.report_email || '',
    },
    profile: normalizeProfile(payload?.profile),
    weekly_plan: normalizePlan(payload?.weekly_plan),
    learning_history: withCurrentPractice(mergeHistory(payload?.learning_history), payload?.weekly_plan),
    jobs,
    methodology_notes_he: readingFacts(view),
  }
}

function withCurrentPractice(history, plan) {
  const skill = plan?.practice_task?.skills?.find(Boolean)
  if (!plan?.practice_completed || !skill) return history
  if ((history.practices || []).some((item) => item.plan_sha256 && item.plan_sha256 === plan.plan_sha256)) return history
  return {
    ...history,
    practices: [{
      skill,
      completed_at: plan.practice_completed_at || null,
      goal: plan.practice_task?.measurable_goal_he || '',
      plan_sha256: plan.plan_sha256 || '',
      plan_created_at: plan.created_at || null,
    }, ...(history.practices || [])],
  }
}

export function skillList(items) {
  return (items || []).map(skillName).filter(Boolean)
}

export function mergeApprovedBody(edited, raw) {
  const previousSkills = raw?.professional_skills || []
  const previousProjects = raw?.projects || []
  return {
    ...(raw || {}),
    education: {
      ...(raw?.education || {}),
      credential: text(edited.education?.credential),
      field: text(edited.education?.field),
      institution: text(edited.education?.institution),
    },
    software_developer_employment: edited.software_developer_employment === true
      ? true
      : edited.software_developer_employment === false
        ? false
        : null,
    professional_skills: (edited.professional_skills || []).map((name) => {
      const found = previousSkills.find((item) => skillName(item).toLowerCase() === text(name).toLowerCase())
      if (found && typeof found === 'object') return { ...found, name: text(name) }
      return { name: text(name), source: 'profile' }
    }).filter((item) => item.name),
    stated_skills: (edited.stated_skills || []).map((item) => text(item)).filter(Boolean),
    projects: (edited.projects || []).map((project) => {
      const found = previousProjects.find((item) => text(item?.name).toLowerCase() === text(project.name).toLowerCase()) || {}
      const sources = project.sources?.length ? project.sources : found.sources || (project.source ? [project.source] : ['עדכון ידני'])
      return {
        ...found,
        name: text(project.name),
        skills: (project.skills || []).map((item) => text(item)).filter(Boolean),
        source: project.source || found.source || sources[0] || 'עדכון ידני',
        sources,
        evidence_kind: found.evidence_kind || 'practical',
      }
    }).filter((item) => item.name),
    preferences: edited.preferences,
    skill_evidence: raw?.skill_evidence || [],
    conflicts: [],
  }
}
