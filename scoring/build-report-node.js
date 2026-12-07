const fs = require('fs')
const path = require('path')
const report = fs.readFileSync(path.join(__dirname, 'weekly-report.js'), 'utf8')
  .replace(/\r?\nmodule\.exports = \{[\s\S]*$/, '\n')
const wrapper = `
const row = $json.result || $json;
const facts = row && row.report ? row : {};
let status = 'prepared';
let errorNote = null;
if (!facts.week_key) {
  status = 'failed';
  errorNote = 'report facts were missing';
} else if (facts.already_sent === true) status = 'skipped_duplicate';
else if (!facts.destination_email) status = 'skipped_no_recipient';
let rendered = { subject: '', html: '' };
if (status === 'prepared') {
  try { rendered = renderWeeklyReport(facts.report || {}); }
  catch (error) { status = 'failed'; errorNote = 'report could not be rendered'; }
}
function ran(name) {
  try { return $(name).isExecuted === true; } catch (error) { return false; }
}
const allowSend = status === 'prepared' && ran('Sunday Learning Plan');
return [{ json: {
  week_key: facts.week_key || null,
  plan_sha256: facts.plan_sha256 || null,
  status,
  error_note: errorNote,
  subject: rendered.subject,
  html: rendered.html,
  destination_email: status === 'prepared' ? (facts.destination_email || null) : null,
  allow_send: allowSend,
} }];
`
fs.writeFileSync(path.join(__dirname, 'weekly-report-node.js'), report + wrapper)
console.log('wrote weekly-report-node.js')
