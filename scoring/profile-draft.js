const ROLE_OPTIONS = [
  { id: 'junior', label: 'Junior Software Developer' },
  { id: 'backend', label: 'Backend Developer' },
  { id: 'python', label: 'Python Developer' },
  { id: 'ai', label: 'AI Developer' },
  { id: 'ai_automation', label: 'AI Automation' },
  { id: 'solutions', label: 'Solutions Engineer' },
  { id: 'remote', label: 'Remote Software Developer' },
]

const ROLE_IDS = new Set(ROLE_OPTIONS.map((role) => role.id))
const RANK = { professional: 3, project: 2, stated_skill: 1 }
const PROJECT_KINDS = new Set(['employment', 'academic', 'personal', 'practical'])

function clip(value, max) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function skillKey(value) {
  return clip(value, 80).toLowerCase()
}

function asList(value) {
  return Array.isArray(value) ? value : []
}

function defaultPreferences(body) {
  const current = body && body.preferences && typeof body.preferences === 'object' ? body.preferences : {}
  const roles = asList(current.roles).filter((role) => ROLE_IDS.has(role))
  return {
    roles: roles.length ? roles : ROLE_OPTIONS.map((role) => role.id),
    area: current.area === 'center' ? 'center' : 'israel',
    remote: ['required', 'preferred', 'no_preference'].includes(current.remote) ? current.remote : 'preferred',
  }
}

function evidenceRow(name, kind, source, quote) {
  const skill = clip(name, 80)
  const proof = clip(quote, 180)
  if (!skill || !proof) return null
  return { name: skill, evidence_kind: kind, source: clip(source, 120), quote: proof }
}

function extractionFromModel(raw) {
  const input = raw && typeof raw === 'object' ? raw : {}
  const education = input.education && typeof input.education === 'object' ? input.education : {}
  const employment = asList(input.employment).slice(0, 12).map((item) => ({
    title: clip(item && item.title, 120),
    organization: clip(item && item.organization, 120),
    software_role: item && item.software_role === true,
    skills: asList(item && item.skills).map((skill) => clip(skill, 80)).filter(Boolean).slice(0, 12),
    evidence: clip(item && item.evidence, 180),
  })).filter((item) => item.evidence && (item.title || item.organization))
  const projects = asList(input.projects).slice(0, 20).map((item) => ({
    name: clip(item && item.name, 120),
    kind: PROJECT_KINDS.has(item && item.kind) ? item.kind : 'personal',
    skills: asList(item && item.skills).map((skill) => clip(skill, 80)).filter(Boolean).slice(0, 12),
    evidence: clip(item && item.evidence, 180),
  })).filter((item) => item.name && item.evidence && item.kind !== 'employment')
  const stated = asList(input.stated_skills).slice(0, 40).map((item) => ({
    name: clip(item && (item.name || item), 80),
    evidence: clip(item && item.evidence, 180),
  })).filter((item) => item.name && item.evidence)
  const educationEvidence = clip(education.evidence, 180)
  return {
    education: educationEvidence ? {
      credential: clip(education.credential, 80),
      field: clip(education.field, 80),
      institution: clip(education.institution, 120),
      evidence: educationEvidence,
    } : null,
    software_developer_employment: employment.some((item) => item.software_role),
    employment,
    projects,
    stated_skills: stated,
  }
}

function rowsFromExtraction(extracted, sourceLabel) {
  const evidence = []
  const professional = []
  const projects = []
  const stated = []
  for (const job of extracted.employment) {
    for (const skill of job.skills) {
      const row = evidenceRow(skill, 'professional', job.organization || sourceLabel, job.evidence)
      if (!row) continue
      evidence.push(row)
      professional.push({ name: row.name, source: row.source })
    }
  }
  for (const project of extracted.projects) {
    const kept = []
    for (const skill of project.skills) {
      const row = evidenceRow(skill, 'project', project.name, project.evidence)
      if (!row) continue
      evidence.push(row)
      kept.push(row.name)
    }
    projects.push({
      name: project.name,
      summary: project.evidence,
      evidence_kind: project.kind,
      skills: kept,
      source: sourceLabel,
    })
  }
  for (const skill of extracted.stated_skills) {
    const row = evidenceRow(skill.name, 'stated_skill', sourceLabel, skill.evidence)
    if (!row) continue
    evidence.push(row)
    stated.push(row.name)
  }
  return {
    education: extracted.education,
    software_developer_employment: extracted.software_developer_employment === true,
    professional_skills: professional,
    projects,
    stated_skills: stated,
    evidence: evidence.filter(Boolean),
  }
}

