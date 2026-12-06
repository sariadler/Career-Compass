import { Link } from 'react-router-dom'
import { Compass, PracticeButton, ScoreRing, ScoreText, StatusBadge, StatusSpread, TechDetails, usePractice } from '../components'
import { fitLabel, formatWhen, goalCopy, reasonLabel } from '../model'
import { useTitle } from '../shell'
import { ProfilePanel } from './ProfilePanel'

export function Overview({ view, onPractice, onReload }) {
  useTitle('הצעד הבא')
  const featured = [...view.relevantJobs].sort((left, right) => (right.score ?? -1) - (left.score ?? -1))[0] || null
  const goal = goalCopy(view.plan)
  const practiceState = usePractice(view.plan, (patch) => onPractice && onPractice({ weekly_plan: patch }))
  const ranked = [...view.jobs].sort((left, right) => (right.score ?? -1) - (left.score ?? -1))
  const collected = view.counts.jobs ?? view.jobs.length
  const relevant = view.plan ? view.plan.relevant_job_count : 0
  const practice = view.plan?.missions?.length || 0

  return (
    <article className="rise">
      <ProfilePanel profile={view.profile} weeklyHours={view.preferences?.weekly_hours} reportEmail={view.preferences?.report_email || ''} onReload={onReload} />
      <div className="top">
        <section className="hero on-petrol">
          <div className="hero-copy">
            <p className="kicker" lang="en">Career Compass</p>
            <h1 className="display-he">הקריירה שלך, בכיוון הנכון</h1>
            <p className="lede">{view.profile ? 'המצפן מכיר את הפרופיל המקצועי שלך, ומצביע על הצעד הבא.' : 'המשרות שנאספו כבר מצביעות על הצעד הבא. מכאן מתחיל המסלול.'}</p>
            <dl className="hero-stats">
              <div className="hero-stat">
                <b><bdi dir="ltr">{collected}</bdi></b>
                <span>משרות שנאספו</span>
              </div>
              <div className="hero-stat">
                <b><bdi dir="ltr">{relevant}</bdi></b>
                <span>משרות רלוונטיות</span>
              </div>
              <div className="hero-stat">
                <b><bdi dir="ltr">{practice}</bdi></b>
                <span>כישורים ללמידה</span>
              </div>
            </dl>
            <p className="meta">
              עודכן <bdi dir="ltr">{formatWhen(view.jobsLastSeenAt)}</bdi>, שעון ישראל.
            </p>
          </div>
          <Compass missions={view.plan?.missions || []} />
        </section>

        <div className="stack two">
          <section className="card lead-job">
            <p className="kicker">ההזדמנות הבאה</p>
            {featured ? (
              <>
                <div className="score-pair">
                  {featured.score != null ? (
                    <ScoreRing score={featured.score} label={`ציון ההתאמה של ${featured.company}: ${featured.score} מתוך 100. זה לא סיכוי להתקבל.`} />
                  ) : <p className="quiet">עדיין אין ציון למשרה הזו.</p>}
                  <div>
                    <h2 className="skill-name" lang="en"><bdi>{featured.title}</bdi></h2>
                    <p className="quiet" lang="en"><bdi>{featured.company}</bdi></p>
                    <div className="badges">
                      <StatusBadge standing={featured.standing} />
                      <span className="badge badge-plain">{fitLabel(featured.fitValue)}</span>
                    </div>
                  </div>
                </div>
                <Link className="button" to={`/matches?role=${encodeURIComponent(featured.key)}`}>לראות את ההתאמה</Link>
              </>
            ) : (
              <>
                <h2>עדיין אין משרה על המסלול</h2>
                <p className="quiet">{view.jobs.length ? 'יש משרות שמורות, אבל אף אחת לא נכנסה למסלול השבוע.' : 'ברגע שייאספו משרות, הן יופיעו כאן.'}</p>
              </>
            )}
          </section>

          <section className={`card mint-rail lead-next${practiceState.done ? ' is-complete' : ''}`}>
            <p className="kicker" lang="en">Your next move</p>
            <h2>אתגר השבוע</h2>
            {goal.skill ? (
              <>
                <p className="skill-name" lang="en"><bdi>{goal.skill}</bdi></p>
                <p>{goal.stored || 'אין יעד שמור לאתגר.'}</p>
                {practiceState.ready ? <PracticeButton done={practiceState.done} onToggle={practiceState.toggle} note={practiceState.note} pending={practiceState.pending} completedAt={practiceState.completedAt} /> : null}
                <Link className="button button-ghost" to="/plan">למסלול המלא</Link>
              </>
            ) : <p className="quiet">עדיין אין אתגר שמור לשבוע.</p>}
          </section>
        </div>
      </div>

      <section className="card board">
        <div>
          <h2>לאן המצפן מצביע</h2>
          <p className="quiet"><bdi dir="ltr">{view.jobs.length}</bdi> משרות שנשמרו. זו תמונה אישית, לא תמונת שוק.</p>
          <StatusSpread
            relevant={view.relevantJobs.length}
            potential={view.potentialJobs.length}
            excluded={view.excludedJobs.length}
          />
        </div>
        <ul className="role-list">
          {ranked.map((job) => (
            <li key={job.key}>
              <Link className="role-link" to={`/matches?role=${encodeURIComponent(job.key)}`}>
                <span className="role-top">
                  <span lang="en"><bdi>{job.title}</bdi></span>
                  <ScoreText score={job.score} />
                </span>
                <span className="quiet" lang="en"><bdi>{job.company}</bdi></span>
                <span className="badges">
                  <StatusBadge standing={job.standing} />
                  {job.exclusion ? <span className="badge badge-plain">{reasonLabel(job.exclusion.reason)}</span> : null}
                </span>
              </Link>
            </li>
          ))}
          {ranked.length === 0 ? <li className="empty">עדיין אין משרות על המפה.</li> : null}
        </ul>
      </section>
      <TechDetails view={view} />
    </article>
  )
}
