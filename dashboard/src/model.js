const WEIGHT = { required: 3, unspecified: 2, preferred: 1 }

const RULES = {
  years_unclear: 'שנות הניסיון אינן ברורות, והרכיב לא נכנס לציון.',
  years_not_stated: 'לא צוינו שנות ניסיון, והרכיב לא נכנס לציון.',
  minimum_three_or_more: 'נדרשות לפחות שלוש שנות ניסיון.',
  seniority_and_short_experience: 'צוינו בכירות וגם ניסיון קצר.',
  one_or_two_years_not_rejected: 'צוינו שנה או שנתיים, והמשרה לא נפסלה בגלל זה.',
  zero_professional_years_allowed: 'המודעה מאפשרת גם בלי ניסיון תעסוקתי.',
  seniority_without_year_count: 'צוינה בכירות בלי מספר שנים.',
  years_not_usable: 'שנות הניסיון לא ניתנות לשימוש בציון.',
  education_not_matched: 'ההשכלה השמורה לא העניקה נקודות.',
  computer_science_degree_matches_named_field: 'תואר במדעי המחשב תואם לתחום שנדרש.',
  higher_degree_accepts_equivalent: 'המודעה מקבלת שווה ערך גם לתואר גבוה.',
  equivalent_field_accepted: 'המודעה מקבלת תחום שווה ערך.',
  generic_requirement: 'זו דרישה כללית, בלי כישור שאפשר לבדוק.',
}

const NOT_EVALUATED = {
  location: 'מיקום',
  language: 'שפה',
  target_role: 'תפקיד יעד',
  role_type: 'סוג תפקיד',
}

export function skillKey(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function casingRank(name) {
  const letters = String(name || '').replace(/[^A-Za-z]/g, '')
  if (!letters) return 1
  const lower = letters === letters.toLowerCase()
  const upper = letters === letters.toUpperCase()
  if (!lower && !upper) return 3
  if (upper && letters.length <= 3) return 2
  return 1
}

function prettySkill(name) {
  return String(name || '').trim().split(/(\s+|[+/.#-])/).map((part) => {
    if (!/[A-Za-z]/.test(part)) return part
    if (part !== part.toLowerCase() && part !== part.toUpperCase()) return part
    if (part === part.toUpperCase() && part.length <= 5) {
      return part.toLowerCase() === 'java' ? 'Java' : part
    }
    return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
  }).join('')
}

export function displaySkill(current, next) {
  const incoming = String(next || '').trim()
  if (!current) return casingRank(incoming) >= 2 ? incoming : prettySkill(incoming)
  const better = casingRank(incoming) > casingRank(current) ? incoming : current
  return casingRank(better) >= 2 ? better : prettySkill(better)
}

export function roleKey(role) {
  return `${role.source || ''}:${role.external_id || ''}`
}

export function formatWhen(value, withTime = true) {
  if (!value) return 'לא נשמר'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'לא נשמר'
  return new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date).replace(/[\u202f\u00a0]/g, ' ')
}

export function safeHttps(url) {
  if (typeof url !== 'string') return ''
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' ? parsed.href : ''
  } catch {
    return ''
  }
}

export function standingOf(job) {
  if (job?.inPlan) return 'relevant'
  if (job?.exclusion) return 'excluded'
  return 'potential'
}

export function standingLabel(standing) {
  if (standing === 'relevant') return 'רלוונטית'
  if (standing === 'potential') return 'פוטנציאלית'
  if (standing === 'excluded') return 'הוחרגה'
  return 'לא סווגה'
}

export function standingNote(standing) {
  if (standing === 'relevant') return 'היא על מסלול הלמידה של השבוע.'
  if (standing === 'potential') return 'נאספה, ועדיין לא נכנסה למסלול השבוע.'
  if (standing === 'excluded') return 'יצאה ממסלול הלמידה של השבוע.'
  return ''
}

export function fitLabel(value) {
  if (value === 'suitable') return 'מתאימה לתחילת הדרך'
  if (value === 'potentially_suitable') return 'עשויה להתאים לתחילת הדרך'
  if (value === 'not_suitable') return 'אינה מתאימה לתחילת הדרך'
  return value ? 'קריאת המודעה לא סווגה' : 'קריאת המודעה לא נשמרה'
}

