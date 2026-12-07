import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const validatePath = require.resolve('./validate-learning.cjs')
const reportPath = require.resolve('../../scoring/weekly-report.js')

function loadReportTools() {
  delete require.cache[validatePath]
  delete require.cache[reportPath]
  return {
    validateLearningRequest: require('./validate-learning.cjs').validateLearningRequest,
    renderWeeklyReport: require('../../scoring/weekly-report.js').renderWeeklyReport,
  }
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

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('body_too_large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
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

async function callLearning(payload) {
  const url = readEnv('N8N_LEARNING_WEBHOOK_URL')
  const secret = readEnv('N8N_DASHBOARD_READ_SECRET')
  if (!url || !secret) return { error: 'learning_not_configured', status: 503 }
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/json',
      'x-career-compass-read': secret,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  })
  if (response.status >= 300 && response.status < 400) return { error: 'learning_redirected', status: 502 }
  const text = await response.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return { error: 'learning_unreadable', status: 502 }
  }
  if (!response.ok) return { error: (body && body.error) || 'learning_failed', status: response.status }
  return { body }
}

export async function handleReport(req, res) {
  if (req.method !== 'POST') {
    send(res, 405, { error: 'method_not_allowed' })
    return
  }
  const { validateLearningRequest, renderWeeklyReport } = loadReportTools()
  let request
  try {
    request = validateLearningRequest(await readBody(req, 20000))
  } catch {
    send(res, 400, { error: 'invalid_body' })
    return
  }
  if (request.error) {
    send(res, 400, { error: request.error })
    return
  }
  if (request.action !== 'set_report_email' && request.action !== 'report_facts') {
    send(res, 400, { error: 'invalid_action' })
    return
  }
  try {
    const called = await callLearning(request)
    if (called.error) {
      send(res, called.status || 502, { error: called.error })
      return
    }
    if (request.action === 'set_report_email') {
      send(res, 200, {
        saved: called.body && called.body.saved === true,
        destination_set: Boolean(called.body && called.body.destination_set),
      })
      return
    }
    const report = called.body && called.body.report
    if (!report || typeof report !== 'object') {
      send(res, 502, { error: 'report_missing' })
      return
    }
    const rendered = renderWeeklyReport(report)
    send(res, 200, {
      subject: rendered.subject,
      html: rendered.html,
      destination_set: Boolean(called.body.destination_set),
      already_sent: called.body.already_sent === true,
    })
  } catch {
    send(res, 502, { error: 'report_unreachable' })
  }
}
