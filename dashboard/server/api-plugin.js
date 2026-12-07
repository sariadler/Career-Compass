import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { handleProfile } from './profile-route.js'
import { handleReport } from './report-route.js'

const require = createRequire(import.meta.url)
const validatePath = require.resolve('./validate-learning.cjs')

function loadLearningValidator() {
  delete require.cache[validatePath]
  return require('./validate-learning.cjs').validateLearningRequest
}

const envPath = path.resolve(import.meta.dirname, '..', '..', '.env')

function readEnv(name) {
  if (!fs.existsSync(envPath)) return ''
  const text = fs.readFileSync(envPath, 'utf8')
  const match = text.match(new RegExp('^' + name + '=(.*)$', 'm'))
  return match ? match[1].trim() : ''
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function handle(req, res) {
  if (req.method !== 'GET') {
    send(res, 405, { error: 'method_not_allowed' })
    return
  }
  const url = readEnv('N8N_DASHBOARD_WEBHOOK_URL')
  const secret = readEnv('N8N_DASHBOARD_READ_SECRET')
  if (!url || !secret) {
    send(res, 503, { error: 'dashboard_not_configured' })
    return
  }
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'content-type': 'application/json',
        'x-career-compass-read': secret,
      },
      body: '{}',
      signal: AbortSignal.timeout(25000),
    })
    if (response.status >= 300 && response.status < 400) {
      send(res, 502, { error: 'dashboard_redirected' })
      return
    }
    const text = await response.text()
    let payload
    try {
      payload = JSON.parse(text)
    } catch {
      send(res, 502, { error: 'dashboard_unreadable' })
      return
    }
    const reading = payload && payload.result && Array.isArray(payload.result.jobs)
      ? payload.result
      : payload
    if (!reading || !Array.isArray(reading.jobs)) {
      send(res, response.ok ? 502 : response.status, { error: 'dashboard_unreadable' })
      return
    }
    send(res, 200, reading)
  } catch {
    send(res, 502, { error: 'dashboard_unreachable' })
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => {
      chunks.push(chunk)
      if (Buffer.concat(chunks).length > 20000) reject(new Error('invalid_body'))
    })
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8')
      if (!text) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(text))
      } catch {
        reject(new Error('invalid_body'))
      }
    })
    req.on('error', reject)
  })
}

async function handleLearning(req, res) {
  if (req.method !== 'POST') {
    send(res, 405, { error: 'method_not_allowed' })
    return
  }
  const url = readEnv('N8N_LEARNING_WEBHOOK_URL')
  const secret = readEnv('N8N_DASHBOARD_READ_SECRET')
  if (!url || !secret) {
    send(res, 503, { error: 'learning_not_configured' })
    return
  }
  let request
  try {
    request = loadLearningValidator()(await readBody(req))
  } catch {
    send(res, 400, { error: 'invalid_body' })
    return
  }
  if (request.error) {
    send(res, 400, { error: request.error })
    return
  }
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'content-type': 'application/json',
        'x-career-compass-read': secret,
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(60000),
    })
    if (response.status >= 300 && response.status < 400) {
      send(res, 502, { error: 'learning_redirected' })
      return
    }
    const text = await response.text()
    let payload
    try {
      payload = JSON.parse(text)
    } catch {
      send(res, 502, { error: 'learning_unreadable' })
      return
    }
    const result = payload && payload.result && typeof payload.result === 'object' ? payload.result : payload
    send(res, response.ok ? 200 : response.status, result && typeof result === 'object' ? result : { error: 'learning_unreadable' })
  } catch {
    send(res, 502, { error: 'learning_unreachable' })
  }
}

export function dashboardApi() {
  const attach = (server) => {
    server.middlewares.use('/api/dashboard', (req, res) => {
      handle(req, res)
    })
    server.middlewares.use('/api/learning', (req, res) => {
      handleLearning(req, res)
    })
    server.middlewares.use('/api/profile', (req, res) => {
      handleProfile(req, res)
    })
    server.middlewares.use('/api/report', (req, res) => {
      handleReport(req, res).catch(() => {
        if (!res.headersSent) {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'report_handler_failed' }))
        }
      })
    })
  }
  return {
    name: 'career-compass-dashboard-api',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}
