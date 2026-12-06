import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { extractUpload } from './extract-file.js'
import { readGithub, readPublicText } from './public-source.js'

const require = createRequire(import.meta.url)
const {
  extractionFromModel,
  rowsFromExtraction,
  githubProjects,
  mergeParts,
  validateApprovedBody,
} = require('../../scoring/profile-draft.js')
const { rescoreJobs } = require('../../scoring/rescore.js')
const { parseUrl } = require('../../scoring/url-guard.js')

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

async function callProfile(action, payload) {
  const url = readEnv('N8N_PROFILE_WEBHOOK_URL')
  const secret = readEnv('N8N_DASHBOARD_READ_SECRET')
  if (!url || !secret) return { error: 'profile_not_configured', status: 503 }
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/json',
      'x-career-compass-read': secret,
    },
    body: JSON.stringify({ action, ...payload }),
    signal: AbortSignal.timeout(90000),
  })
  if (response.status >= 300 && response.status < 400) return { error: 'profile_redirected', status: 502 }
  const text = await response.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    return { error: 'profile_unreadable', status: 502 }
  }
  const result = body && body.result && typeof body.result === 'object' ? body.result : body
  if (!response.ok) return { error: (result && result.error) || 'profile_failed', status: response.status }
  return { result }
}

async function extractText(text, source) {
  const called = await callProfile('extract', { text: String(text || '').slice(0, 20000), source })
  if (called.error) return called
  const extraction = extractionFromModel(called.result && called.result.extraction)
  return { part: rowsFromExtraction(extraction, source), extraction }
}

function sourceRecord(kind, url, status, note) {
  return { kind, url: url || null, analysis_status: status, note: note || null }
}

function portfolioNote(error) {
  const notes = {
    tls_failed: 'אימות TLS נכשל. הבדיקה לא הוחלשה.',
    page_unavailable: 'האתר לא נענה.',
    empty_page: 'העמוד נפתח, ולא נמצא בו טקסט.',
    javascript_shell: 'העמוד נפתח, אבל התוכן נטען ב-JavaScript ולא נמצא בו טקסט מקצועי.',
    unsupported_page: 'התשובה אינה עמוד טקסט.',
    page_too_large: 'העמוד גדול מדי לקריאה.',
    blocked_url: 'הכתובת נחסמה.',
    too_many_redirects: 'יותר מדי הפניות.',
    redirect_missing: 'הפניה בלי יעד.',
  }
  return notes[error] || 'האתר לא נותח.'
}

