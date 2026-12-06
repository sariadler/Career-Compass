import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { extractUpload } from '../dashboard/server/extract-file.js'
import { readGithub, readPublicText } from '../dashboard/server/public-source.js'

const require = createRequire(import.meta.url)
const JSZip = require('../dashboard/node_modules/jszip')
const { classifyUrl, parseUrl } = require('./url-guard.js')
const { extractionFromModel, githubProjects } = require('./profile-draft.js')

const root = path.resolve(import.meta.dirname, '..')
const env = fs.readFileSync(path.join(root, '.env'), 'utf8')
const secret = (env.match(/^N8N_DASHBOARD_READ_SECRET=(.*)$/m) || [])[1]
const profileUrl = (env.match(/^N8N_PROFILE_WEBHOOK_URL=(.*)$/m) || [])[1]
const report = []

function note(name, ok, detail) {
  report.push({ name, ok: Boolean(ok), detail })
}

function pdfWith(sentence) {
  const stream = `BT /F1 12 Tf 72 700 Td (${sentence}) Tj ET\n`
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

async function docxWith(sentence) {
  const zip = new JSZip()
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${sentence}</w:t></w:r></w:p></w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer' })
}

async function extractModel(text) {
  const response = await fetch(profileUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-career-compass-read': secret,
    },
    body: JSON.stringify({ action: 'extract', text }),
  })
  const raw = await response.text()
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return { status: response.status, parse_error: raw.slice(0, 80).replace(/\s+/g, ' ') }
  }
  const result = body.result && typeof body.result === 'object' ? body.result : body
  return {
    status: response.status,
    keys: Object.keys(result || {}),
    extraction: extractionFromModel(result.extraction || result.output || result),
  }
}

const sentence = 'Education: B.Sc. in Computer Science at Example College. Personal project Sample Notes uses Python and FastAPI. No software developer employment is listed.'

const invalid = await extractUpload(Buffer.from('not a resume'))
note('invalid_file', invalid.error === 'unsupported_file', invalid.error)

const huge = Buffer.alloc(4 * 1024 * 1024 + 1)
huge.write('%PDF-')
const oversized = await extractUpload(huge)
note('oversized_file', oversized.error === 'file_too_large', oversized.error)

const pdf = await extractUpload(pdfWith(sentence))
note('pdf_text', pdf.format === 'pdf' && /Computer Science/.test(pdf.text || '') && /Sample Notes/.test(pdf.text || ''), pdf.format || pdf.error)

const docx = await extractUpload(await docxWith(sentence))
note('docx_text', docx.format === 'docx' && /Sample Notes/.test(docx.text || ''), docx.format || docx.error)

const blocked = await classifyUrl('http://127.0.0.1/secret')
const metadata = await classifyUrl('http://169.254.169.254/latest')
note('ssrf_blocked', blocked.ok === false && metadata.ok === false, `${blocked.reason || 'blocked'}/${metadata.reason || 'blocked'}`)

const linkedin = parseUrl('https://www.linkedin.com/in/example-person')
note('linkedin_link_only', linkedin.ok && linkedin.kind === 'linkedin', linkedin.kind || linkedin.reason)

const github = await readGithub('https://github.com/torvalds')
const shaped = github.error ? null : githubProjects(github.repos, github.login)
const scoredSkills = shaped ? shaped.projects.reduce((sum, project) => sum + project.skills.length, 0) : -1
note('github_public', !github.error && shaped.projects.length > 0 && scoredSkills === 0, github.error || `projects ${shaped.projects.length}, forks ${shaped.forks_not_attributed.length}, scored skills ${scoredSkills}`)

let page = await readPublicText('https://raw.githubusercontent.com/torvalds/linux/master/README')
note('portfolio_public', Boolean(page.text) && page.text.length > 20, page.error || `chars ${page.text.length}`)

try {
  const modeled = await extractModel(pdf.text || sentence)
  const keptPython = (modeled.extraction.projects || []).some((project) => project.skills.includes('Python'))
    || (modeled.extraction.stated_skills || []).some((skill) => skill.name === 'Python')
  const names = (modeled.extraction.projects || []).map((project) => project.name).join(', ')
  const skills = (modeled.extraction.stated_skills || []).map((skill) => skill.name).join(', ')
  note('model_extract', modeled.status === 200 && modeled.extraction.education && /computer science/i.test(modeled.extraction.education.field || '') && modeled.extraction.software_developer_employment === false && keptPython, `status ${modeled.status}, keys ${(modeled.keys || []).join('|')}, field ${modeled.extraction.education && modeled.extraction.education.field}, projects ${names || 0}, stated ${skills || 0}`)
} catch (error) {
  note('model_extract', false, error.message)
}

try {
  const emptyModel = await extractModel('')
  note('empty_text_rejected', emptyModel.status >= 400 || (!emptyModel.extraction.education && !(emptyModel.extraction.projects || []).length), `status ${emptyModel.status}`)
} catch (error) {
  note('empty_text_rejected', false, error.message)
}

console.log(JSON.stringify(report, null, 2))
if (report.some((item) => !item.ok)) process.exitCode = 1
