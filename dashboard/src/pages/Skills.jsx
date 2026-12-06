import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FrequencyList, Icon, TechDetails } from '../components'
import { displaySkill, evidenceLabel, priorityLabel, sampleNote, skillKey } from '../model'
import { useTitle } from '../shell'

function roiFactors(plan) {
  const stored = plan?.career_roi?.factors_he
  if (!stored) return 'סופרים משרות רלוונטיות שבהן הכישור חסר, מכפילים ב-10, ומוסיפים משקל: נדרש 3, בלי תווית 2, מועדף 1. זה סדר למידה, לא סיכוי להתקבל.'
  if (stored.includes('לא סיכוי להתקבל')) return stored
  return `${stored} זה סדר למידה, לא סיכוי להתקבל.`
}

function blank(name) {
  return { key: skillKey(name), name: String(name || '').trim(), asked: [], evidence: [], gaps: [], uncertain: [] }
}

function catalogOf(view) {
  const map = new Map()
  function row(name) {
    const key = skillKey(name)
    if (!key) return null
    const current = map.get(key) || blank(name)
    current.name = displaySkill(current.name, name)
    map.set(key, current)
    return current
  }
  for (const job of view.jobs) {
    for (const skill of job.asked) row(skill.name)?.asked.push(job)
    for (const skill of job.match?.matched_skills || []) {
      row(skill.name)?.evidence.push({ job, kind: skill.evidence_kind, source: skill.source })
    }
    for (const skill of job.missing) row(skill.name)?.gaps.push({ job, priority: skill.priority })
    for (const item of job.match?.uncertain_requirements || []) {
      if (!item?.name || item.name === 'years_of_experience') continue
      row(item.name)?.uncertain.push({ job, reason: item.reason })
    }
  }
  return [...map.values()]
}

function reasonFor(entry, job) {
  const found = entry.evidence.find((item) => item.job.key === job.key)
  if (found) return `יש עדות בפרופיל: ${evidenceLabel(found.kind)}${found.source ? `, ${found.source}` : ''}.`
  if (entry.gaps.some((item) => item.job.key === job.key)) return 'פער: מופיע במודעה, ולא נמצאה עדות בפרופיל. זה לא אומר שהכישור לא מוכר.'
  if (entry.uncertain.some((item) => item.job.key === job.key)) return 'לא ניתן לאמת את הדרישה הזו.'
  return 'מופיע במודעה.'
}

