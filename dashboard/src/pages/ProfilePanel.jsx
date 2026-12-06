import { useState } from 'react'

const ROLES = [
  ['junior', 'Junior Software Developer'],
  ['backend', 'Backend Developer'],
  ['python', 'Python Developer'],
  ['ai', 'AI Developer'],
  ['ai_automation', 'AI Automation'],
  ['solutions', 'Solutions Engineer'],
  ['remote', 'Remote Software Developer'],
]

const SOURCE_LABEL = {
  cv: 'קורות חיים',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  portfolio: 'Portfolio',
  manual: 'עדכון ידני',
  seed: 'פרופיל שמור',
}

function sourceKind(source) {
  if (source === 'GitHub') return 'github'
  if (source === 'Portfolio') return 'portfolio'
  if (source === 'קורות חיים') return 'cv'
  return ''
}

function projectSourceNames(project) {
  if (Array.isArray(project?.sources) && project.sources.length) return project.sources
  return project?.source ? [project.source] : []
}

function conflictCopy(item) {
  if (item?.field === 'software_developer_employment') {
    return 'המקורות לא מסכימים אם יש ניסיון תעסוקתי בפיתוח. הבחירה למטה היא זו שנשמרת.'
  }
  if (item?.field === 'education.field') {
    return 'המקורות לא מסכימים על תחום הלימוד. אפשר לתקן אותו בשדה למטה.'
  }
  return 'יש סתירה בין המקורות. אפשר להכריע בשדות למטה.'
}

const STATUS_LABEL = {
  analyzed: 'נותח',
  link_only: 'הקישור נשמר, בלי ניתוח',
  not_accessible: 'לא נגיש',
  failed: 'הניתוח נכשל',
  not_provided: 'לא סופק',
  seeded: 'הפרופיל הקודם',
}

const ERRORS = {
  invalid_file: 'הקובץ לא נקרא. צריך PDF או DOCX.',
  unsupported_file: 'הקובץ אינו PDF או DOCX.',
  file_too_large: 'הקובץ גדול מ-4MB.',
  unreadable_file: 'לא הצלחנו לקרוא את הקובץ. הפרופיל השמור לא הוחלף.',
  empty_file: 'לא נמצא טקסט בקובץ. הפרופיל השמור לא הוחלף.',
  cv_required: 'כדי לבנות פרופיל חדש צריך קורות חיים, או קישור שנקרא בהצלחה.',
  analysis_failed: 'ניתוח הקובץ נכשל. הפרופיל השמור לא הוחלף.',
  profile_not_configured: 'חיבור הפרופיל עדיין לא מוגדר בשרת המקומי.',
  profile_unreachable: 'לא הגענו לניתוח. הפרופיל השמור לא הוחלף.',
}

function lines(value) {
  return String(value || '').split('\n').map((line) => line.trim()).filter(Boolean)
}

function draftFromBody(body, sources) {
  return {
    draft: {
      education: body?.education || {},
      software_developer_employment: body?.software_developer_employment === true
        ? true
        : body?.software_developer_employment === false
          ? false
          : null,
      professional_skills: body?.professional_skills || [],
      projects: body?.projects || [],
      stated_skills: body?.stated_skills || [],
      skill_evidence: body?.skill_evidence || [],
      conflicts: body?.conflicts || [],
      preferences: body?.preferences || { roles: ROLES.map(([id]) => id), area: 'israel', remote: 'preferred' },
    },
    sources: sources || [],
  }
}

function bodyFromForm(form, base) {
  const professional = lines(form.professional).map((line) => {
    const [name, source] = line.split('|')
    return { name: (name || '').trim(), source: (source || 'profile').trim() }
  })
  const projects = lines(form.projects).map((line) => {
    const [name, skills] = line.split('|')
    return {
      name: (name || '').trim(),
      skills: String(skills || '').split(',').map((skill) => skill.trim()).filter(Boolean),
      evidence_kind: 'practical',
    }
  })
  return {
    ...(base || {}),
    education: {
      ...(base?.education || {}),
      credential: form.credential.trim(),
      field: form.field.trim(),
      institution: form.institution.trim(),
    },
    software_developer_employment: form.employment === 'yes' ? true : form.employment === 'no' ? false : null,
    professional_skills: professional,
    projects,
    stated_skills: lines(form.stated),
    skill_evidence: base?.skill_evidence || [],
    preferences: {
      roles: form.roles,
      area: form.area,
      remote: form.remote,
    },
    conflicts: [],
  }
}

