import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { classifyUrl } = require('../../scoring/url-guard.js')
const { humanTextFromCode } = require('../../scoring/page-text.js')

const MAX_PAGE = 150000

function stripHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 12000)
}

async function readPublicText(raw, hops = 0) {
  const target = await classifyUrl(raw)
  if (!target.ok) return { error: target.reason || 'blocked_url' }
  if (target.kind !== 'portfolio') return { error: 'not_a_portfolio' }
  let response
  try {
    response = await fetch(target.normalized, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        accept: 'text/html,text/plain;q=0.9',
        'user-agent': 'Career-Compass',
      },
      signal: AbortSignal.timeout(8000),
    })
  } catch (error) {
    const code = String(error && error.cause && error.cause.code || error.code || '')
    if (/CERT|TLS|SSL|UNABLE_TO_VERIFY/.test(code)) return { error: 'tls_failed' }
    return { error: 'page_unavailable' }
  }
  if (response.status >= 300 && response.status < 400) {
    if (hops >= 2) return { error: 'too_many_redirects' }
    const location = response.headers.get('location')
    if (!location) return { error: 'redirect_missing' }
    return readPublicText(new URL(location, target.normalized).href, hops + 1)
  }
  if (!response.ok) return { error: 'page_unavailable' }
  const type = response.headers.get('content-type') || ''
  if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) return { error: 'unsupported_page' }
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > MAX_PAGE) return { error: 'page_too_large' }
  const reader = response.body && response.body.getReader ? response.body.getReader() : null
  if (!reader) return { error: 'page_unavailable' }
  const chunks = []
  let size = 0
  while (true) {
    const step = await reader.read()
    if (step.done) break
    size += step.value.length
    if (size > MAX_PAGE) {
      await reader.cancel()
      return { error: 'page_too_large' }
    }
    chunks.push(Buffer.from(step.value))
  }
  const bytes = Buffer.concat(chunks)
  const html = bytes.toString('utf8')
  const visible = stripHtml(html)
  if (visible.length >= 80) return { text: visible, url: target.normalized }
  const scriptUrl = sameOriginAsset(html, target.normalized)
  if (!scriptUrl) return visible ? { text: visible, url: target.normalized } : { error: 'javascript_shell' }
  const scriptTarget = await classifyUrl(scriptUrl)
  if (!scriptTarget.ok) return { error: 'javascript_shell' }
  const scriptText = await readScript(scriptTarget.normalized)
  if (!scriptText) return { error: 'javascript_shell' }
  const readable = humanTextFromCode(scriptText)
  return readable.length >= 80
    ? { text: readable.slice(0, 12000), url: target.normalized }
    : { error: 'javascript_shell' }
}

function sameOriginAsset(html, pageUrl) {
  const sources = [...String(html || '').matchAll(/<script[^>]+src=["']([^"']+\.js)["']/gi)].map((match) => match[1])
  if (sources.length !== 1) return ''
  try {
    const asset = new URL(sources[0], pageUrl)
    const page = new URL(pageUrl)
    if (asset.origin !== page.origin || !asset.pathname.startsWith('/assets/') || asset.pathname.includes('..')) return ''
    return asset.href
  } catch {
    return ''
  }
}

async function readScript(url) {
  let response
  try {
    response = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      headers: { accept: 'text/javascript,*/*;q=0.8', 'user-agent': 'Career-Compass' },
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return ''
  }
  if (response.status !== 200) return ''
  const declared = Number(response.headers.get('content-length') || 0)
  if (declared > 800000) return ''
  const reader = response.body && response.body.getReader ? response.body.getReader() : null
  if (!reader) return ''
  const chunks = []
  let size = 0
  while (true) {
    const step = await reader.read()
    if (step.done) break
    size += step.value.length
    if (size > 800000) {
      await reader.cancel()
      return ''
    }
    chunks.push(Buffer.from(step.value))
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function readGithub(raw) {
  const target = await classifyUrl(raw)
  if (!target.ok || target.kind !== 'github') return { error: target.reason || 'invalid_github' }
  let response
  try {
    response = await fetch(`https://api.github.com/users/${encodeURIComponent(target.login)}/repos?per_page=30&sort=updated&type=owner`, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'Career-Compass',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return { error: 'github_unavailable', url: target.normalized }
  }
  if (response.status === 404) return { error: 'not_accessible', url: target.normalized }
  if (!response.ok) return { error: 'github_unavailable', url: target.normalized }
  const repos = await response.json()
  if (!Array.isArray(repos)) return { error: 'github_unavailable', url: target.normalized }
  const owned = repos.filter((repo) => repo && repo.fork !== true && repo.owner && repo.owner.login === target.login).slice(0, 4)
  const excerpts = new Map()
  for (const repo of owned) {
    const excerpt = await readGithubReadme(target.login, repo.name)
    if (excerpt) excerpts.set(repo.name, excerpt)
  }
  return {
    url: target.normalized,
    login: target.login,
    repos: repos.map((repo) => ({
      name: repo && repo.name,
      owner: repo && repo.owner && repo.owner.login,
      fork: repo && repo.fork === true,
      language: repo && repo.language,
      description: repo && repo.description,
      html_url: repo && repo.html_url,
      readme_excerpt: excerpts.get(repo && repo.name) || '',
    })),
  }
}

async function readGithubReadme(login, name) {
  if (!/^[A-Za-z0-9-]+$/.test(login) || !/^[A-Za-z0-9._-]+$/.test(name)) return ''
  let response
  try {
    response = await fetch(`https://api.github.com/repos/${encodeURIComponent(login)}/${encodeURIComponent(name)}/readme`, {
      headers: {
        accept: 'application/vnd.github.raw',
        'user-agent': 'Career-Compass',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    return ''
  }
  if (response.status !== 200) return ''
  const text = await response.text()
  return text.replace(/[#>*_`\-\[\]()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700)
}

export { readPublicText, readGithub }
