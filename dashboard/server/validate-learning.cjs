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
  if (body.action === 'set_skill') {
    const skill = typeof body.skill === 'string' ? body.skill.trim() : ''
    if (!skill || skill.length > 80) return { error: 'invalid_skill' }
    if (!['not_started', 'in_progress', 'completed'].includes(body.status)) return { error: 'invalid_status' }
    if (body.activity && !['study', 'practice', 'project'].includes(body.activity)) return { error: 'invalid_activity' }
    if (typeof body.plan_sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(body.plan_sha256)) return { error: 'invalid_plan' }
    const textField = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
    const url = textField(body.url, 300)
    if (url && !/^https:\/\//.test(url)) return { error: 'invalid_url' }
    return {
      action: 'set_skill',
      plan_sha256: body.plan_sha256,
      patch: {
        skill,
        status: body.status,
        activity: body.activity || 'study',
        learned_he: textField(body.learned_he, 400),
        practiced_he: textField(body.practiced_he, 400),
        project_name: textField(body.project_name, 120),
        output_he: textField(body.output_he, 400),
        url,
      },
    }
  }
  if (body.action === 'cv_draft') {
    const skill = typeof body.skill === 'string' ? body.skill.trim() : ''
    if (!skill || skill.length > 80) return { error: 'invalid_skill' }
    if (body.status !== 'completed') return { error: 'invalid_status' }
    if (body.activity && !['study', 'practice', 'project'].includes(body.activity)) return { error: 'invalid_activity' }
    const textField = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
    const url = textField(body.url, 300)
    if (url && !/^https:\/\//.test(url)) return { error: 'invalid_url' }
    const patch = {
      skill,
      status: 'completed',
      activity: body.activity || 'study',
      learned_he: textField(body.learned_he, 400),
      practiced_he: textField(body.practiced_he, 400),
      project_name: textField(body.project_name, 120),
      output_he: textField(body.output_he, 400),
      url,
    }
    if (![patch.learned_he, patch.practiced_he, patch.project_name, patch.output_he].some(Boolean)) {
      return { error: 'not_enough' }
    }
    return { action: 'cv_draft', patch }
  }
  if (body.action === 'mark_profile') {
    const skill = typeof body.skill === 'string' ? body.skill.trim() : ''
    if (!skill || skill.length > 80) return { error: 'invalid_skill' }
    return { action: 'mark_profile', skill }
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
