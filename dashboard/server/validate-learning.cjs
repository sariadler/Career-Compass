const { validateReportEmail } = require('../../scoring/weekly-report.js')

function validateLearningRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'invalid_body' }
  if (body.action === 'set_hours') {
    if (body.weekly_hours === null) return { action: 'set_hours', hoursText: 'null' }
    if (!Number.isInteger(body.weekly_hours) || body.weekly_hours < 0 || body.weekly_hours > 40) {
      return { error: 'invalid_hours' }
    }
    return { action: 'set_hours', hoursText: String(body.weekly_hours) }
  }
  if (body.action === 'set_progress') {
    if (typeof body.plan_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(body.plan_sha256)) return { error: 'invalid_plan' }
    if (typeof body.completed !== 'boolean') return { error: 'invalid_completed' }
    return { action: 'set_progress', plan_sha256: body.plan_sha256, completed: body.completed }
  }
  if (body.action === 'refresh_plan') return { action: 'refresh_plan' }
  if (body.action === 'report_facts') return { action: 'report_facts' }
  if (body.action === 'set_report_email') {
    const checked = validateReportEmail(body.destination_email)
    if (checked.error) return { error: checked.error }
    return { action: 'set_report_email', emailText: checked.email == null ? 'null' : checked.email }
  }
  return { error: 'invalid_action' }
}

module.exports = { validateLearningRequest }