const TECHNOLOGY_NAMES = ['C++', 'Python', 'Java', 'SQL', 'FastAPI', 'Flask', 'Kafka', 'Docker', 'MongoDB', 'PostgreSQL', 'Supabase', 'React', 'TypeScript', 'JavaScript', 'Node.js', 'Git', 'Linux', 'REST']

function projectKey(value) {
  return clip(value, 160).toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, '')
}

function technologiesInText(text) {
  const source = String(text || '')
  return TECHNOLOGY_NAMES.filter((name) => {
    const pattern = new RegExp('(^|[^A-Za-z0-9])' + name.replace(/[.+]/g, '\\$&') + '($|[^A-Za-z0-9])', 'i')
    return pattern.test(source)
  })
}

function githubProjects(repos, login) {
  const owner = String(login || '').toLowerCase()
  const projects = []
  const skipped = []
  const evidence = []
  const seenSummaries = new Set()
  let readmes = 0
  for (const repo of asList(repos).slice(0, 30)) {
    const name = clip(repo && repo.name, 120)
    if (!name) continue
    const repoOwner = String(repo.owner || repo.owner_login || '').toLowerCase()
    const owned = !repoOwner || repoOwner === owner
    if (repo.fork || !owned) {
      skipped.push(name)
      continue
    }
    const description = clip(repo.description, 180)
    if (/github profile/i.test(description)) continue
    const readme = clip(repo.readme_excerpt, 700)
    if (readme) readmes += 1
    const summary = description || clip(readme, 180)
    const summaryKey = projectKey(summary)
    if (summaryKey && seenSummaries.has(summaryKey)) continue
    if (summaryKey) seenSummaries.add(summaryKey)
    const proof = readme || description
    const skills = technologiesInText(proof)
    for (const skill of skills) {
      const row = evidenceRow(skill, 'project', name, proof)
      if (row) evidence.push(row)
    }
    projects.push({
      name,
      summary,
      url: typeof repo.html_url === 'string' && repo.html_url.startsWith('https://github.com/') ? repo.html_url : '',
      evidence_kind: 'practical',
      skills,
      repository_language: clip(repo.language, 80),
      source: 'GitHub',
      evidence_note: 'שפת המאגר לא נכנסת לציון. כישור נשמר רק אם הוא כתוב בתיאור או ב-README.',
    })
  }
  return { projects, forks_not_attributed: skipped, evidence, readmes }
}

function dedupeSkills(items, kind) {
  const byName = new Map()
  for (const item of items) {
    const key = skillKey(item.name)
    if (!key) continue
    const current = byName.get(key)
    if (!current) byName.set(key, { ...item, evidence_kind: kind })
  }
  return [...byName.values()]
}

function readableNameScore(name) {
  const text = String(name || '')
  if (/[A-Z]/.test(text) || text.includes(' ')) return 2
  if (/[._-]/.test(text)) return 0
  return 1
}

function unionList(items) {
  const seen = new Set()
  const kept = []
  for (const item of items) {
    const key = skillKey(item)
    if (!key || seen.has(key)) continue
    seen.add(key)
    kept.push(clip(item, 80))
  }
  return kept
}

function projectSources(project) {
  const values = Array.isArray(project.sources) && project.sources.length ? project.sources : [project.source]
  return values.map((source) => clip(source, 120)).filter(Boolean)
}

function sameProjectGroup(group, project) {
  const nameKey = projectKey(project.name)
  if (nameKey && group.nameKey === nameKey) return true
  const summaryKey = projectKey(project.summary)
  return Boolean(summaryKey && summaryKey.length >= 40 && group.summaryKey === summaryKey)
}

function mergeProjectGroup(items) {
  const name = items
    .map((item) => item.name)
    .filter(Boolean)
    .sort((left, right) => readableNameScore(right) - readableNameScore(left) || String(right).length - String(left).length)[0]
  const named = items.find((item) => item.name === name) || items[0]
  const summary = items
    .map((item) => item.summary || '')
    .sort((left, right) => right.length - left.length)[0] || ''
  const sources = []
  for (const source of items.flatMap(projectSources)) {
    if (!sources.includes(source)) sources.push(source)
  }
  return {
    name,
    summary,
    url: items.map((item) => item.url).find(Boolean) || '',
    evidence_kind: named.evidence_kind || 'practical',
    skills: unionList(items.flatMap((item) => item.skills || [])),
    repository_language: items.map((item) => item.repository_language).find(Boolean) || '',
    source: sources.join(', ') || 'profile',
    sources,
    evidence_note: items.map((item) => item.evidence_note).find(Boolean) || '',
  }
}