function SkillPanel({ entry, onClose, anchor }) {
  const jobs = entry.asked.length ? entry.asked : [...entry.evidence, ...entry.gaps, ...entry.uncertain].map((item) => item.job)
  const unique = [...new Map(jobs.filter(Boolean).map((job) => [job.key, job])).values()]
  return (
    <section className="card skill-panel" id={`skill-panel-${anchor}`} aria-live="polite">
      <div className="spread">
        <h2 className="skill-name" lang="en"><bdi>{entry.name}</bdi></h2>
        <button type="button" className="more" onClick={onClose}>סגירה</button>
      </div>
      {unique.length === 0 ? <p className="quiet">אין משרה שמורה שמבקשת את הכישור.</p> : (
        <ul className="role-list">
          {unique.map((job) => (
            <li key={job.key} className="path-item">
              <span>
                <bdi lang="en">{job.title}</bdi>
                <span className="quiet"> · <bdi lang="en">{job.company}</bdi></span>
                <span className="quiet"> {reasonFor(entry, job)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Skills({ view }) {
  useTitle('Skill Intelligence')
  const missions = view.plan?.missions || []
  const catalog = useMemo(() => catalogOf(view), [view])
  const byKey = useMemo(() => new Map(catalog.map((entry) => [entry.key, entry])), [catalog])
  const [scope, setScope] = useState('all')
  const [openKey, setOpenKey] = useState('')
  const [anchor, setAnchor] = useState('')
  const [showAll, setShowAll] = useState(false)
  const scores = missions.map((mission) => mission.career_roi?.score)
  const sameScore = scores.length > 1 && scores.every((score) => score != null && score === scores[0])
  const rows = scope === 'relevant' ? view.demandRelevant : view.demand
  const max = Math.max(1, scope === 'relevant' ? view.relevantJobs.length : view.jobs.length)
  const open = byKey.get(openKey) || null
  const evidenced = catalog.filter((entry) => entry.evidence.length)
  const gaps = catalog.filter((entry) => entry.gaps.length)
  const uncertain = catalog.filter((entry) => entry.uncertain.length)

  function toggle(key, place) {
    if (openKey === key && anchor === place) {
      setOpenKey('')
      setAnchor('')
      return
    }
    setOpenKey(key)
    setAnchor(place)
  }

  const first = missions[0]
  const company = first?.learning_sources?.[0]?.company || ''
  const sameShape = Boolean(first) && missions.every((mission) => (
    mission.job_count === first.job_count
    && mission.priority === first.priority
    && (mission.learning_sources?.[0]?.company || '') === company
  ))
  const chartRows = showAll ? rows : rows.slice(0, 8)

  return (
    <article className="rise">
      <p className="kicker" lang="en">Skill Intelligence</p>
      <h1 className="display-he">מפת הכישורים שלך</h1>
      <p className="lede">{sampleNote(view.jobs.length)} כל כישור נספר פעם אחת בכל משרה.</p>

      <dl className="metrics">
        <div className="metric metric-learn">
          <Icon name="route" />
          <b><bdi dir="ltr">{missions.length}</bdi></b>
          <span>מומלצים ללמידה</span>
        </div>
        <div className="metric metric-strength">
          <Icon name="check" />
          <b><bdi dir="ltr">{evidenced.length}</bdi></b>
          <span>חוזקות עם עדות</span>
        </div>
        <div className="metric metric-gap">
          <Icon name="minus" />
          <b><bdi dir="ltr">{view.gapRelevant.length}</bdi></b>
          <span>פערים במשרה הרלוונטית</span>
        </div>
        <div className="metric metric-unknown">
          <Icon name="info" />
          <b><bdi dir="ltr">{uncertain.length}</bdi></b>
          <span>לא ניתן לאמת</span>
        </div>
      </dl>

      <section className="card" style={{ marginTop: '0.75rem' }}>
        <h2>איפה אפשר להתחזק?</h2>
        <p className="quiet">
          {sameScore ? <>ציון הלמידה <bdi dir="ltr">{scores[0]}</bdi> זהה אצל כולם, אז אין כאן יתרון לאחד מהם. </> : 'ציון הלמידה מסמן סדר עדיפות, לא סיכוי להתקבל. '}
          {sameShape ? (
            <>
              {`חסרים ב${first.job_count === 1 ? 'משרה רלוונטית אחת' : `${first.job_count} משרות רלוונטיות`}`}
              {company ? <> אצל <bdi lang="en">{company}</bdi></> : null}
              {`. ${priorityLabel(first.priority)}. `}
            </>
          ) : null}
          אין עדות בפרופיל, וזה לא אומר שהכישור לא מוכר.
          {first ? <> <bdi lang="en">{first.skill}</bdi> הוא אתגר השבוע, כי כך נשמר המסלול.</> : null}
        </p>
        <div className="recommend">
          {missions.map((mission) => {
            const sources = mission.learning_sources || []
            const ownCompany = sources[0]?.company || ''
            return (
              <article key={mission.skill} className={mission.skill === first?.skill ? 'is-week' : ''}>
                <p className="kicker">{mission.skill === first?.skill ? 'השבוע' : 'אחר כך'}</p>
                <h3 className="skill-name" lang="en"><bdi>{mission.skill}</bdi></h3>
                {!sameShape ? (
                  <p className="quiet">
                    {`חסר ב${mission.job_count === 1 ? 'משרה רלוונטית אחת' : `${mission.job_count} משרות`}`}
                    {ownCompany ? <> אצל <bdi lang="en">{ownCompany}</bdi></> : null}
                    {`. ${priorityLabel(mission.priority)}.`}
                  </p>
                ) : null}
                <button type="button" className="more" onClick={() => toggle(skillKey(mission.skill), 'learn')}>לראות איפה זה מופיע</button>
              </article>
            )
          })}
          {missions.length === 0 ? <p className="empty">עדיין אין כישורים על המסלול השבועי.</p> : null}
        </div>
        {open && anchor === 'learn' ? <SkillPanel entry={open} anchor={anchor} onClose={() => toggle(open.key, 'learn')} /> : null}
        <Link className="button" to="/plan">למסלול השבוע</Link>
        <details className="tech">
          <summary>איך מחושב ציון הלמידה</summary>
          <p>{roiFactors(view.plan)}</p>
        </details>
      </section>

      <section className="card" style={{ marginTop: '0.75rem' }}>
        <h2>מה המשרות האלה מבקשות</h2>
        <div className="chips" role="group" aria-label="היקף הגרף" style={{ marginTop: '0.6rem' }}>
          <button type="button" className="chip" aria-pressed={scope === 'all'} onClick={() => { setScope('all'); setShowAll(false) }}>כל המשרות · <bdi dir="ltr">{view.jobs.length}</bdi></button>
          <button type="button" className="chip" aria-pressed={scope === 'relevant'} onClick={() => { setScope('relevant'); setShowAll(false) }}>רלוונטיות · <bdi dir="ltr">{view.relevantJobs.length}</bdi></button>
        </div>
        <p className="quiet">
          {scope === 'relevant'
            ? 'רק משרות שנכנסו למסלול. אורך הפס הוא מתוך המשרות האלה, לא מתוך שוק רחב.'
            : 'כל המשרות שנשמרו. לחיצה על כישור מראה איפה הוא מופיע ולמה הוא כאן.'}
        </p>
        <FrequencyList rows={chartRows} max={max} compact empty="אין כישורים שמורים בהיקף הזה." onOpen={(key) => toggle(key, 'chart')} openKey={anchor === 'chart' ? openKey : ''} />
        {rows.length > 8 ? (
          <button type="button" className="more" onClick={() => setShowAll((current) => !current)}>
            {showAll ? 'להציג רק את הראשונים' : <>להציג את שאר הכישורים · <bdi dir="ltr">{rows.length - 8}</bdi></>}
          </button>
        ) : null}
        {open && anchor === 'chart' ? <SkillPanel entry={open} anchor={anchor} onClose={() => toggle(open.key, 'chart')} /> : null}
      </section>

      <section className="card" style={{ marginTop: '0.75rem' }}>
        <h2>הכישורים, לפי מה שידוע</h2>
        <p className="quiet">לחיצה פותחת את המשרות ואת הסיבה שהכישור נמצא כאן.</p>
        <h3>חוזקות עם עדות</h3>
        <TagList entries={evidenced} openKey={anchor === 'tags' ? openKey : ''} onOpen={(key) => toggle(key, 'tags')} empty="לא נמצאה עדות שמורה." />
        <h3>פערים שזוהו</h3>
        <TagList entries={gaps} openKey={anchor === 'tags' ? openKey : ''} onOpen={(key) => toggle(key, 'tags')} empty="אין פערים שמורים." />
        <h3>לא ניתן לאמת</h3>
        <TagList entries={uncertain} openKey={anchor === 'tags' ? openKey : ''} onOpen={(key) => toggle(key, 'tags')} empty="אין דרישה שמורה שלא ניתן היה לאמת." />
        {open && anchor === 'tags' ? <SkillPanel entry={open} anchor={anchor} onClose={() => toggle(open.key, 'tags')} /> : null}
      </section>
      <TechDetails view={view} />
    </article>
  )
}

function TagList({ entries, openKey, onOpen, empty }) {
  if (!entries.length) return <p className="quiet">{empty}</p>
  return (
    <ul className="chips-cloud">
      {entries.map((entry) => (
        <li key={entry.key}>
          <button type="button" className="chip" aria-pressed={openKey === entry.key} onClick={() => onOpen(entry.key)} lang="en">
            <bdi>{entry.name}</bdi>
          </button>
        </li>
      ))}
    </ul>
  )
}
