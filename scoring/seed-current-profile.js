const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const root = path.resolve(__dirname, '..')
const env = fs.readFileSync(path.join(root, '.env'), 'utf8')
const secret = (env.match(/^N8N_DASHBOARD_READ_SECRET=(.*)$/m) || [])[1]
const url = (env.match(/^N8N_PROFILE_WEBHOOK_URL=(.*)$/m) || [])[1]
if (!secret || !url) throw new Error('profile webhook is not configured')

const stored = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'PROFILE.json'), 'utf8'))
const body = {
  ...stored,
  preferences: stored.preferences || {
    roles: ['junior', 'backend', 'python', 'ai', 'ai_automation', 'solutions', 'remote'],
    area: 'israel',
    remote: 'preferred',
  },
}

async function post(payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-career-compass-read': secret,
    },
    body: JSON.stringify(payload),
  })
  const text = await response.text()
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(`unreadable ${response.status}`)
  }
  if (!response.ok) throw new Error(parsed.error || `status ${response.status}`)
  return parsed.result && typeof parsed.result === 'object' ? parsed.result : parsed
}

async function main() {
  const saved = await post({
    action: 'save_profile',
    payload: {
      body,
      sources: [{ kind: 'seed', analysis_status: 'seeded', note: 'הפרופיל שהיה שמור לפני מסך הבית' }],
    },
  })
  const loaded = await post({ action: 'load_inputs' })
  const loadedBody = loaded.profile || {}
  const same = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex')
    === crypto.createHash('sha256').update(JSON.stringify(loadedBody)).digest('hex')
  console.log(JSON.stringify({
    version_number: saved.version_number,
    status: saved.status,
    body_matches_file: same,
    job_inputs: Array.isArray(loaded.jobs) ? loaded.jobs.length : 0,
  }))
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
