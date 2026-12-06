const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const env = fs.readFileSync(path.join(root, '.env'), 'utf8')
const secrets = []
for (const match of env.matchAll(/^(N8N_[A-Z0-9_]+)=(.*)$/gm)) secrets.push(match[2])
const profile = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'PROFILE.json'), 'utf8'))
const personal = [
  profile.education && profile.education.institution,
  ...(profile.projects || []).map((item) => item.name),
  ...(profile.professional_experience || []).map((item) => item.organization),
  ...(profile.training || []).map((item) => item.name),
].filter((item) => typeof item === 'string' && item.trim().length >= 8)

function unwrap(raw) {
  const parsed = JSON.parse(raw)
  return parsed.workflow || parsed
}

function redact(value) {
  if (typeof value === 'string') {
    let next = value
    for (const secret of secrets) {
      if (secret && next.includes(secret)) next = next.split(secret).join('REDACTED_SECRET')
    }
    if (/app\.n8n\.cloud\/webhook\//.test(next)) return 'REDACTED_WEBHOOK_URL'
    if (/^cc-[a-z]+-[a-f0-9]{8,}$/.test(next) || /^[a-z0-9-]{12,}$/.test(next) && next.includes('cc-')) {
      return 'REDACTED_WEBHOOK_PATH'
    }
    return next
  }
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') {
    const copy = {}
    for (const [key, item] of Object.entries(value)) {
      if (key === 'path' && typeof item === 'string' && item.length > 8) copy[key] = 'REDACTED_WEBHOOK_PATH'
      else if (key === 'rightValue' && typeof item === 'string' && secrets.includes(item)) copy[key] = 'REDACTED_READ_HEADER'
      else copy[key] = redact(item)
    }
    return copy
  }
  return value
}

const jobs = [
  [process.argv[2], path.join(root, 'workflows', 'profile.json')],
  [process.argv[3], path.join(root, 'workflows', 'dashboard-read.json')],
  [process.argv[4], path.join(root, 'workflows', 'job-discovery-v5.json')],
  [process.argv[5], path.join(root, 'workflows', 'weekly-learning.cloud.json')],
  [process.argv[6], path.join(root, 'workflows', 'learning-preferences.json')],
]

const summary = []
for (const [source, target] of jobs) {
  const workflow = redact(unwrap(fs.readFileSync(source, 'utf8')))
  const text = JSON.stringify(workflow, null, 2)
  const leaked = personal.filter((item) => text.includes(item))
  if (leaked.length || text.includes('REDACTED_SECRET') === false && secrets.some((secret) => secret && text.includes(secret))) {
    throw new Error(`export blocked for ${path.basename(target)}`)
  }
  if (secrets.some((secret) => secret && text.includes(secret))) throw new Error(`secret remained in ${path.basename(target)}`)
  fs.writeFileSync(target, `${text}\n`)
  summary.push({
    file: path.basename(target),
    nodes: (workflow.nodes || []).map((node) => node.name),
    active: workflow.active,
    description: workflow.description || '',
  })
}
console.log(JSON.stringify(summary, null, 2))
