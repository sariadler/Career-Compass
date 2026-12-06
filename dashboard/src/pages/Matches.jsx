import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Meter, ScoreText, StatusBadge } from '../components'
import {
  evidencePlace,
  fitLabel,
  formatWhen,
  notEvaluatedLabel,
  priorityLabel,
  reasonLabel,
  remoteLabel,
  roleKey,
  ruleLabel,
  safeHttps,
  skillKey,
  sourceLabel,
  standingNote,
} from '../model'
import { useTitle } from '../shell'

const filters = [
  ['all', 'הכול'],
  ['relevant', 'רלוונטיות'],
  ['potential', 'פוטנציאליות'],
  ['excluded', 'הוחרגו'],
]

function matchesQuery(job, query) {
  if (!query) return true
  const haystack = [
    job.title,
    job.company,
    job.location,
    ...job.asked.map((skill) => skill.name),
    ...job.missing.map((skill) => skill.name),
  ].join(' ').toLowerCase()
  return haystack.includes(query)
}

function fraction(points, max) {
  const shown = Number.isFinite(points) ? points.toFixed(2).replace(/\.00$/, '') : null
  const cap = Number.isFinite(max) ? String(max).replace(/\.00$/, '') : null
  if (shown == null || cap == null) return null
  return `${shown}/${cap}`
}

function Part({ label, value }) {
  if (!value) return null
  const points = Number(value.points)
  const max = Number(value.max)
  const outside = value.included === false || max === 0
  const score = fraction(points, max)
  return (
    <div className="part">
      <div className="freq-top">
        <strong>{label}</strong>
        <bdi className="num score-ltr" dir="ltr">{outside || !score ? '—' : score}</bdi>
      </div>
      {outside ? <p className="quiet">הרכיב לא נכלל בציון.</p> : <Meter value={points} max={max} />}
      {value.rule ? <p className="quiet">{ruleLabel(value.rule)}</p> : null}
    </div>
  )
}