function formFromDraft(draft) {
  return {
    credential: draft?.education?.credential || '',
    field: draft?.conflicts?.some((item) => item.field === 'education.field') ? '' : (draft?.education?.field || ''),
    institution: draft?.education?.institution || '',
    employment: draft?.conflicts?.some((item) => item.field === 'software_developer_employment')
      ? 'unknown'
      : draft?.software_developer_employment === true
        ? 'yes'
        : draft?.software_developer_employment === false
          ? 'no'
          : 'unknown',
    professional: (draft?.professional_skills || []).map((item) => `${item.name} | ${item.source || 'profile'}`).join('\n'),
    projects: (draft?.projects || []).map((item) => `${item.name} | ${(item.skills || []).join(', ')}`).join('\n'),
    stated: (draft?.stated_skills || []).join('\n'),
    roles: draft?.preferences?.roles?.length ? draft.preferences.roles : ROLES.map(([id]) => id),
    area: draft?.preferences?.area === 'center' ? 'center' : 'israel',
    remote: draft?.preferences?.remote || 'preferred',
    hours: '',
  }
}

export function ProfilePanel({ profile, weeklyHours, reportEmail, onReload }) {
  const hasProfile = Boolean(profile?.body)
  const [mode, setMode] = useState(hasProfile ? 'summary' : 'edit')
  const [file, setFile] = useState(null)
  const [github, setGithub] = useState('')
  const [linkedin, setLinkedin] = useState('')
  const [portfolio, setPortfolio] = useState('')
  const [form, setForm] = useState(() => formFromDraft(profile?.body))
  const [base, setBase] = useState(profile?.body || null)
  const [sources, setSources] = useState(profile?.sources || [])
  const [conflicts, setConflicts] = useState([])
  const [stage, setStage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [address, setAddress] = useState(reportEmail || '')
  const [reportHtml, setReportHtml] = useState('')
  const [reportMessage, setReportMessage] = useState('')
  const [reportPending, setReportPending] = useState(false)

  function update(patch) {
    setForm((current) => ({ ...current, ...patch }))
  }

  async function analyze(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    setStage('קוראים את הקובץ')
    try {
      let contentBase64 = ''
      if (file) {
        contentBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
          reader.onerror = () => reject(new Error('invalid_file'))
          reader.readAsDataURL(file)
        })
      }
      setStage(file ? 'מחלצים פרופיל מהקובץ' : 'קוראים את הקישורים')
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze',
          file: contentBase64 ? { filename: file.name, content_base64: contentBase64 } : null,
          github_url: github.trim(),
          linkedin_url: linkedin.trim(),
          portfolio_url: portfolio.trim(),
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(ERRORS[body.error] || 'הניתוח נעצר. הפרופיל השמור לא הוחלף.')
        setStage('')
        return
      }
      setBase(body.draft)
      setForm({
        ...formFromDraft(body.draft),
        roles: form.roles,
        area: form.area,
        remote: form.remote,
        hours: form.hours,
      })
      setSources(body.sources || [])
      setConflicts(body.draft?.conflicts || [])
      setMode('review')
      setStage('הטיוטה מוכנה לבדיקה. היא עדיין לא נשמרה.')
    } catch {
      setError('הניתוח נעצר. הפרופיל השמור לא הוחלף.')
      setStage('')
    } finally {
      setPending(false)
    }
  }

  async function approve(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    setStage('שומרים את הפרופיל שאושר')
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          body: bodyFromForm(form, base),
          sources: sources.length ? sources : [{ kind: 'manual', analysis_status: 'analyzed', note: 'עריכה ידנית' }],
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(ERRORS[body.error] || 'השמירה נעצרה. הפרופיל הקודם נשאר.')
        setStage('')
        return
      }
      if (form.hours !== '') {
        const hours = Number(form.hours)
        if (Number.isInteger(hours) && hours >= 0 && hours <= 40) {
          await fetch('/api/learning', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'set_hours', weekly_hours: hours }),
          })
        }
      }
      setStage(body.rescore?.error ? 'הפרופיל נשמר. חישוב ההתאמה לא הושלם.' : 'הפרופיל נשמר וההתאמות חושבו מחדש.')
      if (onReload) await onReload()
      setMode('summary')
    } catch {
      setError('השמירה נעצרה. הפרופיל הקודם נשאר.')
      setStage('')
    } finally {
      setPending(false)
    }
  }

  async function saveAddress(event) {
    event.preventDefault()
    setReportMessage('')
    setReportPending(true)
    try {
      const response = await fetch('/api/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'set_report_email', destination_email: address.trim() }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setReportMessage(body.error === 'invalid_email' ? 'כתובת המייל לא תקינה.' : 'הכתובת לא נשמרה.')
        return
      }
      setReportMessage(body.destination_set ? 'הכתובת נשמרה. הדוח עדיין לא נשלח.' : 'הכתובת הוסרה. בלי כתובת לא תצא שליחה.')
      if (onReload) await onReload()
    } catch {
      setReportMessage('הכתובת לא נשמרה.')
    } finally {
      setReportPending(false)
    }
  }

  async function previewReport() {
    setReportMessage('')
    setReportPending(true)
    try {
      const response = await fetch('/api/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'report_facts' }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || !body.html) {
        setReportMessage('התצוגה לא נטענה. שום דוח לא נשלח.')
        return
      }
      setReportHtml(body.html)
      setReportMessage('זו תצוגה מקדימה. המייל לא נשלח.')
    } catch {
      setReportMessage('התצוגה לא נטענה. שום דוח לא נשלח.')
    } finally {
      setReportPending(false)
    }
  }

  function cancel() {
    const restored = draftFromBody(profile?.body, profile?.sources)
    setBase(profile?.body || null)
    setForm(formFromDraft(profile?.body))
    setSources(restored.sources)
    setConflicts([])
    setError('')
    setStage('')
    setFile(null)
    setMode(hasProfile ? 'summary' : 'edit')
  }

  const summary = profile?.body
  if (mode === 'summary' && summary) {
    const skills = (summary.professional_skills || []).length + (summary.stated_skills || []).length
    return (
      <section className="card profile-card">
        <p className="kicker">הפרופיל המקצועי</p>
        <h2>המצפן כבר מכיר אותך</h2>
        <p>ההתאמות והמסלול נשענים על הפרופיל המאושר, לא על קובץ שנשמר במחשב.</p>
        <dl className="profile-facts">
          <div>
            <dt>השכלה</dt>
            <dd>{summary.education?.credential || 'לא צוינה'}{summary.education?.field ? <> · <bdi lang="en">{summary.education.field}</bdi></> : null}</dd>
          </div>
          <div>
            <dt>ניסיון תעסוקתי בפיתוח</dt>
            <dd>{summary.software_developer_employment === true ? 'צוין שיש' : summary.software_developer_employment === false ? 'צוין שאין' : 'לא צוין'}</dd>
          </div>
          <div>
            <dt>כישורים ופרויקטים</dt>
            <dd><bdi dir="ltr">{skills}</bdi> כישורים · <bdi dir="ltr">{(summary.projects || []).length}</bdi> פרויקטים</dd>
          </div>
          <div>
            <dt>עודכן</dt>
            <dd><bdi dir="ltr">{profile.version_number}</bdi> · {profile.approved_at ? new Date(profile.approved_at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' }) : 'לא נשמר'}</dd>
          </div>
        </dl>
        <ul className="source-list">
          {(profile.sources || []).map((source) => (
            <li key={`${source.kind}-${source.url || source.note || ''}`}>
              <b>{SOURCE_LABEL[source.kind] || source.kind}</b>
              <span>{STATUS_LABEL[source.analysis_status] || source.analysis_status}</span>
              {source.url ? <a href={source.url} lang="en"><bdi>{source.url}</bdi></a> : null}
            </li>
          ))}
        </ul>
        <div className="profile-actions">
          <button className="button" type="button" onClick={() => { setMode('review'); setBase(summary); setForm(formFromDraft(summary)); setSources(profile.sources || []); setConflicts(summary.conflicts || []); setStage('') }}>לערוך את הפרטים</button>
          <button className="button button-ghost" type="button" onClick={() => { setMode('edit'); setStage('') }}>להחליף קורות חיים או קישורים</button>
        </div>
        {weeklyHours == null ? <p className="quiet">תקציב הלמידה השבועי עדיין לא נשמר. אפשר להגדיר אותו בעדכון הפרופיל.</p> : <p className="quiet">תקציב הלמידה השמור: <bdi dir="ltr">{weeklyHours}</bdi> שעות בשבוע.</p>}
        <form className="report-settings" onSubmit={saveAddress}>
          <label className="field">
            <span>כתובת לדוח השבועי, רשות</span>
            <input value={address} onChange={(event) => setAddress(event.target.value)} type="email" dir="ltr" autoComplete="email" placeholder="name@example.com" />
          </label>
          <div className="profile-actions">
            <button className="button" type="submit" disabled={reportPending}>שמירת הכתובת</button>
            <button className="button button-ghost" type="button" onClick={previewReport} disabled={reportPending}>תצוגה מקדימה</button>
          </div>
          <p className="quiet">יום ראשון ב-09:00 שולח את הדוח אל הכתובת השמורה, אחרי שהמסלול נשמר. דוח הבדיקה של השבוע הזה כבר נשלח, והשבוע הבא לא חסום.</p>
          {reportMessage ? <p className="quiet">{reportMessage}</p> : null}
          {reportHtml ? <iframe className="report-preview" title="תצוגה מקדימה של הדוח השבועי" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={reportHtml} /> : null}
        </form>
      </section>
    )
  }

  const reviewing = mode === 'review'
  return (
    <section className="card profile-card">
      <p className="kicker">{hasProfile ? 'עדכון פרופיל' : 'התחלה'}</p>
      <h2>{hasProfile ? 'בודקים לפני שמחליפים' : 'בונים את המצפן האישי'}</h2>
      <p>{reviewing ? 'אפשר לתקן את מה שחולץ. בלי אישור, הפרופיל הקיים נשאר.' : 'קורות חיים הם הבסיס. הקישורים רשות, וכישלון של אחד מהם לא מוחק את השאר.'}</p>
      <form onSubmit={reviewing ? approve : analyze}>
        {reviewing ? null : (
          <div className="profile-grid">
            <label className="field">
              <span>קורות חיים, PDF או DOCX</span>
              <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setFile(event.target.files?.[0] || null)} />
            </label>
            <label className="field">
              <span>GitHub, רשות</span>
              <input value={github} onChange={(event) => setGithub(event.target.value)} placeholder="https://github.com/username" dir="ltr" />
            </label>
            <label className="field">
              <span>LinkedIn, רשות. הקישור נשמר בלי ניתוח</span>
              <input value={linkedin} onChange={(event) => setLinkedin(event.target.value)} placeholder="https://www.linkedin.com/in/..." dir="ltr" />
            </label>
            <label className="field">
              <span>Portfolio, רשות</span>
              <input value={portfolio} onChange={(event) => setPortfolio(event.target.value)} placeholder="https://" dir="ltr" />
            </label>
          </div>
        )}
        <fieldset className="choice-grid">
          <legend>תפקידים</legend>
          {ROLES.map(([id, label]) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={form.roles.includes(id)}
                onChange={(event) => update({
                  roles: event.target.checked ? [...form.roles, id] : form.roles.filter((role) => role !== id),
                })}
              />
              <span lang="en">{label}</span>
            </label>
          ))}
        </fieldset>
        <div className="profile-grid">
          <label className="field">
            <span>אזור</span>
            <select value={form.area} onChange={(event) => update({ area: event.target.value })}>
              <option value="israel">ישראל, כולל משרות מרוחקות</option>
              <option value="center">המרכז, ומשרות מרוחקות</option>
            </select>
          </label>
          <label className="field">
            <span>עבודה מרחוק</span>
            <select value={form.remote} onChange={(event) => update({ remote: event.target.value })}>
              <option value="preferred">עדיפה, לא חובה</option>
              <option value="required">רק משרות מרחוק</option>
              <option value="no_preference">בלי העדפה</option>
            </select>
          </label>
          <label className="field">
            <span>שעות למידה בשבוע, רשות. עכשיו שמור: {weeklyHours == null ? 'לא נשמר' : weeklyHours}</span>
            <input value={form.hours} inputMode="numeric" onChange={(event) => update({ hours: event.target.value })} placeholder="0–40" dir="ltr" />
          </label>
        </div>
        {reviewing ? (
          <div className="profile-grid">
            {conflicts.length ? (
              <div className="conflict">
                <ul>
                  {conflicts.map((item) => (
                    <li key={item.field}>{conflictCopy(item)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <label className="field"><span>תעודה</span><input dir="auto" value={form.credential} onChange={(event) => update({ credential: event.target.value })} /></label>
            <label className="field"><span>תחום לימוד</span><input dir="auto" value={form.field} onChange={(event) => update({ field: event.target.value })} /></label>
            <label className="field"><span>מוסד</span><input dir="auto" value={form.institution} onChange={(event) => update({ institution: event.target.value })} /></label>
            <fieldset className="employment-choice">
              <legend>האם יש לך ניסיון תעסוקתי כמפתח/ת תוכנה?</legend>
              <p className="quiet">ניסיון תעסוקתי הוא עבודה בתפקיד פיתוח. פרויקטים, קורסים והתנסות מעשית נשמרים בנפרד, ולא נספרים כאן כהעסקה.</p>
              <label>
                <input type="radio" name="employment" value="yes" checked={form.employment === 'yes'} onChange={() => update({ employment: 'yes' })} />
                <span>כן</span>
              </label>
              <label>
                <input type="radio" name="employment" value="no" checked={form.employment === 'no'} onChange={() => update({ employment: 'no' })} />
                <span>לא</span>
              </label>
              <label>
                <input type="radio" name="employment" value="unknown" checked={form.employment === 'unknown'} onChange={() => update({ employment: 'unknown' })} />
                <span>לא ידוע</span>
              </label>
            </fieldset>
            <label className="field"><span>כישורים מקצועיים, שורה לכל כישור: שם | מקור</span><textarea dir="auto" value={form.professional} onChange={(event) => update({ professional: event.target.value })} rows={5} /></label>
            <label className="field"><span>פרויקטים, שורה לכל פרויקט: שם | כישורים</span><textarea dir="auto" value={form.projects} onChange={(event) => update({ projects: event.target.value })} rows={5} /></label>
            <label className="field"><span>כישורים שצוינו, בלי רמת שליטה</span><textarea dir="auto" value={form.stated} onChange={(event) => update({ stated: event.target.value })} rows={4} /></label>
            <ul className="source-list">
              {sources.map((source) => {
                const fromSource = (base?.projects || []).filter((project) => projectSourceNames(project).some((name) => sourceKind(name) === source.kind))
                return (
                  <li key={`${source.kind}-${source.analysis_status}`}>
                    <b>{SOURCE_LABEL[source.kind] || source.kind}</b>
                    <span>{STATUS_LABEL[source.analysis_status] || source.analysis_status}</span>
                    {source.note ? <span>{source.note}</span> : null}
                    {fromSource.length ? <span>{fromSource.length} פרויקטים בטיוטה: {fromSource.map((project) => project.name).join(', ')}</span> : null}
                  </li>
                )
              })}
            </ul>
            <p className="quiet">בטיוטה יש {(base?.projects || []).length} פרויקטים ו-{(base?.skill_evidence || []).length} עדויות. מקור שנקרא בלי עובדות חדשות לא משנה את הציון.</p>
          </div>
        ) : null}
        {stage ? <p className="quiet">{stage}</p> : null}
        {error ? <p className="form-error">{error}</p> : null}
        <div className="profile-actions">
          <button className="button" type="submit" disabled={pending}>{reviewing ? 'לאשר ולשמור' : 'לנתח ולבנות פרופיל'}</button>
          <button className="button button-ghost" type="button" onClick={cancel} disabled={pending}>לבטל</button>
        </div>
      </form>
    </section>
  )
}
