const crypto = require('crypto')
const { scorePersonalMatch } = require('./personal-match')

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

function sha256(value) {
  return crypto.createHash('sha256').update(stable(value)).digest('hex')
}

function gapsFromMatch(match) {
  if (!match) return []
  return [
    ...(match.missing_required_skills || []).map((skill) => ({ skill_name: skill, priority: 'required' })),
    ...(match.missing_unspecified_skills || []).map((skill) => ({ skill_name: skill, priority: 'unspecified' })),
    ...(match.missing_preferred_skills || []).map((skill) => ({ skill_name: skill, priority: 'preferred' })),
  ]
}

function rescoreJobs(profile, jobs) {
  const results = []
  for (const job of jobs || []) {
    const scored = scorePersonalMatch(job, profile)
    if (scored.general_fit_quote_verified !== true || !scored.personal_match) continue
    results.push({
      source: job.source,
      external_id: job.external_id,
      personal_match: scored.personal_match,
      personal_match_reason: scored.personal_match_reason,
      general_early_career_fit: scored.general_early_career_fit,
      general_fit_quote_verified: true,
      quote_failures: scored.quote_failures || [],
      requirements_not_extracted: scored.requirements_not_extracted || [],
      skill_gaps: gapsFromMatch(scored.personal_match),
      score_sha256: sha256({
        analysis: scored.analysis,
        personal_match: scored.personal_match,
        personal_match_reason: scored.personal_match_reason,
        general_early_career_fit: scored.general_early_career_fit,
        general_fit_quote_verified: true,
      }),
    })
  }
  return results
}

module.exports = { rescoreJobs }