export function reasonLabel(reason) {
  const labels = {
    senior_role: 'תפקיד בכיר',
    minimum_years_at_least_3: 'דרישה לשלוש שנות ניסיון לפחות',
    outside_target_roles: 'מחוץ לתפקידי היעד',
    not_suitable: 'אינה מתאימה לתחילת הדרך',
    no_personal_score: 'אין ציון אישי',
    outside_area: 'מחוץ לאזור שנבחר',
    latest_description_without_score: 'לתיאור האחרון אין ציון שמור',
    latest_description_without_analysis: 'לתיאור האחרון אין ניתוח שמור',
    description_missing: 'לא נשמר תיאור למשרה',
  }
  return labels[reason] || 'לא נשמר פירוט לסיבת ההחרגה'
}

export function priorityLabel(priority) {
  if (priority === 'required') return 'נדרש'
  if (priority === 'preferred') return 'מועדף'
  if (priority === 'unspecified') return 'בלי תווית עדיפות'
  return 'תווית עדיפות לא נשמרה'
}

export function evidenceLabel(kind) {
  if (kind === 'professional') return 'עבודה מקצועית'
  if (kind === 'project') return 'פרויקט'
  if (kind === 'stated_skill') return 'כישור שצוין'
  return 'סוג העדות לא נשמר'
}

export function evidencePlace(kind, source) {
  const raw = String(source || '').trim()
  const key = raw.toLowerCase().replace(/[_-]+/g, ' ')
  const internal = {
    'stated skill list': 'רשימת הכישורים בפרופיל',
    'stated skills': 'רשימת הכישורים בפרופיל',
    'skill list': 'רשימת הכישורים בפרופיל',
  }
  if (!raw) return evidenceLabel(kind)
  if (internal[key]) return internal[key]
  const kindLabel = evidenceLabel(kind)
  return kindLabel === 'סוג העדות לא נשמר' ? raw : `${kindLabel} · ${raw}`
}

export function remoteLabel(value) {
  if (value === true) return 'מרחוק'
  if (value === false) return 'לא מרחוק'
  return 'לא נשמר אם המשרה מרחוק'
}

export function sourceLabel(source) {
  if (source === 'jsearch') return 'JSearch'
  return source || 'מקור לא נשמר'
}

export function ruleLabel(rule) {
  return RULES[rule] || 'הרכיב נשמר לפי הכלל שבציון.'
}

export function notEvaluatedLabel(item) {
  const key = String(item || '')
  return NOT_EVALUATED[key] || 'רכיב שלא נכלל'
}

export function weightOf(priority) {
  return Number.isFinite(WEIGHT[priority]) ? WEIGHT[priority] : null
}

export function sampleNote(count) {
  const total = Number(count) || 0
  if (total === 1) return 'מבוסס על משרה אחת שנשמרה. זה כיוון אישי, לא תמונת שוק.'
  return `מבוסס על ${total} משרות שנשמרו. זה כיוון אישי, לא תמונת שוק.`
}

export function readingFacts(view) {
  const jobs = Number(view.counts.jobs || view.jobs.length || 0)
  const versions = Number(view.counts.analysis_versions || 0)
  const plans = Number(view.counts.stored_plans || 0)
  const lines = ['כל משרה נספרת פעם אחת, לפי הציון העדכני של תיאור המשרה האחרון.']
  if (versions > jobs) lines.push(`נשמרו ${versions} גרסאות ניתוח. על המסך מוצגות ${jobs} קריאות עדכניות.`)
  if (plans > 1) lines.push('תוכנית בדיקה ריקה שמורה, והיא לא מוצגת כמסלול השבוע.')
  return lines
}

export function roiExplanation(mission) {
  const weight = weightOf(mission?.priority)
  const stored = mission?.career_roi?.score
  const jobs = Number(mission?.job_count)
  if (!Number.isFinite(weight) || !Number.isFinite(jobs)) {
    return stored == null ? 'ציון הלמידה לא נשמר.' : `ציון הלמידה השמור הוא ${stored}. הוא סדר עדיפות, לא סיכוי להתקבל לעבודה.`
  }
  const computed = jobs * 10 + weight
  const formula = `\u2066${jobs} × 10 + ${weight} = ${stored}\u2069`
  if (computed === stored) {
    return `${formula}. זהו סדר עדיפות ללמידה, לא סיכוי להתקבל לעבודה.`
  }
  return `הציון השמור הוא ${stored ?? 'חסר'}. הוא סדר עדיפות ללמידה, לא סיכוי להתקבל לעבודה.`
}

