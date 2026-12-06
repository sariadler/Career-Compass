import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PracticeButton, usePractice } from '../components'
import { goalCopy, reasonLabel, roleKey, skillKey, sourceLabel } from '../model'
import { useTitle } from '../shell'

function kindLabel(kind) {
  if (kind === 'official_docs') return 'תיעוד רשמי'
  if (kind === 'practical_guide') return 'מדריך מעשי'
  if (kind === 'free_course') return 'קורס חינמי'
  return 'מקור'
}

function scheduleReason(item) {
  if (item.reason === 'over_budget') {
    return item.estimate_hours == null
      ? 'ההערכה לא נכנסת בתקציב השעות.'
      : `הערכה של ${item.estimate_hours} שעות, והיא לא נכנסת בתקציב. זו הנחה, לא מדידה.`
  }
  if (item.reason === 'no_time_estimate') return 'אין מספיק מידע להערכת זמן, אז הכישור לא נכנס כאילו הוא מתאים.'
  if (item.reason === 'practice_already_completed') return 'התרגול הקודם סומן כבוצע. הכישור נשאר פער, בלי שינוי בציון ההתאמה.'
  return 'נשאר מחוץ לשלושת הכישורים של השבוע.'
}

function BudgetForm({ preferences, onPractice, onReload }) {
  const saved = preferences?.weekly_hours
  const [value, setValue] = useState(saved == null ? '' : String(saved))
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setValue(saved == null ? '' : String(saved))
  }, [saved])

  async function save(hours) {
    setPending(true)
    setMessage('')
    try {
      const response = await fetch('/api/learning', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'set_hours', weekly_hours: hours }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || body.saved !== true) throw new Error('save_failed')
      if (onPractice) onPractice({ learning_preferences: { weekly_hours: body.weekly_hours ?? null } })
      setMessage(body.weekly_hours == null
        ? 'נשמר בלי תקציב שעות. המסלול לא מניח זמינות.'
        : `התקציב נשמר: ${body.weekly_hours} שעות בשבוע.`)
    } catch {
      setMessage('התקציב לא נשמר.')
    } finally {
      setPending(false)
    }
  }

  function submit(event) {
    event.preventDefault()
    if (value.trim() === '') {
      save(null)
      return
    }
    if (!/^[0-9]+$/.test(value.trim())) {
      setMessage('אפשר לשמור מספר שלם בין 0 ל-40, או להשאיר את השדה ריק.')
      return
    }
    const hours = Number(value.trim())
    if (hours > 40) {
      setMessage('אפשר לשמור עד 40 שעות. מעל זה הקלט נדחה.')
      return
    }
    save(hours)
  }

  async function refresh() {
    setPending(true)
    setMessage('')
    try {
      const response = await fetch('/api/learning', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'refresh_plan' }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok || body.ok !== true) throw new Error('refresh_failed')
      setMessage(body.plans_inserted
        ? 'נשמר מסלול חדש לפי התקציב. המסלולים הקודמים נשארו.'
        : 'המסלול הנוכחי כבר תואם את מה שנשמר, ולא נוצרה שורה נוספת.')
      if (onReload) await onReload()
    } catch {
      setMessage('המסלול לא עודכן.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="budget" onSubmit={submit}>
      <label htmlFor="weekly-hours">תקציב שעות שבועי</label>
      <input id="weekly-hours" inputMode="numeric" value={value} onChange={(event) => setValue(event.target.value)} disabled={pending} />
      <div className="budget-actions">
        <button type="submit" className="button" disabled={pending}>שמירת התקציב</button>
        <button type="button" className="more" disabled={pending} onClick={() => save(null)}>בלי תקציב</button>
        <button type="button" className="more" disabled={pending} onClick={refresh}>לעדכן את המסלול עכשיו</button>
      </div>
      <p className="quiet" role="status">{message || 'השדה הריק נשמר בלי תקציב. 0 עד 40 הן שעות שנבחרו, לא מדידה.'}</p>
    </form>
  )
}

function ResourceList({ mission }) {
  const resources = mission.resources || []
  if (!resources.length) {
    return mission.resource_note_he ? <p className="quiet">{mission.resource_note_he}</p> : null
  }
  return (
    <ul className="resource-list">
      {resources.map((resource) => (
        <li key={resource.url}>
          <a className="resource-link" href={resource.url} target="_blank" rel="noreferrer">{resource.name}</a>
          <span className="quiet"> · {kindLabel(resource.kind)}</span>
          {resource.why_he ? <p className="quiet">{resource.why_he}</p> : null}
        </li>
      ))}
    </ul>
  )
}