function mergeParts(parts) {
  const professional = []
  const projects = []
  const stated = []
  const evidence = []
  const conflicts = []
  let employment = null
  let employmentSeen = false
  let employmentConflict = false
  let education = null
  for (const part of parts) {
    if (!part) continue
    if (typeof part.software_developer_employment === 'boolean') {
      if (!employmentSeen) {
        employment = part.software_developer_employment
        employmentSeen = true
      } else if (employment !== part.software_developer_employment) employmentConflict = true
    }
    if (part.education && part.education.field) {
      if (!education) education = part.education
      else if (skillKey(education.field) !== skillKey(part.education.field)) {
        conflicts.push({ field: 'education.field', values: [education.field, part.education.field] })
      }
    }
    professional.push(...(part.professional_skills || []))
    projects.push(...(part.projects || []))
    stated.push(...(part.stated_skills || []).map((name) => ({ name })))
    evidence.push(...(part.evidence || []))
  }
  if (employmentConflict) {
    conflicts.push({ field: 'software_developer_employment', values: [true, false] })
    employment = null
  }
  const professionalKept = dedupeSkills(professional, 'professional')
  const professionalKeys = new Set(professionalKept.map((item) => skillKey(item.name)))
  const groups = []
  for (const project of projects) {
    const key = projectKey(project.name)
    if (!key) continue
    const group = groups.find((item) => sameProjectGroup(item, project))
    const summaryKey = projectKey(project.summary)
    if (!group) {
      groups.push({ nameKey: key, summaryKey: summaryKey.length >= 40 ? summaryKey : '', items: [project] })
    } else group.items.push(project)
  }
  const projectKept = groups.map((group) => mergeProjectGroup(group.items))
  const projectSkills = []
  for (const project of projectKept) {
    for (const skill of project.skills || []) {
      if (!professionalKeys.has(skillKey(skill))) projectSkills.push({ name: skill })
    }
  }
  const covered = new Set([...professionalKeys, ...projectSkills.map((item) => skillKey(item.name))])
  const statedKept = []
  const seenStated = new Set()
  for (const item of stated) {
    const key = skillKey(item.name)
    if (!key || covered.has(key) || seenStated.has(key)) continue
    seenStated.add(key)
    statedKept.push(item.name)
  }
  const seenEvidence = new Set()
  const evidenceKept = []
  for (const row of evidence.filter(Boolean)) {
    const key = [skillKey(row.name), row.evidence_kind, skillKey(row.quote), skillKey(row.source)].join('|')
    if (seenEvidence.has(key)) continue
    seenEvidence.add(key)
    evidenceKept.push(row)
  }
  return {
    education,
    software_developer_employment: employment,
    professional_skills: professionalKept.map(({ name, source }) => ({ name, source: source || 'profile' })),
    projects: projectKept,
    stated_skills: statedKept,
    skill_evidence: evidenceKept.slice(0, 80),
    conflicts,
  }
}

function validateApprovedBody(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { error: 'invalid_profile' }
  const body = { ...input }
  body.preferences = defaultPreferences(body)
  if (body.software_developer_employment !== true && body.software_developer_employment !== false) {
    body.software_developer_employment = null
  }
  body.professional_skills = asList(body.professional_skills).slice(0, 80).map((item) => ({
    name: clip(item && item.name, 80),
    source: clip(item && item.source, 120) || 'profile',
  })).filter((item) => item.name)
  body.projects = asList(body.projects).slice(0, 30).map((item) => ({
    ...item,
    name: clip(item && item.name, 120),
    skills: asList(item && item.skills).map((skill) => clip(skill, 80)).filter(Boolean).slice(0, 12),
  })).filter((item) => item.name)
  body.stated_skills = asList(body.stated_skills).map((skill) => clip(skill, 80)).filter(Boolean).slice(0, 80)
  if (body.education && typeof body.education === 'object') {
    body.education = {
      ...body.education,
      credential: clip(body.education.credential, 80),
      field: clip(body.education.field, 80),
      institution: clip(body.education.institution, 120),
    }
  }
  body.skill_evidence = asList(body.skill_evidence).slice(0, 80).map((item) => evidenceRow(
    item && item.name,
    RANK[item && item.evidence_kind] ? item.evidence_kind : 'stated_skill',
    item && item.source,
    item && item.quote,
  )).filter(Boolean)
  if (JSON.stringify(body).length > 110000) return { error: 'profile_too_large' }
  return { body }
}

module.exports = {
  ROLE_OPTIONS,
  defaultPreferences,
  extractionFromModel,
  rowsFromExtraction,
  githubProjects,
  mergeParts,
  validateApprovedBody,
}
