const dns = require('dns').promises
const net = require('net')

function isPrivateIp(ip) {
  const version = net.isIP(ip)
  if (!version) return false
  if (version === 4) {
    const parts = ip.split('.').map(Number)
    const a = parts[0]
    const b = parts[1]
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true
    if (a >= 224) return true
    return false
  }
  if (version === 6) {
    const lower = ip.toLowerCase()
    if (lower === '::1' || lower === '::') return true
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateIp(mapped[1])
    return false
  }
  return true
}

function hostBlocked(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '')
  if (!host || host === 'localhost' || host.endsWith('.localhost')) return true
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localdomain')) return true
  if (host === 'metadata.google.internal') return true
  return false
}

async function publicAddresses(hostname) {
  if (net.isIP(hostname)) {
    return isPrivateIp(hostname) ? [] : [hostname]
  }
  const records = await dns.lookup(hostname, { all: true, verbatim: true })
  const addresses = records.map((record) => record.address)
  if (!addresses.length || addresses.some(isPrivateIp)) return []
  return addresses
}

function parseUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return { ok: false, reason: 'missing_url' }
  let parsed
  try {
    parsed = new URL(raw.trim())
  } catch {
    return { ok: false, reason: 'invalid_url' }
  }
  if (parsed.protocol !== 'https:') return { ok: false, reason: 'https_required' }
  if (parsed.username || parsed.password) return { ok: false, reason: 'credentials_in_url' }
  if (parsed.port && parsed.port !== '443') return { ok: false, reason: 'port_not_allowed' }
  const hostname = parsed.hostname.toLowerCase()
  if (hostBlocked(hostname) || isPrivateIp(hostname)) return { ok: false, reason: 'blocked_host' }
  const path = parsed.pathname.replace(/\/+$/, '') || '/'
  const normalized = `https://${hostname}${path}${parsed.search}`
  if (hostname === 'github.com') {
    const match = path.match(/^\/([A-Za-z0-9-]{1,39})(?:\/[A-Za-z0-9._-]+)?$/)
    if (!match || match[1] === 'settings' || match[1] === 'login') return { ok: false, reason: 'github_user_missing' }
    return { ok: true, kind: 'github', normalized, login: match[1], hostname }
  }
  if (hostname === 'www.linkedin.com' || hostname === 'linkedin.com') {
    if (!/^\/(in|pub)\//.test(path)) return { ok: false, reason: 'linkedin_profile_missing' }
    return { ok: true, kind: 'linkedin', normalized: `https://www.linkedin.com${path}`, hostname: 'www.linkedin.com' }
  }
  if (hostname.endsWith('.github.com') || hostname === 'api.github.com') {
    return { ok: false, reason: 'github_host_not_profile' }
  }
  return { ok: true, kind: 'portfolio', normalized, hostname }
}

async function classifyUrl(raw) {
  const parsed = parseUrl(raw)
  if (!parsed.ok) return parsed
  let addresses
  try {
    addresses = await publicAddresses(parsed.hostname)
  } catch {
    return { ok: false, reason: 'dns_failed' }
  }
  if (!addresses.length) return { ok: false, reason: 'blocked_address' }
  return { ...parsed, addresses }
}

module.exports = { classifyUrl, parseUrl, isPrivateIp, hostBlocked, publicAddresses }
