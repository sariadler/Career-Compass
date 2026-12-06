function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function httpsUrl(value) {
  const url = String(value || '').trim()
  if (!/^https:\/\/\S+$/i.test(url)) return ''
  if (/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(url)) return ''
  return url
}

function numberOrNull(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^[0-9]+$/.test(value)) return Number(value)
  return null
}

function list(value) {
  return Array.isArray(value) ? value : []
}

function validateReportEmail(value) {
  if (value == null || String(value).trim() === '') return { email: null }
  const email = String(value).trim()
  if (email.length > 254 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
    return { error: 'invalid_email' }
  }
  return { email }
}

function renderWeeklyReport(report) {
  const data = report && typeof report === 'object' ? report : {}
  const counts = data.counts || {}
  const collected = numberOrNull(counts.collected)
  const relevant = numberOrNull(counts.relevant)
  const scored = numberOrNull(counts.scored)
  const jobs = list(data.top_jobs).filter((job) => job && job.company && job.title && numberOrNull(job.score) != null).slice(0, 3)
  const skills = list(data.demanded_skills).filter((skill) => skill && skill.name && numberOrNull(skill.job_count) != null).slice(0, 8)
  const missions = list(data.missions)
  const practice = data.practice && typeof data.practice === 'object' ? data.practice : null
  const progress = data.progress && typeof data.progress === 'object' ? data.progress : {}
  const budget = data.budget && typeof data.budget === 'object' ? data.budget : {}
  const period = data.period || {}
  const start = period.start_label || ''
  const end = period.end_label || ''
  const range = start && end ? `${start} עד ${end}` : 'הטווח לא נשמר'

  const jobRows = jobs.length
    ? jobs.map((job) => {
      const link = httpsUrl(job.apply_url)
      const linkHtml = link
        ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener" style="color:#0F5E56;font-weight:700;">למשרה</a>`
        : '<span style="color:#5C6970;">אין קישור שמור</span>'
      return `<tr>
        <td style="padding:14px 0;border-top:1px solid #E6E1D8;">
          <div style="font-size:18px;line-height:1.4;color:#102F33;font-weight:700;">${escapeHtml(job.title)}</div>
          <div style="margin-top:4px;color:#182124;">${escapeHtml(job.company)}</div>
          <div style="margin-top:8px;color:#102F33;">ציון התאמה <b>${escapeHtml(job.score)}</b> מתוך 100. ${linkHtml}</div>
        </td>
      </tr>`
    }).join('')
    : `<tr><td style="padding:14px 0;color:#182124;">אין כרגע שלוש משרות עם ציון מאומת להצגה. לא הושלמו משרות חסרות.</td></tr>`

  const skillRows = skills.length
    ? skills.map((skill) => `<li style="margin:0 0 8px;">${escapeHtml(skill.name)} · ${escapeHtml(skill.job_count)} משרות במדגם השמור</li>`).join('')
    : '<li style="margin:0;">במשרות הרלוונטיות השמורות לא נמצאה רשימת כישורים להצגה.</li>'

  const missionRows = missions.length
    ? missions.map((mission) => {
      const resources = list(mission.resources).map((resource) => {
        const link = httpsUrl(resource && resource.url)
        if (!link || !resource.name) return ''
        return `<div style="margin-top:6px;"><a href="${escapeHtml(link)}" target="_blank" rel="noopener" style="color:#0F5E56;">${escapeHtml(resource.name)}</a></div>`
      }).join('')
      const hours = numberOrNull(mission.hours)
      const hoursText = hours == null ? 'אין הערכת שעות שמורה לכישור הזה.' : `הערכת התרגול הראשון: ${hours} שעות. זו הנחה, לא מדידה.`
      return `<tr><td style="padding:12px 0;border-top:1px solid #E6E1D8;">
        <div style="font-weight:700;color:#102F33;">${escapeHtml(mission.skill || 'כישור בלי שם שמור')}</div>
        <div style="margin-top:4px;">${escapeHtml(hoursText)}</div>
        ${resources || '<div style="margin-top:6px;color:#5C6970;">אין מקור למידה מאומת לכישור הזה, ולכן לא נוסף קישור.</div>'}
      </td></tr>`
    }).join('')
    : '<tr><td style="padding:12px 0;">לא נשמרה המלצת למידה לשבוע הזה.</td></tr>'

  const budgetHours = numberOrNull(budget.hours)
  const scheduled = numberOrNull(budget.scheduled_hours)
  const budgetText = budgetHours == null
    ? 'לא נשמר תקציב שעות. המסלול לא מניח כמה זמן פנוי יש.'
    : `התקציב השמור הוא ${budgetHours} שעות.${scheduled == null ? '' : ` השעות ששובצו במסלול: ${scheduled}.`}`

  const steps = practice ? list(practice.steps) : []
  const practiceHours = practice ? numberOrNull(practice.estimated_hours) : null
  const practiceHtml = practice && practice.goal
    ? `<p style="margin:0 0 8px;">${escapeHtml(practice.goal)}</p>
      ${steps.length ? `<ol style="margin:0;padding:0 18px 0 0;">${steps.map((step) => `<li style="margin:0 0 6px;">${escapeHtml(step)}</li>`).join('')}</ol>` : ''}
      <p style="margin:8px 0 0;">${practiceHours == null ? 'אין הערכת זמן שמורה למשימה.' : `הערכת המשימה: ${practiceHours} שעות, והן כלולות בהערכת הכישור הראשון ולא נספרות שוב.`}</p>`
    : '<p style="margin:0;">לא נשמרה משימה מעשית לשבוע הזה.</p>'

  const earlier = list(progress.earlier).filter((item) => item && item.skill && item.completed === true)
  const currentSkill = progress.current_skill || (practice && list(practice.skills)[0]) || ''
  const progressHtml = progress.current_completed === true
    ? `<p style="margin:0;">המשימה הנוכחית${currentSkill ? ` ב-${escapeHtml(currentSkill)}` : ''} סומנה כבוצעה. הסימון אינו הוכחה לשליטה, וציון ההתאמה לא משתנה.</p>`
    : `<p style="margin:0;">למשימה של השבוע${currentSkill ? ` ב-${escapeHtml(currentSkill)}` : ''} אין סימון השלמה.</p>
      ${earlier.length ? `<p style="margin:8px 0 0;">בהיסטוריה סומן תרגול קודם כבוצע: ${earlier.map((item) => escapeHtml(item.skill)).join(', ')}. זה לא חל על המשימה הנוכחית.</p>` : ''}`

  const subject = `מצפן קריירה · הדוח השבועי ${range}`
  const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F8F7F3;color:#182124;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F7F3;">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFFFFF;border-radius:18px;overflow:hidden;">
        <tr><td style="background:#102F33;color:#F8F7F3;padding:28px 16px;">
          <div style="font-size:13px;letter-spacing:0.08em;">CAREER COMPASS</div>
          <h1 style="margin:8px 0 0;font-size:28px;line-height:1.3;font-weight:700;">הדוח השבועי</h1>
          <p style="margin:8px 0 0;font-size:16px;line-height:1.5;">${escapeHtml(range)}, שעון ישראל. זה סיכום של מה שנשמר במצפן, לא תמונה של שוק העבודה.</p>
        </td></tr>
        <tr><td style="padding:8px 16px 24px;">
          <div style="padding:16px 0 0;"><div style="font-size:28px;color:#102F33;font-weight:700;">${collected == null ? '—' : collected}</div><div>משרות חדשות שנשמרו</div></div>
          <div style="padding:16px 0 0;"><div style="font-size:28px;color:#102F33;font-weight:700;">${relevant == null ? '—' : relevant}</div><div>משרות רלוונטיות במסלול</div></div>
          <div style="padding:16px 0 0;"><div style="font-size:28px;color:#102F33;font-weight:700;">${scored == null ? '—' : scored}</div><div>קיבלו ציון מאומת</div></div>
          <p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#5C6970;">ציון ההתאמה משווה את הפרופיל המאושר אל דרישות שנמצאו במשרה. הוא אינו סיכוי להתקבל לעבודה.</p>
          <h2 style="margin:28px 0 0;font-size:20px;color:#102F33;">שלוש ההתאמות הגבוהות</h2>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${jobRows}</table>
          <h2 style="margin:28px 0 8px;font-size:20px;color:#102F33;">כישורים שחזרו במדגם הרלוונטי</h2>
          <ul style="margin:0;padding:0 18px 0 0;line-height:1.5;">${skillRows}</ul>
          <p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#5C6970;">הספירה היא מתוך המשרות הרלוונטיות שנשמרו. מדגם קטן אינו מייצג את שוק העבודה.</p>
          <h2 style="margin:28px 0 0;font-size:20px;color:#102F33;">הלמידה של השבוע</h2>
          <p style="margin:8px 0 0;line-height:1.5;">${escapeHtml(budgetText)}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${missionRows}</table>
          <h2 style="margin:28px 0 8px;font-size:20px;color:#102F33;">המשימה המעשית</h2>
          ${practiceHtml}
          <h2 style="margin:28px 0 8px;font-size:20px;color:#102F33;">התקדמות</h2>
          ${progressHtml}
        </td></tr>
        <tr><td style="padding:16px 16px 24px;color:#5C6970;font-size:13px;line-height:1.5;">Career Compass. השלמת תרגול אינה מעדכנת את ציון ההתאמה.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`

  return { subject, html }
}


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