function uniqueSkills(items, nameOf) {
  const seen = new Map()
  for (const item of items || []) {
    const name = nameOf(item)
    const key = skillKey(name)
    if (!key) continue
    const existing = seen.get(key)
    if (existing) {
      existing.name = displaySkill(existing.name, name)
      continue
    }
    seen.set(key, { name: displaySkill('', name), priority: item.priority || item.priority === '' ? item.priority : undefined })
  }
  return [...seen.values()]
}

function countBySkill(jobs, pick) {
  const rows = new Map()
  for (const job of jobs) {
    const seen = new Set()
    for (const item of pick(job)) {
      const key = skillKey(item.name)
      if (!key || seen.has(key)) continue
      seen.add(key)
      const current = rows.get(key) || {
        key,
        name: item.name,
        jobs: [],
        priority: item.priority || null,
      }
      current.name = displaySkill(current.name, item.name)
      current.jobs.push(job)
      if (item.priority && WEIGHT[item.priority] > (WEIGHT[current.priority] || 0)) {
        current.priority = item.priority
      }
      rows.set(key, current)
    }
  }
  return [...rows.values()].sort((left, right) => {
    if (right.jobs.length !== left.jobs.length) return right.jobs.length - left.jobs.length
    return left.name.localeCompare(right.name)
  })
}

export function buildView(payload) {
  const plan = payload?.weekly_plan || null
  const relevantKeys = new Set((plan?.relevant_jobs || []).map(roleKey))
  const excluded = new Map((plan?.excluded_jobs || []).map((job) => [roleKey(job), job]))
  const jobs = (payload?.jobs || []).map((job) => {
    const key = roleKey(job)
    const match = job.personal_match && typeof job.personal_match === 'object' ? job.personal_match : null
    const score = match && Number.isFinite(Number(match.score)) ? Number(match.score) : null
    const next = {
      ...job,
      key,
      score,
      match,
      fitValue: job.fit?.value || null,
      inPlan: relevantKeys.has(key),
      exclusion: excluded.get(key) || null,
      asked: uniqueSkills(job.skills, (item) => item?.name),
      missing: uniqueSkills(job.gaps, (item) => item?.skill || item?.name),
    }
    next.standing = standingOf(next)
    return next
  })

  const missionKeys = new Set((plan?.missions || []).map((mission) => skillKey(mission.skill)))
  const relevantJobs = jobs.filter((job) => job.inPlan)
  const outsidePlan = []
  const seenOutside = new Set()
  for (const job of relevantJobs) {
    for (const gap of job.missing) {
      const key = skillKey(gap.name)
      if (!key || missionKeys.has(key) || seenOutside.has(key)) continue
      seenOutside.add(key)
      outsidePlan.push({ ...gap, job })
    }
  }

  return {
    timezone: payload?.timezone || 'Asia/Jerusalem',
    counts: payload?.counts || {},
    jobsLastSeenAt: payload?.jobs_last_seen_at || null,
    jobs,
    scoredJobs: jobs.filter((job) => job.score !== null),
    plan,
    preferences: payload?.learning_preferences || { weekly_hours: null, updated_at: null },
    profile: payload?.profile || null,
    relevantJobs,
    excludedJobs: jobs.filter((job) => job.exclusion),
    potentialJobs: jobs.filter((job) => job.standing === 'potential'),
    demand: countBySkill(jobs, (job) => job.asked.map((skill) => ({ name: skill.name, priority: skill.priority }))),
    demandRelevant: countBySkill(relevantJobs, (job) => job.asked.map((skill) => ({ name: skill.name, priority: skill.priority }))),
    gapCounts: countBySkill(jobs, (job) => job.missing),
    gapRelevant: countBySkill(relevantJobs, (job) => job.missing),
    outsidePlan,
  }
}

export function goalCopy(plan) {
  const task = plan?.practice_task
  const skill = task?.skills?.[0] || plan?.missions?.[0]?.skill || ''
  return {
    skill,
    stored: task?.measurable_goal_he || '',
  }
}
