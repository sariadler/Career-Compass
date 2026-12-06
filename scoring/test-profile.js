const assert = require('assert')
const { parseUrl, isPrivateIp } = require('./url-guard')
const { humanTextFromCode } = require('./page-text')
const {
  extractionFromModel,
  rowsFromExtraction,
  githubProjects,
  mergeParts,
  validateApprovedBody,
} = require('./profile-draft')

assert.equal(isPrivateIp('127.0.0.1'), true)
assert.equal(isPrivateIp('10.1.1.1'), true)
assert.equal(isPrivateIp('169.254.169.254'), true)
assert.equal(isPrivateIp('8.8.8.8'), false)
assert.equal(isPrivateIp('::1'), true)

function urls() {
  assert.equal(parseUrl('http://example.com').ok, false)
  assert.equal(parseUrl('https://127.0.0.1/profile').ok, false)
  assert.equal(parseUrl('https://user:secret@github.com/torvalds').ok, false)
  const github = parseUrl('https://github.com/torvalds')
  assert.equal(github.ok, true)
  assert.equal(github.kind, 'github')
  assert.equal(github.login, 'torvalds')
  const linkedin = parseUrl('https://www.linkedin.com/in/example')
  assert.equal(linkedin.ok, true)
  assert.equal(linkedin.kind, 'linkedin')
}

const extracted = extractionFromModel({
  education: { credential: 'B.Sc.', field: 'Computer Science', evidence: 'B.Sc. Computer Science' },
  employment: [{
    title: 'Developer',
    organization: 'Example',
    software_role: true,
    skills: ['Python'],
    evidence: 'built Python services',
  }],
  projects: [{ name: 'Demo', kind: 'personal', skills: ['Python', 'React'], evidence: 'a React demo' }],
  stated_skills: [{ name: 'SQL', evidence: 'SQL coursework' }, { name: 'Guess', evidence: '' }],
})
assert.equal(extracted.stated_skills.length, 1)
const rows = rowsFromExtraction(extracted, 'CV')
const github = githubProjects([
  { name: 'owned', owner: 'ada', fork: false, language: 'Python', description: 'A public demo' },
  { name: 'copied', owner: 'ada', fork: true, language: 'Go', description: 'Fork' },
], 'ada')
assert.deepEqual(github.forks_not_attributed, ['copied'])
assert.deepEqual(github.projects[0].skills, [])
assert.equal(github.projects[0].repository_language, 'Python')
const readme = githubProjects([
  { name: 'news', owner: 'ada', fork: false, language: 'Python', description: '', readme_excerpt: 'A service using FastAPI and Kafka.' },
  { name: 'copy-news', owner: 'ada', fork: false, language: 'Python', description: '', readme_excerpt: 'A service using FastAPI and Kafka.' },
], 'ada')
assert.deepEqual(readme.projects[0].skills, ['FastAPI', 'Kafka'])
assert.equal(readme.projects.length, 1)
assert.equal(readme.projects[0].skills.includes('Python'), false)
const merged = mergeParts([rows, { projects: github.projects, evidence: [] }])
assert.equal(merged.professional_skills.length, 1)
assert.equal(merged.stated_skills.includes('SQL'), true)
assert.equal(merged.projects.some((project) => project.name === 'Demo'), true)
assert.equal(merged.software_developer_employment, true)
const conflicted = mergeParts([
  { software_developer_employment: true },
  { software_developer_employment: false },
])
assert.equal(conflicted.software_developer_employment, null)
assert.equal(conflicted.conflicts.length, 1)
const explicitNo = mergeParts([{ software_developer_employment: false }])
assert.equal(explicitNo.software_developer_employment, false)
assert.equal(explicitNo.conflicts.length, 0)
const duplicateProjects = mergeParts([
  {
    projects: [{ name: 'Cloud News Aggregator', summary: 'שירות חדשות', skills: ['Python'], source: 'קורות חיים' }],
    evidence: [{ name: 'Python', evidence_kind: 'project', source: 'Cloud News Aggregator', quote: 'שירות חדשות' }],
  },
  {
    projects: [{ name: 'cloud-news-aggregator', summary: 'A README that names FastAPI.', skills: ['FastAPI', 'Python'], source: 'GitHub', url: 'https://github.com/example/cloud-news-aggregator' }],
    evidence: [{ name: 'FastAPI', evidence_kind: 'project', source: 'cloud-news-aggregator', quote: 'A README that names FastAPI.' }],
  },
])
assert.equal(duplicateProjects.projects.length, 1)
assert.equal(duplicateProjects.projects[0].name, 'Cloud News Aggregator')
assert.deepEqual(duplicateProjects.projects[0].skills, ['Python', 'FastAPI'])
assert.deepEqual(duplicateProjects.projects[0].sources, ['קורות חיים', 'GitHub'])
assert.equal(duplicateProjects.projects[0].url, 'https://github.com/example/cloud-news-aggregator')
assert.equal(duplicateProjects.professional_skills.length, 0)
assert.equal(duplicateProjects.skill_evidence.length, 2)
const similarNames = mergeParts([
  { projects: [{ name: 'News Aggregator', summary: 'פרויקט אחד', skills: ['Python'], source: 'קורות חיים' }] },
  { projects: [{ name: 'Cloud News Aggregator', summary: 'פרויקט אחר', skills: ['Kafka'], source: 'GitHub' }] },
])
assert.equal(similarNames.projects.length, 2)
const approved = validateApprovedBody({
  ...merged,
  preferences: { roles: ['python', 'nope'], area: 'center', remote: 'required' },
})
assert.equal(approved.error, undefined)
assert.deepEqual(approved.body.preferences.roles, ['python'])
assert.equal(approved.body.preferences.area, 'center')
const savedNo = validateApprovedBody({ software_developer_employment: false, projects: [], stated_skills: [], professional_skills: [] })
assert.equal(savedNo.body.software_developer_employment, false)
const savedUnknown = validateApprovedBody({ software_developer_employment: null, projects: [], stated_skills: [], professional_skills: [] })
assert.equal(savedUnknown.body.software_developer_employment, null)

const readable = humanTextFromCode('const x = `flex items-center`; const y = `I’m a Computer Science graduate in Israel, looking for a junior role.`;')
assert.equal(readable.includes('Computer Science'), true)
assert.equal(readable.includes('flex'), false)
urls()
console.log('profile tests passed')
