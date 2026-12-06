import { useEffect, useState } from 'react'
import { readingFacts, standingLabel } from './model'

export function Mark() {
  return (
    <svg viewBox="0 0 64 64" className="brand-icon" aria-hidden="true">
      <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M32 12v5M32 47v5M12 32h5M47 32h5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M32 16.5 36.2 32 32 28.8 27.8 32Z" fill="#46B8A9" />
      <circle cx="32" cy="32" r="2" fill="currentColor" />
    </svg>
  )
}

const paths = {
  compass: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 5.2v2M12 16.8V19M5.2 12h2M16.8 12H19" />
      <path d="M12 8.1 13.4 12 12 11.1 10.6 12Z" fill="currentColor" stroke="none" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7" width="17" height="12" rx="2" />
      <path d="M8 7V5.8A1.8 1.8 0 0 1 9.8 4h4.4A1.8 1.8 0 0 1 16 5.8V7M3.5 12h17" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19V5M4 19h16" />
      <path d="M8 15.5v-3.2M12 15.5V8.5M16 15.5v-5" />
    </>
  ),
  route: (
    <>
      <circle cx="6.5" cy="7" r="2.1" />
      <circle cx="17.5" cy="17" r="2.1" />
      <path d="M8.2 8.2c3.2.4 4.2 3.6 4.2 6.2 0 2.2 1.4 3.4 3.2 3.5" />
    </>
  ),
  check: <path d="M5 12.5 9.2 17 19 7" />,
  minus: <path d="M6 12h12" />,
  dot: <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />,
  arrow: <path d="M14.5 6.5 8 12l6.5 5.5" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
}

export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

export function ScoreText({ score }) {
  if (score == null) return <span>אין ציון</span>
  return <bdi className="num score-ltr" dir="ltr">{score}/100</bdi>
}

