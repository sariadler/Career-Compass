const ACTIVITIES = new Set(['study', 'practice', 'project'])
const STATUSES = new Set(['not_started', 'in_progress', 'completed'])

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function skillKey(value) {
  return clip(value, 80).toLowerCase()
}

function httpsUrl(value) {
  const text = clip(value, 300)
  if (!text) return ''
  try {
    const url = new URL(text)
    if (url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

function quoteFrom(entry) {
  return clip([entry.learned_he, entry.practiced_he, entry.output_he].filter(Boolean).join(' '), 180)
}

function transitionSkill(previous, patch, now) {
  const skill = clip(patch && patch.skill, 80)
  const key = skillKey(skill)
  if (!key) return { error: 'invalid_skill' }
  const status = patch && patch.status
  if (!STATUSES.has(status)) return { error: 'invalid_status' }
  const activity = patch && patch.activity ? patch.activity : (previous && previous.activity) || 'study'
  if (!ACTIVITIES.has(activity)) return { error: 'invalid_activity' }
  const url = httpsUrl(patch && patch.url)
  if (url === null) return { error: 'invalid_url' }
  const stamp = now || new Date().toISOString()
  const before = previous && typeof previous === 'object' ? previous : {}
  let started = before.started_at || null
  let completed = before.completed_at || null
  if (status === 'not_started') {
    started = null
    completed = null
  } else if (status === 'in_progress') {
    started = started || stamp
    completed = null
  } else {
    started = started || stamp
    completed = completed || stamp
  }
  return {
    entry: {
      skill,
      status,
      activity,
      started_at: started,
      completed_at: completed,
      learned_he: clip(patch.learned_he, 400),
      practiced_he: clip(patch.practiced_he, 400),
      project_name: clip(patch.project_name, 120),
      output_he: clip(patch.output_he, 400),
      url,
      profile_added_at: before.profile_added_at || null,
      updated_at: stamp,
    },
  }
}

function mergeHistory(rows) {
  const skills = new Map()
  const practices = []
  for (const row of rows || []) {
    if (row && row.practice_completed_at && row.practice_skill) {
      practices.push({
        skill: clip(row.practice_skill, 80),
        completed_at: row.practice_completed_at,
        goal: clip(row.practice_goal, 400),
        plan_sha256: row.plan_sha256 || '',
        plan_created_at: row.created_at || null,
      })
    }
    const log = row && row.skill_log && typeof row.skill_log === 'object' ? row.skill_log : {}
    for (const value of Object.values(log)) {
      if (!value || !value.skill || !STATUSES.has(value.status)) continue
      const key = skillKey(value.skill)
      const current = skills.get(key)
      const newer = !current || String(value.updated_at || '') >= String(current.updated_at || '')
      if (!newer) continue
      skills.set(key, {
        ...value,
        skill: clip(value.skill, 80),
        plan_sha256: row.plan_sha256 || '',
        plan_created_at: row.created_at || null,
      })
    }
  }
  return {
    skills: [...skills.values()].sort((left, right) => String(right.completed_at || right.updated_at || '').localeCompare(String(left.completed_at || left.updated_at || ''))),
    practices,
  }
}

function sourceText(entry) {
  return [entry.skill, entry.learned_he, entry.practiced_he, entry.project_name, entry.output_he, entry.url].filter(Boolean).join('\n')
}

function inventedTokens(source, suggestion) {
  const base = String(source || '')
  const extraNumbers = [...String(suggestion || '').matchAll(/\d+(?:\.\d+)?%?/g)]
    .map((match) => match[0])
    .filter((token) => !base.includes(token))
  const words = String(suggestion || '').match(/[A-Za-z][A-Za-z0-9+#./_-]{2,}/g) || []
  const extraWords = words.filter((word) => !base.toLowerCase().includes(word.toLowerCase()))
  return [...extraNumbers, ...extraWords]
}

function cvRecommendation(entry) {
  if (!entry || entry.status !== 'completed') {
    return { enough: false, source: 'user_notes', model: null, text_he: 'אין עדיין מספיק עדות לניסוח המלצה. אפשר להשלים מה למדת או מה תרגלת.' }
  }
  const quote = quoteFrom(entry)
  if (!quote && !entry.project_name) {
    return { enough: false, source: 'user_notes', model: null, text_he: 'אין עדיין מספיק עדות לניסוח המלצה. ההשלמה לבדה לא מתארת מה נעשה בפועל.' }
  }
  const lines = []
  lines.push(`כישור שאפשר להוסיף ל-Technical Skills: ${entry.skill}.`)
  if (entry.activity === 'project' && entry.project_name) {
    lines.push(`הפרויקט שציינת: ${entry.project_name}.`)
  }
  if (quote) lines.push(`התיאור שנשמר, בלי תוספות: ${quote}`)
  const english = [entry.skill, entry.project_name, entry.output_he, entry.learned_he, entry.practiced_he]
    .filter((part) => part && /[A-Za-z]/.test(part) && !/[\u0590-\u05FF]/.test(part))
  const englishLine = english.join(' · ')
  if (englishLine) {
    if (inventedTokens(sourceText(entry), englishLine).length) {
      return { enough: false, source: 'user_notes', model: null, text_he: 'הטיוטה נעצרה כי היא כללה פרט שלא נכתב.' }
    }
    lines.push(`שורה באנגלית, רק מהטקסט שנכתב: ${englishLine}`)
  } else {
    lines.push('לא נוסף ניסוח אנגלי, כדי לא לתרגם או להוסיף משמעות שלא נכתבה.')
  }
  lines.push('זו טיוטה מתוך מה שאושר שנעשה. היא אינה ניסיון תעסוקתי ואינה מדד שליטה.')
  return { enough: true, source: 'user_notes', model: null, text_he: lines.join('\n') }
}

function reviewModelText(entry, suggestion) {
  const extra = inventedTokens(sourceText(entry), suggestion)
  if (extra.length) return { ok: false, reason: 'invented', extra }
  return { ok: true }
}

const CLAIM_WORDS = new Set(['year', 'years', 'senior', 'employed', 'employment', 'led', 'managed', 'reduced', 'increased', 'improved', 'production', 'customer', 'customers', 'revenue', 'latency', 'percent', 'mastered', 'expert'])

function reviewResumeDraft(entry, draft) {
  const source = sourceText(entry)
  const english = String(draft && draft.english_line || '').trim()
  const hebrew = String(draft && draft.explanation_he || '').trim()
  if (!draft || draft.enough === false || !english) {
    return { ok: false, reason: 'not_enough' }
  }
  const extra = []
  const combined = `${english}\n${hebrew}`
  for (const match of combined.matchAll(/\d+(?:\.\d+)?%?/g)) {
    if (!source.includes(match[0])) extra.push(match[0])
  }
  for (const word of ['שנתיים', 'אחוז', 'אחוזים']) {
    if (combined.includes(word) && !source.includes(word)) extra.push(word)
  }
  for (const sentence of combined.split(/(?<=[.!?])\s+|\n/)) {
    const words = sentence.match(/[A-Za-z][A-Za-z0-9+#/_-]*/g) || []
    words.forEach((word, index) => {
      if (source.toLowerCase().includes(word.toLowerCase())) return
      const firstWord = index === 0 && /^[A-Z][a-z]+$/.test(word) && !CLAIM_WORDS.has(word.toLowerCase())
      const plain = /^[a-z][a-z'-]*$/.test(word) && !CLAIM_WORDS.has(word.toLowerCase())
      if (firstWord || plain) return
      extra.push(word)
    })
  }
  if (extra.length) return { ok: false, reason: 'invented', extra }
  return { ok: true, english_line: english, explanation_he: hebrew }
}

function namesOf(body) {
  const names = []
  for (const item of (body && body.professional_skills) || []) names.push(item && item.name)
  for (const item of (body && body.stated_skills) || []) names.push(item)
  for (const project of (body && body.projects) || []) {
    for (const skill of (project && project.skills) || []) names.push(skill)
  }
  return names.map(skillKey).filter(Boolean)
}

function proposeProfileAddition(body, entry) {
  if (!body || typeof body !== 'object') return { error: 'invalid_profile' }
  if (!entry || entry.status !== 'completed') return { enough: false, message_he: 'אפשר להוסיף לפרופיל רק אחרי שהלמידה סומנה כהושלמה.' }
  const quote = quoteFrom(entry)
  if (!quote) return { enough: false, message_he: 'אין עדיין מספיק עדות. כתבי מה למדת או מה תרגלת לפני ההוספה.' }
  const key = skillKey(entry.skill)
  if (!key) return { error: 'invalid_skill' }
  if (namesOf(body).includes(key)) {
    return { duplicate: true, changes: [], message_he: 'הכישור כבר שמור בפרופיל. לא נוצרה גרסה חדשה.' }
  }
  const next = JSON.parse(JSON.stringify(body))
  const changes = []
  const evidenceKind = entry.activity === 'project' && entry.project_name ? 'project' : 'stated_skill'
  const activityLabel = entry.activity === 'project' ? 'שימוש בפרויקט' : entry.activity === 'practice' ? 'תרגול מעשי' : 'למידה תאורטית'
  if (evidenceKind === 'project') {
    const projectKey = skillKey(entry.project_name)
    const projects = Array.isArray(next.projects) ? next.projects : []
    const existing = projects.find((project) => skillKey(project && project.name) === projectKey)
    if (existing) {
      existing.skills = [...(existing.skills || []), entry.skill]
      changes.push(`הוספת ${entry.skill} לפרויקט הקיים ${entry.project_name}, בלי לשנות את שאר התיאור.`)
    } else {
      projects.push({
        name: entry.project_name,
        kind: 'practical',
        skills: [entry.skill],
        evidence: quote,
      })
      next.projects = projects
      changes.push(`פרויקט חדש: ${entry.project_name}. התיאור הוא רק הטקסט שנכתב.`)
    }
  } else {
    next.stated_skills = [...(next.stated_skills || []), entry.skill]
    changes.push(`כישור לרשימת הכישורים שצוינו: ${entry.skill}.`)
  }
  next.skill_evidence = [...(next.skill_evidence || []), {
    name: entry.skill,
    evidence_kind: evidenceKind,
    source: 'learning',
    quote,
  }]
  changes.push(`עדות מסוג ${activityLabel}: ${quote}`)
  changes.push('לא נוסף ניסיון תעסוקתי, ולא שונה מידע אחר בפרופיל.')
  return { duplicate: false, enough: true, changes, body: next, message_he: 'זה מה שיתווסף אחרי אישור.' }
}

function completedSkillNames(history, completedSkills) {
  const names = [...(completedSkills || [])]
  for (const row of (history && history.skills) || []) {
    if (row && row.status === 'completed') names.push(row.skill)
  }
  return names
}

export {
  clip,
  skillKey,
  transitionSkill,
  mergeHistory,
  cvRecommendation,
  reviewModelText,
  reviewResumeDraft,
  proposeProfileAddition,
  completedSkillNames,
}
