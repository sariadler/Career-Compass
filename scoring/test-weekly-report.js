const assert = require('assert')
const { renderWeeklyReport, validateReportEmail, httpsUrl } = require('./weekly-report')

const rendered = renderWeeklyReport({
  period: { start_label: '30.11.2026', end_label: '06.12.2026' },
  counts: { collected: 14, relevant: 5, scored: 8 },
  top_jobs: [
    { company: 'Example Co', title: 'Junior Developer', score: 70, apply_url: 'https://example.com/jobs/1' },
    { company: 'Second Co', title: 'Backend Developer', score: 60, apply_url: 'http://example.com/insecure' },
  ],
  demanded_skills: [{ name: 'React', job_count: 3 }],
  missions: [{ skill: 'React', hours: 4, resources: [{ name: 'React Learn', url: 'https://react.dev/learn' }] }],
  budget: { hours: 8, scheduled_hours: 8 },
  practice: { goal: 'להוסיף שימוש אחד ב-React.', steps: ['להריץ פעם אחת'], estimated_hours: 4, skills: ['React'] },
  progress: { current_completed: false, current_skill: 'React', earlier: [{ skill: 'GitHub Copilot', completed: true }] },
})

assert.strictEqual(rendered.subject.includes('30.11.2026'), true)
assert.strictEqual(rendered.html.includes('lang="he"'), true)
assert.strictEqual(rendered.html.includes('dir="rtl"'), true)
assert.strictEqual(rendered.html.includes('direction:rtl'), true)
assert.strictEqual(rendered.html.includes('text-align:right'), true)
assert.strictEqual(rendered.html.includes('dir="ltr" lang="en" style="direction:ltr; unicode-bidi:isolate; text-align:right;font-size:18px;line-height:1.4;color:#102F33;font-weight:700;">Junior Developer'), true)
assert.strictEqual(rendered.html.includes('text-align:right;margin-top:4px;color:#182124;">Example Co'), true)
assert.strictEqual(rendered.html.includes('>React<'), true)
assert.strictEqual(rendered.html.includes('אינו סיכוי להתקבל'), true)
assert.strictEqual(rendered.html.includes('אינו מייצג את שוק העבודה'), true)
assert.strictEqual(rendered.html.includes('https://example.com/jobs/1'), true)
assert.strictEqual(rendered.html.includes('http://example.com'), false)
assert.strictEqual(rendered.html.includes('localhost'), false)
assert.strictEqual(rendered.html.includes('React Learn'), true)
assert.strictEqual(rendered.html.includes('GitHub Copilot'), true)
assert.strictEqual(rendered.html.includes('14'), true)

const empty = renderWeeklyReport({ counts: {}, top_jobs: [], missions: [], practice: null, progress: {} })
assert.strictEqual(empty.html.includes('אין כרגע שלוש משרות'), true)
assert.strictEqual(empty.html.includes('לא נשמרה המלצת למידה'), true)
assert.strictEqual(empty.html.includes('לא נשמרה משימה מעשית'), true)
assert.strictEqual(validateReportEmail('person@example.com').email, 'person@example.com')
assert.strictEqual(validateReportEmail('').email, null)
assert.strictEqual(validateReportEmail('not-an-email').error, 'invalid_email')
assert.strictEqual(httpsUrl('https://react.dev/learn'), 'https://react.dev/learn')
assert.strictEqual(httpsUrl('http://127.0.0.1/report'), '')

console.log('weekly report tests passed')