export function StatusSpread({ relevant, potential, excluded }) {
  const parts = [
    ['relevant', relevant, 'רלוונטיות'],
    ['potential', potential, 'פוטנציאליות'],
    ['excluded', excluded, 'הוחרגו'],
  ]
  const total = parts.reduce((sum, item) => sum + item[1], 0) || 1
  return (
    <div>
      <div className="status-bar" role="img" aria-label={parts.map((item) => `${item[1]} ${item[2]}`).join(', ')}>
        {parts.map(([id, count]) => (
          count > 0 ? <span key={id} className={`status-seg status-${id}`} style={{ width: `${(count / total) * 100}%` }} /> : null
        ))}
      </div>
      <ul className="status-legend">
        {parts.map(([id, count, name]) => (
          <li key={id}>
            <span className={`status-dot status-${id}`} aria-hidden="true" />
            {name} <bdi dir="ltr">{count}</bdi>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function StatusBadge({ standing }) {
  const icon = standing === 'relevant' ? 'check' : standing === 'excluded' ? 'minus' : 'dot'
  return (
    <span className={`badge badge-${standing || 'plain'}`}>
      <Icon name={icon} />
      {standingLabel(standing)}
    </span>
  )
}

export function ScoreRing({ score, label }) {
  const value = Math.max(0, Math.min(100, Number(score) || 0))
  const radius = 42
  const length = 2 * Math.PI * radius
  const filled = (value / 100) * length
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 120 120" role="img" aria-label={label}>
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#e5eeed" strokeWidth="8" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#0F5E56"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${Math.max(0, length - filled)}`}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="ring-label" aria-hidden="true">
        <b>{score}</b>
        <span>מתוך 100</span>
      </div>
    </div>
  )
}

export function Meter({ value, max = 100 }) {
  const safe = Number(max) > 0 ? Number(max) : 1
  const width = Math.max(0, Math.min(100, (Number(value) / safe) * 100))
  return (
    <div className="meter" aria-hidden="true">
      <div className="meter-fill" style={{ width: `${width}%` }} />
    </div>
  )
}

function polar(deg, radius) {
  const rad = (deg * Math.PI) / 180
  return [100 + radius * Math.cos(rad), 100 + radius * Math.sin(rad)]
}

export function Compass({ missions }) {
  const items = missions || []
  const [index, setIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const selected = items[index] || null
  const angle = items.length ? -90 + (360 / items.length) * index : -90

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (media.matches) {
      setReady(true)
      return undefined
    }
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (index > items.length - 1) setIndex(0)
  }, [index, items.length])

  const rotation = (ready ? angle : angle - 26) + 90

  return (
    <div className="compass" role="group" aria-label="כיוון הלמידה לפי סדר העדיפות השמור">
      <svg className="compass-dial" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="78" fill="none" stroke="rgba(244,251,250,0.35)" strokeWidth="1.4" />
        <circle cx="100" cy="100" r="58" fill="none" stroke="rgba(244,251,250,0.16)" strokeWidth="1" />
        {Array.from({ length: 24 }, (_, tick) => {
          const deg = tick * 15 - 90
          const [x1, y1] = polar(deg, tick % 2 === 0 ? 66 : 70)
          const [x2, y2] = polar(deg, 76)
          return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(244,251,250,0.45)" strokeWidth={tick % 2 === 0 ? 1.4 : 1} />
        })}
        {items.map((mission, missionIndex) => {
          const deg = -90 + (360 / items.length) * missionIndex
          const [x, y] = polar(deg, 78)
          const active = missionIndex === index
          return <circle key={mission.skill} cx={x} cy={y} r={active ? 5 : 3.2} fill={active ? '#46B8A9' : '#F4FBFA'} />
        })}
        <g className="needle" style={{ transform: `rotate(${rotation}deg)` }}>
          <path d="M100 34 L108 104 L100 96 L92 104 Z" fill="#46B8A9" />
        </g>
        <circle cx="100" cy="100" r="5" fill="#F4FBFA" />
        <circle cx="100" cy="100" r="2.2" fill="#46B8A9" />
      </svg>
      {selected ? (
        <p className="compass-readout" aria-live="polite">
          <strong lang="en"><bdi>{selected.skill}</bdi></strong>
          <span>מקום <bdi dir="ltr">{index + 1}</bdi> מתוך <bdi dir="ltr">{items.length}</bdi>. ציון הלמידה <bdi dir="ltr">{selected.career_roi?.score ?? 'לא נשמר'}</bdi>.</span>
        </p>
      ) : (
        <p className="compass-readout">אין סדר עדיפות שמור, ולכן המחט לא מציגה כיוון למידה.</p>
      )}
      {items.length ? (
        <div className="bearings">
          {items.map((mission, missionIndex) => (
            <button
              key={mission.skill}
              type="button"
              className="bearing"
              aria-pressed={missionIndex === index}
              onClick={() => setIndex(missionIndex)}
            >
              <bdi lang="en">{mission.skill}</bdi>
            </button>
          ))}
        </div>
      ) : null}
      <p className="fine">המחט מצביעה על הסדר שנשמר. זה לא מדד חדש.</p>
    </div>
  )
}

export function FrequencyList({ rows, max, empty, onOpen, openKey, compact = false }) {
  const [open, setOpen] = useState(null)
  if (!rows.length) return <p className="empty">{empty}</p>
  return (
    <ul className={compact ? 'freq is-compact' : 'freq'}>
      {rows.map((row, index) => {
        const shown = (onOpen ? openKey : open) === row.key
        return (
          <li key={row.key}>
            <button
              type="button"
              className="freq-row"
              aria-expanded={shown}
              onClick={() => (onOpen ? onOpen(row.key) : setOpen(shown ? null : row.key))}
            >
              <span className="freq-top">
                <bdi lang="en">{row.name}</bdi>
                <span className="num"><bdi dir="ltr">{row.jobs.length}</bdi>{' מתוך '}<bdi dir="ltr">{max}</bdi></span>
              </span>
              <Meter value={row.jobs.length} max={max} />
            </button>
            {shown && !onOpen ? (
              <ul className="freq-detail">
                {row.jobs.map((job) => (
                  <li key={job.key}>
                    <bdi lang="en">{job.title}</bdi>
                    {' · '}
                    <bdi lang="en">{job.company}</bdi>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

export function usePractice(plan, onChange) {
  const [done, setDone] = useState(Boolean(plan?.practice_completed))
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setDone(Boolean(plan?.practice_completed))
    setNote('')
  }, [plan?.plan_sha256])

  useEffect(() => {
    setDone(Boolean(plan?.practice_completed))
  }, [plan?.practice_completed])

  async function toggle() {
    if (!plan?.plan_sha256 || pending) return
    const next = !done
    setPending(true)
    setNote('')
    try {
      const response = await fetch('/api/learning', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'set_progress', plan_sha256: plan.plan_sha256, completed: next }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || body.saved !== true) throw new Error('save_failed')
      setDone(Boolean(body.completed))
      if (onChange) onChange({ practice_completed: Boolean(body.completed), practice_completed_at: body.completed_at || null })
      setNote(body.completed ? 'ההשלמה נשמרה. זו לא עדות לשליטה בכישור.' : 'הסימון בוטל ונשמר.')
    } catch {
      setNote('השמירה לא הצליחה. המצב הקודם נשאר.')
    } finally {
      setPending(false)
    }
  }

  return { done, toggle, ready: Boolean(plan?.plan_sha256), note, pending, completedAt: plan?.practice_completed_at || null }
}

export function PracticeButton({ done, onToggle, note, pending, completedAt }) {
  const when = completedAt ? formatWhen(completedAt) : ''
  return (
    <div className={`practice${done ? ' is-done' : ''}`}>
      <button type="button" className="done-button" aria-pressed={done} disabled={pending} onClick={onToggle}>
        <span className="done-mark" aria-hidden="true">{done ? '✓' : ''}</span>
        סיימתי את האתגר!
      </button>
      <p className="practice-note" role="status">
        <span>{note || (done ? 'עוד צעד בכיוון הנכון!' : 'אחרי התרגול אפשר לסמן כאן.')}</span>
        <span className="fine">{when ? ` הושלם ב-${when}.` : ''} ההשלמה נשמרת במסלול. זו לא עדות לשליטה בכישור, וציון ההתאמה לא משתנה.</span>
      </p>
    </div>
  )
}

function formatWhen(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function TechDetails({ view }) {
  return (
    <details className="tech">
      <summary>איך המערכת מחשבת את ההמלצות</summary>
      {readingFacts(view).map((line) => <p key={line}>{line}</p>)}
    </details>
  )
}
