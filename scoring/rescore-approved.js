const fs = require('fs')
const path = require('path')
const { rescoreJobs } = require('./rescore')

const root = path.resolve(__dirname, '..')
const env = fs.readFileSync(path.join(root, '.env'), 'utf8')
const secret = (env.match(/^N8N_DASHBOARD_READ_SECRET=(.*)$/m) || [])[1]
const url = (env.match(/^N8N_PROFILE_WEBHOOK_URL=(.*)$/m) || [])[1]
const learning = (env.match(/^N8N_LEARNING_WEBHOOK_URL=(.*)$/m) || [])[1]

async function post(target, payload) {
  const response = await fetch(target, {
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
  const loaded = await post(url, { action: 'load_inputs' })
  const results = rescoreJobs(loaded.profile, loaded.jobs)
  const written = await post(url, {
    action: 'save_scores',
    payload: { profile_id: loaded.profile_id, results },
  })
  let plan = null
  if (learning) {
    const response = await fetch(learning, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-career-compass-read': secret,
      },
      body: JSON.stringify({ action: 'refresh_plan' }),
    })
    plan = response.ok
  }
  console.log(JSON.stringify({
    profile_version_present: Boolean(loaded.profile_id),
    jobs: Array.isArray(loaded.jobs) ? loaded.jobs.length : 0,
    verified_scores: results.length,
    save: written,
    plan_refreshed: plan,
  }))
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
