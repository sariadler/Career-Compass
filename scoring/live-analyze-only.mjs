const sentence = 'Education: B.Sc. in Computer Science at Example College. Personal project Sample Notes uses Python and FastAPI. No software developer employment is listed.'

function pdfWith(text) {
  const stream = `BT /F1 12 Tf 72 700 Td (${text}) Tj ET\n`
  const objects = [
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n',
    '2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n',
    `4 0 obj<</Length ${Buffer.byteLength(stream)}>>stream\n${stream}endstream\nendobj\n`,
    '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\n',
  ]
  let body = '%PDF-1.4\n'
  const offsets = [0]
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body))
    body += object
  }
  const start = Buffer.byteLength(body)
  let table = 'xref\n0 6\n0000000000 65535 f \n'
  for (let index = 1; index <= 5; index += 1) table += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`
  body += `${table}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`
  return Buffer.from(body)
}

async function version() {
  const response = await fetch('http://127.0.0.1:5173/api/dashboard')
  const body = await response.json()
  return body.profile && body.profile.version_number
}

const before = await version()
const response = await fetch('http://127.0.0.1:5173/api/profile', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    action: 'analyze',
    file: { filename: 'sample.pdf', content_base64: pdfWith(sentence).toString('base64') },
    github_url: 'https://github.com/torvalds',
    linkedin_url: 'https://www.linkedin.com/in/example-person',
    portfolio_url: 'https://raw.githubusercontent.com/torvalds/linux/master/README',
  }),
})
const body = await response.json()
const after = await version()
const draft = body.draft || {}
const skills = [
  ...(draft.stated_skills || []),
  ...(draft.projects || []).flatMap((project) => project.skills || []),
]
console.log(JSON.stringify({
  status: response.status,
  version_before: before,
  version_after: after,
  stages: body.stages || [],
  sources: (body.sources || []).map((source) => ({ kind: source.kind, status: source.analysis_status, note: source.note })),
  field: draft.education && draft.education.field,
  employed: draft.software_developer_employment,
  project_count: (draft.projects || []).length,
  unique_projects: new Set((draft.projects || []).map((project) => String(project.name || '').toLowerCase())).size,
  sample_project: (draft.projects || []).some((project) => project.name === 'Sample Notes'),
  python: skills.some((skill) => /python/i.test(skill)),
  conflicts: (draft.conflicts || []).length,
}, null, 2))
