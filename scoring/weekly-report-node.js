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

function ltrInline(value) {
  return `<span dir="ltr" lang="en" style="direction:ltr; unicode-bidi:isolate; display:inline-block; text-align:left;">${escapeHtml(value)}</span>`
}

function ltrBlock(value, extra = '') {
  return `<div dir="ltr" lang="en" style="direction:ltr; unicode-bidi:isolate; text-align:right;${extra}">${escapeHtml(value)}</div>`
}

function rtlText(value) {
  const text = String(value ?? '')
  const pattern = /[A-Za-z][A-Za-z0-9+#./_-]*(?:[ &][A-Za-z][A-Za-z0-9+#./_-]*)*/g
  let html = ''
  let last = 0
  for (const match of text.matchAll(pattern)) {
    html += escapeHtml(text.slice(last, match.index))
    html += ltrInline(match[0])
    last = match.index + match[0].length
  }
  html += escapeHtml(text.slice(last))
  return html
}

function growthSection(growth, cell) {
  if (!growth || typeof growth !== 'object') return ''
  const learned = list(growth.learned).filter((item) => item && item.skill)
  const practices = list(growth.practices).filter((item) => item && item.skill)
  const suggestions = list(growth.profile_suggestions).filter((item) => item && item.text)
  if (!learned.length && !practices.length && !suggestions.length) return ''
  const learnedHtml = learned.length
    ? learned.map((item) => `<li dir="rtl" style="margin:0 0 8px;direction:rtl;text-align:right;">${ltrInline(item.skill)}${item.completed_at ? ` · ${ltrInline(item.completed_at)}` : ''}</li>`).join('')
    : '<li dir="rtl" style="margin:0;direction:rtl;text-align:right;">השבוע לא סומנה השלמת לימוד של כישור.</li>'
  const practiceHtml = practices.length
    ? practices.map((item) => `<li dir="rtl" style="margin:0 0 8px;direction:rtl;text-align:right;">${ltrInline(item.skill)}</li>`).join('')
    : '<li dir="rtl" style="margin:0;direction:rtl;text-align:right;">השבוע לא סומן אתגר מעשי כהושלם.</li>'
  const suggestionHtml = suggestions.length
    ? `<p dir="rtl" style="margin:8px 0 0;direction:rtl;text-align:right;">${suggestions.map((item) => rtlText(item.text)).join('<br>')}</p>`
    : ''
  return `<h2 dir="rtl" style="margin:28px 0 8px;font-size:20px;color:#102F33;${cell}">הדרך שעברת</h2>
    <p dir="rtl" style="margin:0 0 8px;direction:rtl;text-align:right;">כישורים שסומנו כנלמדו</p>
    <ul dir="rtl" style="margin:0;padding:0 18px 0 0;direction:rtl;text-align:right;">${learnedHtml}</ul>
    <p dir="rtl" style="margin:12px 0 8px;direction:rtl;text-align:right;">אתגרים מעשיים שסומנו</p>
    <ul dir="rtl" style="margin:0;padding:0 18px 0 0;direction:rtl;text-align:right;">${practiceHtml}</ul>
    ${suggestionHtml}
    <p dir="rtl" style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#5C6970;direction:rtl;text-align:right;">הסימון אינו ניסיון תעסוקתי ואינו משנה את ציון ההתאמה.</p>`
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
        <td dir="rtl" align="right" style="padding:14px 0;border-top:1px solid #E6E1D8;direction:rtl;text-align:right;">
          ${ltrBlock(job.title, 'font-size:18px;line-height:1.4;color:#102F33;font-weight:700;')}
          ${ltrBlock(job.company, 'margin-top:4px;color:#182124;')}
          <div dir="rtl" style="margin-top:8px;color:#102F33;direction:rtl;text-align:right;">ציון התאמה ${ltrInline(job.score)} מתוך 100. ${linkHtml}</div>
        </td>
      </tr>`
    }).join('')
    : `<tr><td dir="rtl" align="right" style="padding:14px 0;color:#182124;direction:rtl;text-align:right;">אין כרגע שלוש משרות עם ציון מאומת להצגה. לא הושלמו משרות חסרות.</td></tr>`

  const skillRows = skills.length
    ? skills.map((skill) => `<li dir="rtl" style="margin:0 0 8px;direction:rtl;text-align:right;">${ltrInline(skill.name)} · ${ltrInline(skill.job_count)} משרות במדגם השמור</li>`).join('')
    : '<li dir="rtl" style="margin:0;direction:rtl;text-align:right;">במשרות הרלוונטיות השמורות לא נמצאה רשימת כישורים להצגה.</li>'

  const missionRows = missions.length
    ? missions.map((mission) => {
      const resources = list(mission.resources).map((resource) => {
        const link = httpsUrl(resource && resource.url)
        if (!link || !resource.name) return ''
        return `<div dir="rtl" style="margin-top:6px;direction:rtl;text-align:right;"><a href="${escapeHtml(link)}" dir="ltr" target="_blank" rel="noopener" style="color:#0F5E56;direction:ltr;unicode-bidi:isolate;">${ltrInline(resource.name)}</a></div>`
      }).join('')
      const hours = numberOrNull(mission.hours)
      const hoursText = hours == null ? 'אין הערכת שעות שמורה לכישור הזה.' : `הערכת התרגול הראשון: ${hours} שעות. זו הנחה, לא מדידה.`
      return `<tr><td dir="rtl" align="right" style="padding:12px 0;border-top:1px solid #E6E1D8;direction:rtl;text-align:right;">
        ${mission.skill ? ltrBlock(mission.skill, 'font-weight:700;color:#102F33;') : '<div dir="rtl" style="font-weight:700;color:#102F33;direction:rtl;text-align:right;">כישור בלי שם שמור</div>'}
        <div dir="rtl" style="margin-top:4px;direction:rtl;text-align:right;">${rtlText(hoursText)}</div>
        ${resources || '<div dir="rtl" style="margin-top:6px;color:#5C6970;direction:rtl;text-align:right;">אין מקור למידה מאומת לכישור הזה, ולכן לא נוסף קישור.</div>'}
      </td></tr>`
    }).join('')
    : '<tr><td dir="rtl" align="right" style="padding:12px 0;direction:rtl;text-align:right;">לא נשמרה המלצת למידה לשבוע הזה.</td></tr>'

  const budgetHours = numberOrNull(budget.hours)
  const scheduled = numberOrNull(budget.scheduled_hours)
  const budgetText = budgetHours == null
    ? 'לא נשמר תקציב שעות. המסלול לא מניח כמה זמן פנוי יש.'
    : `התקציב השמור הוא ${budgetHours} שעות.${scheduled == null ? '' : ` השעות ששובצו במסלול: ${scheduled}.`}`

  const steps = practice ? list(practice.steps) : []
  const practiceHours = practice ? numberOrNull(practice.estimated_hours) : null
  const practiceHtml = practice && practice.goal
    ? `<p dir="rtl" style="margin:0 0 8px;direction:rtl;text-align:right;">${rtlText(practice.goal)}</p>
      ${steps.length ? `<ol dir="rtl" style="margin:0;padding:0 18px 0 0;direction:rtl;text-align:right;">${steps.map((step) => `<li dir="rtl" style="margin:0 0 6px;direction:rtl;text-align:right;">${rtlText(step)}</li>`).join('')}</ol>` : ''}
      <p dir="rtl" style="margin:8px 0 0;direction:rtl;text-align:right;">${practiceHours == null ? 'אין הערכת זמן שמורה למשימה.' : `הערכת המשימה: ${ltrInline(practiceHours)} שעות, והן כלולות בהערכת הכישור הראשון ולא נספרות שוב.`}</p>`
    : '<p dir="rtl" style="margin:0;direction:rtl;text-align:right;">לא נשמרה משימה מעשית לשבוע הזה.</p>'

  const earlier = list(progress.earlier).filter((item) => item && item.skill && item.completed === true)
  const currentSkill = progress.current_skill || (practice && list(practice.skills)[0]) || ''
  const skillMark = currentSkill ? ` ב-${ltrInline(currentSkill)}` : ''
  const progressHtml = progress.current_completed === true
    ? `<p dir="rtl" style="margin:0;direction:rtl;text-align:right;">המשימה הנוכחית${skillMark} סומנה כבוצעה. הסימון אינו הוכחה לשליטה, וציון ההתאמה לא משתנה.</p>`
    : `<p dir="rtl" style="margin:0;direction:rtl;text-align:right;">למשימה של השבוע${skillMark} אין סימון השלמה.</p>
      ${earlier.length ? `<p dir="rtl" style="margin:8px 0 0;direction:rtl;text-align:right;">בהיסטוריה סומן תרגול קודם כבוצע: ${ltrInline(earlier.map((item) => item.skill).join(', '))}. זה לא חל על המשימה הנוכחית.</p>` : ''}`

  const subject = `מצפן קריירה · הדוח השבועי ${range}`
  const cell = 'direction:rtl;text-align:right;'
  const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body lang="he" dir="rtl" style="margin:0;padding:0;background:#F8F7F3;color:#182124;font-family:Arial,Helvetica,sans-serif;direction:rtl;text-align:right;-webkit-text-size-adjust:100%;">
  <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="background:#F8F7F3;direction:rtl;text-align:right;">
    <tr><td dir="rtl" align="center" style="padding:24px 12px;direction:rtl;text-align:center;">
      <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFFFFF;border-radius:18px;overflow:hidden;direction:rtl;text-align:right;">
        <tr><td dir="rtl" align="right" style="background:#102F33;color:#F8F7F3;padding:28px 16px;${cell}">
          <div dir="ltr" lang="en" style="direction:ltr;text-align:right;font-size:13px;letter-spacing:0.08em;">CAREER COMPASS</div>
          <h1 dir="rtl" style="margin:8px 0 0;font-size:28px;line-height:1.3;font-weight:700;${cell}">הדוח השבועי</h1>
          <p dir="rtl" style="margin:8px 0 0;font-size:16px;line-height:1.5;${cell}">${escapeHtml(range)}, שעון ישראל. זה סיכום של מה שנשמר במצפן, לא תמונה של שוק העבודה.</p>
        </td></tr>
        <tr><td dir="rtl" align="right" style="padding:8px 16px 24px;${cell}">
          <div dir="rtl" style="padding:16px 0 0;${cell}"><div dir="ltr" style="direction:ltr;text-align:right;font-size:28px;color:#102F33;font-weight:700;">${collected == null ? '—' : ltrInline(collected)}</div><div dir="rtl" style="${cell}">משרות חדשות שנשמרו</div></div>
          <div dir="rtl" style="padding:16px 0 0;${cell}"><div dir="ltr" style="direction:ltr;text-align:right;font-size:28px;color:#102F33;font-weight:700;">${relevant == null ? '—' : ltrInline(relevant)}</div><div dir="rtl" style="${cell}">משרות רלוונטיות במסלול</div></div>
          <div dir="rtl" style="padding:16px 0 0;${cell}"><div dir="ltr" style="direction:ltr;text-align:right;font-size:28px;color:#102F33;font-weight:700;">${scored == null ? '—' : ltrInline(scored)}</div><div dir="rtl" style="${cell}">קיבלו ציון מאומת</div></div>
          <p dir="rtl" style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#5C6970;${cell}">ציון ההתאמה משווה את הפרופיל המאושר אל דרישות שנמצאו במשרה. הוא אינו סיכוי להתקבל לעבודה.</p>
          <h2 dir="rtl" style="margin:28px 0 0;font-size:20px;color:#102F33;${cell}">שלוש ההתאמות הגבוהות</h2>
          <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="direction:rtl;text-align:right;">${jobRows}</table>
          <h2 dir="rtl" style="margin:28px 0 8px;font-size:20px;color:#102F33;${cell}">כישורים שחזרו במדגם הרלוונטי</h2>
          <ul dir="rtl" style="margin:0;padding:0 18px 0 0;line-height:1.5;direction:rtl;text-align:right;">${skillRows}</ul>
          <p dir="rtl" style="margin:8px 0 0;font-size:14px;line-height:1.5;color:#5C6970;${cell}">הספירה היא מתוך המשרות הרלוונטיות שנשמרו. מדגם קטן אינו מייצג את שוק העבודה.</p>
          <h2 dir="rtl" style="margin:28px 0 0;font-size:20px;color:#102F33;${cell}">הלמידה של השבוע</h2>
          <p dir="rtl" style="margin:8px 0 0;line-height:1.5;${cell}">${rtlText(budgetText)}</p>
          <table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="direction:rtl;text-align:right;">${missionRows}</table>
          <h2 dir="rtl" style="margin:28px 0 8px;font-size:20px;color:#102F33;${cell}">המשימה המעשית</h2>
          ${practiceHtml}
          <h2 dir="rtl" style="margin:28px 0 8px;font-size:20px;color:#102F33;${cell}">התקדמות</h2>
          ${progressHtml}
          ${growthSection(data.growth, cell)}
        </td></tr>
        <tr><td dir="rtl" align="right" style="padding:16px 16px 24px;color:#5C6970;font-size:13px;line-height:1.5;${cell}">${ltrInline('Career Compass')}. השלמת תרגול אינה מעדכנת את ציון ההתאמה.</td></tr>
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