export async function handleProfile(req, res) {
  if (req.method !== 'POST') {
    send(res, 405, { error: 'method_not_allowed' })
    return
  }
  let request
  try {
    request = await readBody(req, 6 * 1024 * 1024)
  } catch {
    send(res, 400, { error: 'invalid_body' })
    return
  }
  try {
    if (request.action === 'analyze') {
      const parts = []
      const sources = []
      const stages = []
      if (request.file && request.file.content_base64) {
        const buffer = Buffer.from(String(request.file.content_base64), 'base64')
        const extracted = await extractUpload(buffer)
        if (extracted.error) {
          send(res, 400, { error: extracted.error, stage: 'cv' })
          return
        }
        stages.push('cv_read')
        const modeled = await extractText(extracted.text, 'קורות חיים')
        if (modeled.error) {
          send(res, modeled.status || 502, { error: modeled.error, stage: 'cv' })
          return
        }
        parts.push(modeled.part)
        sources.push(sourceRecord('cv', null, 'analyzed', `${extracted.format === 'docx' ? 'DOCX' : 'PDF'}. ${(modeled.part.projects || []).length} פרויקטים, ${(modeled.part.evidence || []).length} עדויות.`))
        stages.push('cv_extracted')
      }
      if (!parts.length && !request.github_url && !request.portfolio_url && !request.linkedin_url) {
        send(res, 400, { error: 'cv_required' })
        return
      }
      if (request.github_url) {
        const github = await readGithub(request.github_url)
        if (github.error) {
          sources.push(sourceRecord('github', null, github.error === 'not_accessible' ? 'not_accessible' : 'failed', 'ניתוח GitHub לא הושלם'))
          stages.push('github_failed')
        } else {
          const shaped = githubProjects(github.repos, github.login)
          const useful = shaped.projects.some((project) => project.summary) || shaped.evidence.length
          parts.push({ projects: shaped.projects, evidence: shaped.evidence, software_developer_employment: null })
          const notes = [
            `${shaped.projects.length} מאגרים בבעלות`,
            shaped.readmes ? `${shaped.readmes} README נקראו` : 'לא נמצא README',
            'שפת מאגר לא נכנסת לציון',
          ]
          if (shaped.forks_not_attributed.length) notes.unshift(`${shaped.forks_not_attributed.length} Forks לא יוחסו`)
          if (!useful) notes.push('נקראה רשימת המאגרים, בלי תיאור מקצועי')
          sources.push(sourceRecord('github', github.url, 'analyzed', notes.join('. ')))
          stages.push('github_read')
        }
      }
      if (request.portfolio_url) {
        const page = await readPublicText(request.portfolio_url)
        if (page.error) {
          sources.push(sourceRecord('portfolio', null, 'failed', portfolioNote(page.error)))
          stages.push('portfolio_failed')
        } else {
          const modeled = await extractText(page.text, 'Portfolio')
          if (modeled.error) {
            sources.push(sourceRecord('portfolio', page.url, 'failed', 'חילוץ האתר נכשל'))
            stages.push('portfolio_failed')
          } else {
            const found = modeled.part && (
              modeled.part.education
              || (modeled.part.projects || []).length
              || (modeled.part.professional_skills || []).length
              || (modeled.part.stated_skills || []).length
            )
            parts.push(modeled.part)
            const projectCount = (modeled.part.projects || []).length
            const skillCount = (modeled.part.evidence || []).length
            sources.push(sourceRecord(
              'portfolio',
              page.url,
              'analyzed',
              found
                ? `נוסף מידע מקצועי: ${projectCount} פרויקטים, ${skillCount} עדויות.`
                : 'העמוד נקרא, ולא נמצאו בו עובדות מקצועיות.',
            ))
            stages.push('portfolio_extracted')
          }
        }
      }
      if (request.linkedin_url) {
        const parsed = parseUrl(request.linkedin_url)
        if (!parsed.ok || parsed.kind !== 'linkedin') {
          sources.push(sourceRecord('linkedin', null, 'failed', 'הקישור אינו פרופיל LinkedIn'))
        } else {
          sources.push(sourceRecord('linkedin', parsed.normalized, 'link_only', 'הקישור נשמר. הפרופיל לא נותח.'))
        }
        stages.push('linkedin_saved')
      }
      if (!parts.length) {
        send(res, 400, { error: 'nothing_extracted', sources, stages })
        return
      }
      const draft = mergeParts(parts.filter(Boolean))
      send(res, 200, { draft, sources, stages })
      return
    }
    if (request.action === 'approve') {
      const approved = validateApprovedBody(request.body)
      if (approved.error) {
        send(res, 400, { error: approved.error })
        return
      }
      const sources = Array.isArray(request.sources) ? request.sources.slice(0, 8) : []
      const saved = await callProfile('save_profile', { payload: { body: approved.body, sources } })
      if (saved.error) {
        send(res, saved.status || 502, { error: saved.error, stage: 'save' })
        return
      }
      const loaded = await callProfile('load_inputs', {})
      if (loaded.error || !loaded.result || !Array.isArray(loaded.result.jobs)) {
        send(res, 200, {
          saved: saved.result,
          rescore: { error: loaded.error || 'scores_not_loaded' },
          stages: ['saved', 'rescore_failed'],
        })
        return
      }
      const results = rescoreJobs(approved.body, loaded.result.jobs)
      const written = await callProfile('save_scores', {
        payload: { profile_id: saved.result.id, results },
      })
      let plan = null
      if (!written.error) {
        const learningUrl = readEnv('N8N_LEARNING_WEBHOOK_URL')
        const secret = readEnv('N8N_DASHBOARD_READ_SECRET')
        if (learningUrl && secret) {
          const response = await fetch(learningUrl, {
            method: 'POST',
            redirect: 'manual',
            headers: {
              'content-type': 'application/json',
              'x-career-compass-read': secret,
            },
            body: JSON.stringify({ action: 'refresh_plan' }),
            signal: AbortSignal.timeout(60000),
          })
          plan = { refreshed: response.ok }
        }
      }
      send(res, 200, {
        saved: saved.result,
        rescore: written.error ? { error: written.error } : written.result,
        verified_scores: results.length,
        plan,
        stages: ['saved', written.error ? 'rescore_failed' : 'rescored'],
      })
      return
    }
    send(res, 400, { error: 'invalid_action' })
  } catch {
    send(res, 502, { error: 'profile_unreachable' })
  }
}