function SkillTags({ label, items, empty, detailFor }) {
  const [open, setOpen] = useState(null)
  const current = items.find((item) => skillKey(item.name) === open)
  return (
    <section>
      <h3>{label}</h3>
      {items.length === 0 ? <p className="quiet">{empty}</p> : (
        <ul className="chips-cloud">
          {items.map((item) => {
            const key = skillKey(item.name)
            return (
              <li key={key}>
                <button
                  type="button"
                  className="chip"
                  lang="en"
                  aria-expanded={open === key}
                  onClick={() => setOpen(open === key ? null : key)}
                >
                  <bdi>{item.name}</bdi>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {current ? <p className="quiet evidence-note">{detailFor(current)}</p> : null}
    </section>
  )
}

function Detail({ job, onBack, headingRef }) {
  const href = safeHttps(job.apply_url)
  const match = job.match
  const correction = match?.components?.education?.correction
  const found = match?.matched_skills || []
  return (
    <article className="card">
      <button type="button" className="back" onClick={onBack}>חזרה לרשימה</button>
      <p className="kicker" lang="en"><bdi>{job.company}</bdi></p>
      <h2 className="skill-name" lang="en" tabIndex={-1} ref={headingRef}><bdi>{job.title}</bdi></h2>
      <p className="quiet meta-line" dir="auto">
        {job.location || 'המיקום לא נשמר'}
        {' · '}
        {remoteLabel(job.is_remote)}
        {' · '}
        <bdi lang="en">{sourceLabel(job.source)}</bdi>
      </p>
      <div className="badges">
        <StatusBadge standing={job.standing} />
        <span className="badge badge-plain">{fitLabel(job.fitValue)}</span>
      </div>
      <p className="quiet">{standingNote(job.standing)}{job.exclusion ? ` ${reasonLabel(job.exclusion.reason)}.` : ''}</p>
      <p className="score-figure"><bdi dir="ltr">{job.score == null ? '—' : `${job.score}/100`}</bdi></p>
      <p className="quiet">ציון התאמה, לא סיכוי להתקבל לעבודה.</p>
      <p className="quiet meta-line">{job.posted_at ? <>פורסמה {formatWhen(job.posted_at, false)}</> : 'תאריך פרסום לא צוין'} · נראתה {formatWhen(job.last_seen_at)}</p>
      {href ? (
        <a className="button" href={href} target="_blank" rel="noreferrer">למודעה המקורית</a>
      ) : <p className="quiet">לא נשמר קישור למודעה המקורית.</p>}

      <section>
        <h3>איך נבנה הציון</h3>
        <p className="quiet">כל פס מראה כמה נקודות נשמרו מתוך מה שאפשר היה לקבל ברכיב.</p>
        {match?.components ? (
          <div>
            <Part label="כישורים" value={match.components.skills} />
            <Part label="ניסיון" value={match.components.experience} />
            <Part label="השכלה" value={match.components.education} />
          </div>
        ) : <p className="quiet">אין פירוט רכיבים שמור.</p>}
        {Array.isArray(match?.not_evaluated) && match.not_evaluated.length ? (
          <p className="quiet">לא נכללו בציון: {match.not_evaluated.map((item) => notEvaluatedLabel(item)).join(', ')}.</p>
        ) : null}
        {correction ? (
          <p className="quiet">בציטוט ההשכלה נזכר תחום קרוב או שווה ערך, בעוד שהדגל השמור היה שלילי. הנקודות שלמעלה הן אלה שנשמרו.</p>
        ) : null}
      </section>

      {job.fit?.evidence ? (
        <blockquote className="quote" dir="auto" lang="en">{job.fit.evidence}</blockquote>
      ) : null}

      <p className="quiet">לחצי על כישור כדי לראות מאיפה הוא הגיע.</p>
      <SkillTags
        label="כישורים עם עדות"
        items={found}
        empty="לא נשמרה עדות לכישור תואם."
        detailFor={(skill) => evidencePlace(skill.evidence_kind, skill.source)}
      />
      <SkillTags
        label="פערים"
        items={job.missing}
        empty="אין פער שמור לציון האחרון."
        detailFor={(gap) => `${priorityLabel(gap.priority)}. מופיע במודעה, ולא נמצאה לו עדות בפרופיל. זה לא אומר שהכישור לא מוכר.`}
      />

      {(match?.experience_gaps || []).length ? (
        <section>
          <h3>הערות על ניסיון</h3>
          <ul className="plain-list">
            {match.experience_gaps.map((gap) => (
              <li key={`${gap.type}-${gap.minimum || gap.stated || ''}`}>
                <p className="quiet">
                  {gap.type === 'years' ? `מינימום ${gap.minimum} שנים` : `בכירות שנרשמה: `}
                  {gap.type !== 'years' ? <bdi lang="en">{gap.stated}</bdi> : null}
                </p>
                {gap.explanation_he ? <p lang="he">{gap.explanation_he}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(match?.uncertain_requirements || []).length ? (
        <section>
          <h3>דרישות לא ודאיות</h3>
          <ul className="plain-list">
            {match.uncertain_requirements.map((item) => (
              <li key={skillKey(item.name || item.reason)}>
                <bdi lang="en">{item.name === 'years_of_experience' ? 'שנות ניסיון' : item.name}</bdi>
                {item.reason ? <span className="quiet"> · {ruleLabel(item.reason)}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(job.requirements_not_extracted || []).length ? (
        <p className="quiet">
          מוזכר במודעה ולא חולץ אל הציון:{' '}
          {job.requirements_not_extracted.map((item) => (
            <bdi key={item} lang="en">{item}</bdi>
          )).reduce((list, node, index) => (index === 0 ? [node] : [...list, ', ', node]), [])}
          .
        </p>
      ) : null}
    </article>
  )
}

export function Matches({ view }) {
  useTitle('Job Matches')
  const [params, setParams] = useSearchParams()
  const query = (params.get('q') || '').trim().toLowerCase()
  const filter = params.get('filter') || 'all'
  const sort = params.get('sort') || 'score'
  const openKey = params.get('role') || ''
  const headingRef = useRef(null)
  const detailRef = useRef(null)
  const [closed, setClosed] = useState(false)

  const counts = {
    all: view.jobs.length,
    relevant: view.relevantJobs.length,
    potential: view.potentialJobs.length,
    excluded: view.excludedJobs.length,
  }

  const rows = useMemo(() => {
    const next = view.jobs.filter((job) => {
      if (filter === 'relevant' && job.standing !== 'relevant') return false
      if (filter === 'potential' && job.standing !== 'potential') return false
      if (filter === 'excluded' && job.standing !== 'excluded') return false
      return matchesQuery(job, query)
    })
    next.sort((left, right) => {
      if (sort === 'company') return left.company.localeCompare(right.company)
      if (sort === 'seen') return new Date(right.last_seen_at || 0) - new Date(left.last_seen_at || 0)
      return (right.score ?? -1) - (left.score ?? -1) || left.company.localeCompare(right.company)
    })
    return next
  }, [view.jobs, filter, query, sort])

  const featured = useMemo(
    () => [...view.relevantJobs].sort((left, right) => (right.score ?? -1) - (left.score ?? -1))[0] || null,
    [view.relevantJobs],
  )
  const fromUrl = view.jobs.find((job) => roleKey(job) === openKey) || null
  const selected = fromUrl || (!closed && !query && filter === 'all' ? featured : null)

  function update(patch) {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([key, value]) => {
      if (!value) next.delete(key)
      else next.set(key, value)
    })
    setParams(next)
  }

  function closeRole() {
    setClosed(true)
    update({ role: '' })
  }

  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0
  }, [selected?.key])

  useEffect(() => {
    if (!selected) return undefined
    if (openKey && window.matchMedia('(max-width: 1099px)').matches) headingRef.current?.focus()
    function onKey(event) {
      if (event.key !== 'Escape') return
      setClosed(true)
      setParams((current) => {
        const next = new URLSearchParams(current)
        next.delete('role')
        return next
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openKey, selected, setParams])

  return (
    <div className={`workspace rise${selected ? ' is-open' : ''}`}>
      <div className="intro">
        <p className="kicker" lang="en">Job Matches</p>
        <h1 className="display-he">המשרות שבכיוון שלך</h1>
        <p className="lede">הציון אומר עד כמה משרה קרובה אליך. הוא לא אומר מה הסיכוי להתקבל.</p>
      </div>

      <div className="toolbar">
        <label className="field">
          <span>חיפוש</span>
          <input
            dir="auto"
            value={params.get('q') || ''}
            onChange={(event) => update({ q: event.target.value })}
            placeholder="חברה, תפקיד או כישור"
            autoComplete="off"
          />
        </label>
        <div className="chips" role="group" aria-label="סינון">
          {filters.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="chip"
              aria-pressed={filter === id}
              onClick={() => update({ filter: id === 'all' ? '' : id })}
            >
              {label} · <bdi dir="ltr">{counts[id]}</bdi>
            </button>
          ))}
        </div>
        <label className="field">
          <span>מיון</span>
          <select value={sort} onChange={(event) => update({ sort: event.target.value === 'score' ? '' : event.target.value })}>
            <option value="score">ציון</option>
            <option value="company">חברה</option>
            <option value="seen">נראתה לאחרונה</option>
          </select>
        </label>
      </div>

      <div className={`matches${selected ? ' is-open' : ''}`}>
        <div className="list">
          {rows.length === 0 ? (
            <p className="empty card">
              {filter === 'potential'
                ? 'אין כאן משרה פוטנציאלית. אלה משרות שנאספו, לא הוחרגו, ועדיין לא על המסלול השבועי.'
                : 'אין משרה שמורה שמתאימה לחיפוש או לסינון.'}
            </p>
          ) : (
            <ul className="role-list card">
              {rows.map((job) => (
                <li key={job.key}>
                  <button
                    type="button"
                    className="role-link"
                    aria-expanded={selected?.key === job.key}
                    aria-controls="role-detail"
                    aria-current={selected?.key === job.key ? 'true' : undefined}
                    onClick={() => {
                      setClosed(false)
                      update({ role: roleKey(job) })
                    }}
                  >
                    <span className="role-top">
                      <span lang="en"><bdi>{job.title}</bdi></span>
                      <ScoreText score={job.score} />
                    </span>
                    <span className="quiet" lang="en"><bdi>{job.company}</bdi></span>
                    <span className="badges">
                      <StatusBadge standing={job.standing} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="detail-pane" id="role-detail" ref={detailRef}>
          {selected ? (
            <Detail job={selected} onBack={closeRole} headingRef={headingRef} />
          ) : (
            <p className="detail-hint card">בחרי משרה כדי לראות את הציון, העדויות והפערים.</p>
          )}
        </div>
      </div>
    </div>
  )
}