function skippedThisWeek(plan) {
  const listed = plan?.learning_time_budget?.not_scheduled || []
  const seen = new Set(listed.map((item) => skillKey(item.skill)))
  const overflow = (plan?.deferred_gaps || [])
    .filter((name) => !seen.has(skillKey(name)))
    .map((name) => ({ skill: name, reason: 'mission_limit' }))
  return [...listed, ...overflow]
}

function sourcesOf(plan) {
  const seen = new Map()
  for (const mission of plan?.missions || []) {
    for (const source of mission.learning_sources || []) {
      const key = roleKey(source)
      if (!seen.has(key)) seen.set(key, source)
    }
  }
  return [...seen.values()]
}

export function Plan({ view, onPractice, onReload }) {
  useTitle('Weekly Learning Plan')
  const plan = view.plan
  const goal = goalCopy(plan)
  const practice = usePractice(plan, (patch) => onPractice && onPractice({ weekly_plan: patch }))

  if (!plan) {
    return (
      <article className="rise">
        <p className="kicker" lang="en">Weekly Learning Plan</p>
        <h1 className="display-he">עדיין אין מסלול לשבוע</h1>
        <p className="lede">כשתישמר תוכנית, היא תופיע כאן. תוכנית בדיקה ריקה לא מוצגת.</p>
      </article>
    )
  }

  const sources = sourcesOf(plan)
  const goalText = goal.stored || ''
  const missions = plan.missions || []
  const scores = missions.map((mission) => mission.career_roi?.score)
  const sameScore = scores.length > 1 && scores.every((score) => score != null && score === scores[0])

  return (
    <article className="rise">
      <section className={`card mission on-petrol${practice.done ? ' is-complete' : ''}`}>
        <p className="kicker" lang="en">Your next move</p>
        <h1 className="display-he">אתגר השבוע</h1>
        {goal.skill ? <p className="display-en" lang="en" style={{ fontSize: 'clamp(2.1rem, 4vw, 3.2rem)', marginTop: '0.4rem' }}><bdi>{goal.skill}</bdi></p> : null}
        <p lang="he">{goalText || 'אין יעד שמור לאתגר.'}</p>
        {plan.practice_task?.steps_he?.length ? (
          <ol className="steps">
            {plan.practice_task.steps_he.map((step) => <li key={step}>{step}</li>)}
          </ol>
        ) : null}
        {plan.practice_task?.output_he ? <p className="quiet">התוצר: {plan.practice_task.output_he}</p> : null}
        {plan.practice_task?.success_criteria_he ? <p className="quiet">הצלחה: {plan.practice_task.success_criteria_he}</p> : null}
        {plan.practice_task && plan.practice_task.estimated_hours != null ? (
          <p className="quiet">הערכת זמן לתרגול ראשון: <bdi dir="ltr">{plan.practice_task.estimated_hours}</bdi> שעות. זו הנחה, לא מדידה.</p>
        ) : null}
        {plan.practice_task?.note_he ? <p className="quiet">{plan.practice_task.note_he}</p> : null}
        {practice.ready ? <PracticeButton done={practice.done} onToggle={practice.toggle} note={practice.note} pending={practice.pending} completedAt={practice.completedAt} /> : null}
      </section>

      <section className="card" style={{ marginTop: '0.75rem' }}>
        <h2>מסלול הלמידה שלך</h2>
        <p className="quiet">
          {sameScore
            ? <>ציון הלמידה <bdi dir="ltr">{scores[0]}</bdi> זהה בכל השלבים, אז אין יתרון לשלב אחד על האחר. זה ציון למידה, לא סיכוי להתקבל. </>
            : 'השלב הראשון הוא האתגר שנשמר. השאר מחכים בתור. '}
          {plan.recurrence_available ? 'הכיוון חוזר ביותר ממשרה רלוונטית אחת.' : 'יש משרה רלוונטית אחת, אז זה עדיין לא כיוון שחוזר.'}
        </p>
        <p className="quiet">{plan.learning_time_budget?.note_he || 'לא הוגדר תקציב שעות. המסלול לא מניח כמה זמן פנוי.'}</p>
        <BudgetForm preferences={view.preferences} onPractice={onPractice} onReload={onReload} />
        <ol className="roadmap">
          {missions.map((mission, index) => {
            const sameGoal = mission.task_he && goalText && mission.task_he === goalText
            return (
              <li key={skillKey(mission.skill)} className={index === 0 ? 'is-now' : ''}>
                <p className="kicker">{index === 0 ? 'עכשיו' : 'התחנה הבאה'}</p>
                <h3 className="skill-name" lang="en"><bdi>{mission.skill}</bdi></h3>
                {index === 0 && practice.done ? <p className="quiet">האתגר סומן כבוצע.</p> : null}
                {mission.task_he && !sameGoal ? <p lang="he">{mission.task_he}</p> : null}
                <p className="quiet">
                  ביקוש <bdi dir="ltr">{mission.career_roi?.demand_score ?? mission.career_roi?.score ?? ''}</bdi>
                  {mission.career_roi?.unique_relevant_jobs != null ? <> · <bdi dir="ltr">{mission.career_roi.unique_relevant_jobs}</bdi> משרות × 10 + משקל <bdi dir="ltr">{mission.career_roi.requirement_weight}</bdi></> : null}
                  {mission.effort?.hours != null ? <> · מאמץ משוער <bdi dir="ltr">{mission.effort.hours}</bdi> שעות, הנחה</> : mission.effort?.basis === 'unavailable' ? ' · אין מספיק מידע להערכת זמן' : null}
                  {mission.career_roi?.personal_rank != null ? <> · עדיפות אישית <bdi dir="ltr">{mission.career_roi.personal_rank}</bdi></> : null}
                </p>
                {index === 0 && mission.career_roi?.precision_note_he ? <p className="quiet">{mission.career_roi.precision_note_he}</p> : null}
                {mission.practice_completed_before ? <p className="quiet">התרגול הקודם סומן כבוצע. זו לא עדות לשליטה, וציון ההתאמה לא השתנה.</p> : null}
                <ResourceList mission={mission} />
              </li>
            )
          })}
        </ol>
      </section>

      {skippedThisWeek(plan).length ? (
        <section className="card" style={{ marginTop: '0.75rem' }}>
          <h2>מה לא נכנס השבוע</h2>
          <ul className="role-list">
            {skippedThisWeek(plan).map((item) => (
              <li key={skillKey(item.skill)} className="spread">
                <span className="skill-name" lang="en"><bdi>{item.skill}</bdi></span>
                <span className="quiet">{scheduleReason(item)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.outsidePlan.length ? (
        <section className="card" style={{ marginTop: '1rem' }}>
          <h2>עוד תחנות בדרך</h2>
          <p className="quiet">כישורים שמופיעים במשרה הרלוונטית, מחוץ לאתגר השבוע. אין להם עדות בפרופיל, וזה לא אומר שהם לא מוכרים.</p>
          <ul className="chips-cloud">
            {view.outsidePlan.map((gap) => (
              <li key={skillKey(gap.name)} className="cloud-item" lang="en"><bdi>{gap.name}</bdi></li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card" style={{ marginTop: '0.75rem' }}>
        <h2>מאיפה הגיע הכיוון</h2>
        <p className="quiet">ההמלצה יצאה מהמודעה עצמה.</p>
        <ul className="role-list">
          {sources.map((source) => (
            <li key={roleKey(source)}>
              <Link className="role-link" to={`/matches?role=${encodeURIComponent(roleKey(source))}`}>
                <span lang="en"><bdi>{source.title}</bdi></span>
                <span className="quiet" lang="en"><bdi>{source.company}</bdi> · {sourceLabel(source.source)}</span>
              </Link>
            </li>
          ))}
          {sources.length === 0 ? <li className="empty">לא נשמר מקור לאתגר.</li> : null}
        </ul>
      </section>

      {(plan.excluded_jobs || []).length ? (
        <details className="tech">
          <summary>משרות שלא נכנסו למסלול · <bdi dir="ltr">{plan.excluded_jobs.length}</bdi></summary>
          <ul className="role-list">
            {plan.excluded_jobs.map((job) => (
              <li key={roleKey(job)} className="spread">
                <span>
                  <span lang="en"><bdi>{job.title}</bdi></span>
                  <span className="quiet" lang="en"> <bdi>{job.company}</bdi></span>
                </span>
                <span className="badge badge-excluded">{reasonLabel(job.reason)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </article>
  )
}
