import { Link } from "react-router-dom";
import { ArrowLeft, ArrowUpLeft, BookOpen, CircleCheck, Flag, MapPin, Target } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { CompassMark } from "@/components/shared/brand";
import { CompletionButton } from "@/components/shared/completion-button";
import { Collapsible, Ltr, PriorityTag } from "@/components/shared/primitives";
import { futureDirections, jobKey, sortedMissions } from "@/lib/derive";
import { exclusionReason, isHttps } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { BudgetControl } from "./budget-control";
function PlanScreen() {
  const { data } = useCompass();
  const plan = data.weekly_plan;
  if (!plan) {
    return <div className="mx-auto flex min-h-[70dvh] w-full max-w-xl flex-col items-center justify-center gap-5 px-6 text-center">
        <span className="grid size-20 place-items-center rounded-full border border-dashed text-primary/50">
          <CompassMark className="size-12" />
        </span>
        <h1 className="text-2xl font-bold text-primary">עדיין אין מסלול לשבוע</h1>
        <p className="leading-relaxed text-muted-foreground">כשתישמר תוכנית, היא תופיע כאן. תוכנית בדיקה ריקה לא מוצגת.</p>
        <Link to="/matches" className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-medium text-primary hover:bg-secondary">
          בינתיים, למשרות שנשמרו
          <ArrowLeft aria-hidden className="size-4" />
        </Link>
      </div>;
  }
  const missions = sortedMissions(data);
  const future = futureDirections(data);
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-6 md:px-8 md:py-10">
      <header className="rise-in flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">Plan</p>
        <h1 className="text-balance text-3xl font-bold text-primary md:text-4xl">אתגר השבוע</h1>
        <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">צעד אחד מעשי, שנבנה מהדרישות של המשרות שבכיוון שלך.</p>
      </header>

      <ChallengeHero task={plan.practice_task} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <section aria-labelledby="route" className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 id="route" className="text-xl font-bold text-primary md:text-2xl">
              מסלול הלמידה שלך
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {missions.length > 1 && missions.every((m) => m.career_roi.score === missions[0].career_roi.score) ? "\u05E6\u05D9\u05D5\u05DF \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05D6\u05D4\u05D4 \u05D1\u05DB\u05DC \u05D4\u05E9\u05DC\u05D1\u05D9\u05DD, \u05D5\u05DC\u05DB\u05DF \u05D4\u05E1\u05D3\u05E8 \u05D0\u05D9\u05E0\u05D5 \u05DE\u05D1\u05D8\u05D0 \u05E2\u05D3\u05D9\u05E4\u05D5\u05EA." : "\u05D4\u05E9\u05DC\u05D1 \u05D4\u05E8\u05D0\u05E9\u05D5\u05DF \u05D4\u05D5\u05D0 \u05D4\u05D0\u05EA\u05D2\u05E8 \u05E9\u05DC \u05D4\u05E9\u05D1\u05D5\u05E2. \u05D4\u05E9\u05D0\u05E8 \u05DE\u05DE\u05EA\u05D9\u05E0\u05D9\u05DD \u05DC\u05EA\u05D5\u05E8\u05DD."}{" "}
              {plan.recurrence_available ? "\u05D4\u05DB\u05D9\u05D5\u05D5\u05DF \u05D7\u05D5\u05D6\u05E8 \u05D1\u05D9\u05D5\u05EA\u05E8 \u05DE\u05DE\u05E9\u05E8\u05D4 \u05D0\u05D7\u05EA." : "\u05D9\u05E9 \u05DE\u05E9\u05E8\u05D4 \u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05EA \u05D0\u05D7\u05EA \u05E9\u05DE\u05DE\u05E0\u05D4 \u05E0\u05D1\u05E0\u05D4 \u05D4\u05DB\u05D9\u05D5\u05D5\u05DF."}
            </p>
            {(plan.previous_practice_marked || plan.practice_completed) && <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <CircleCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-brand" />
                תרגול סומן כהושלם. זו לא עדות לשליטה, וציון ההתאמה לא השתנה.
              </p>}
          </div>

          <ol className="relative flex flex-col">
            {missions.map((m, i) => <Milestone key={m.skill} mission={m} index={i} challengeGoal={plan.practice_task?.measurable_goal_he} />)}
            <li className="relative flex gap-5 ps-0">
              <div className="flex w-10 shrink-0 justify-center">
                <span className="relative z-10 grid size-10 place-items-center rounded-full border-2 border-primary bg-background text-primary">
                  <MapPin aria-hidden className="size-4" />
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-3 pb-2 pt-1.5">
                <h3 className="text-sm font-bold text-primary">מאיפה הגיע הכיוון</h3>
                {plan.relevant_jobs.length > 0 ? <ul className="flex flex-col gap-2">
                    {plan.relevant_jobs.map((j) => <li key={jobKey(j)}>
                        <Link
    to={`/matches?job=${encodeURIComponent(jobKey(j))}`}
    className="flex min-h-12 items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2.5 hover:border-primary/30"
  >
                          <span className="flex min-w-0 flex-col">
                            <Ltr className="truncate text-sm font-medium text-primary">{j.title}</Ltr>
                            <Ltr className="text-xs text-muted-foreground">{j.company}</Ltr>
                          </span>
                          <ArrowLeft aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                        </Link>
                      </li>)}
                  </ul> : <p className="text-sm text-muted-foreground">לא נשמר מקור לאתגר.</p>}
              </div>
            </li>
          </ol>
        </section>

        <aside className="flex flex-col gap-5 lg:sticky lg:top-6" aria-label="תכנון השבוע">
          <BudgetControl />

          {plan.skipped_skills.length > 0 && <section aria-labelledby="skipped" className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
              <h2 id="skipped" className="text-sm font-bold text-primary">
                מה לא נכנס השבוע
              </h2>
              <ul className="flex flex-col gap-3">
                {plan.skipped_skills.map((s) => <li key={s.skill} className="flex flex-col gap-0.5">
                    <Ltr className="text-sm font-semibold text-primary">{s.skill}</Ltr>
                    <span className="text-xs leading-relaxed text-muted-foreground">{s.reason_he}</span>
                  </li>)}
              </ul>
            </section>}

          {future.length > 0 && <section aria-labelledby="future" className="flex flex-col gap-3 rounded-2xl border border-dashed p-5">
              <h2 id="future" className="text-sm font-bold text-primary">
                עוד תחנות בדרך
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">כישורים מהמשרות הרלוונטיות שאינם באתגר, ואין להם עדות בפרופיל.</p>
              <div className="flex flex-wrap gap-2">
                {future.map((f) => <span key={f} className="inline-flex min-h-8 items-center rounded-full border border-dashed bg-card px-3 text-sm text-primary">
                    <Ltr>{f}</Ltr>
                  </span>)}
              </div>
            </section>}
        </aside>
      </div>

      {plan.excluded_jobs.length > 0 && <Collapsible
    title={<span>
              משרות שלא נכנסו למסלול <Ltr className="font-normal text-muted-foreground">({plan.excluded_jobs.length})</Ltr>
            </span>}
  >
          <ul className="flex flex-col divide-y">
            {plan.excluded_jobs.map((j) => <li key={jobKey(j)} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="flex min-w-0 flex-col">
                  <Ltr className="font-medium text-primary">{j.title}</Ltr>
                  <Ltr className="text-xs">{j.company}</Ltr>
                </span>
                <span className="text-sm text-warning">{exclusionReason(j.reason)}</span>
              </li>)}
          </ul>
        </Collapsible>}
    </div>;
}
function ChallengeHero({ task }) {
  const { data } = useCompass();
  const completed = data.weekly_plan?.practice_completed;
  if (!task) {
    return <section className="rounded-3xl border border-dashed p-8 text-center text-muted-foreground">עדיין אין אתגר שמור לשבוע.</section>;
  }
  return <section aria-labelledby="challenge" className="dark-surface rise-in overflow-hidden rounded-3xl bg-primary text-primary-foreground">
      <div className="grid gap-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative flex flex-col justify-between gap-8 border-b border-primary-foreground/10 p-6 md:p-10 lg:border-b-0 lg:border-e">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                <Flag aria-hidden className="size-3.5" />
                עכשיו
              </span>
              {completed && <span className="rounded-full border border-accent/60 px-3 py-1 text-xs text-accent">הושלם</span>}
            </div>
            <h2 id="challenge" className="sr-only">
              אתגר השבוע
            </h2>
            <Ltr className="font-display text-5xl leading-none md:text-6xl">{task.skills.join(", ")}</Ltr>
            <div className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs text-accent">
                <Target aria-hidden className="size-3.5" />
                יעד
              </span>
              <p className="text-pretty text-lg leading-relaxed">{task.measurable_goal_he || "\u05D0\u05D9\u05DF \u05D9\u05E2\u05D3 \u05E9\u05DE\u05D5\u05E8 \u05DC\u05D0\u05EA\u05D2\u05E8."}</p>
            </div>
          </div>
          <div className="flex flex-col gap-5">
            {task.estimated_hours !== null && <div className="flex items-end gap-3">
                <Ltr className="font-display text-4xl leading-none">{task.estimated_hours}</Ltr>
                <span className="pb-0.5 text-sm text-primary-foreground/70">
                  שעות משוערות
                  <span className="block text-xs text-primary-foreground/50">{task.note_he || "\u05D6\u05D5 \u05D4\u05E0\u05D7\u05D4, \u05DC\u05D0 \u05DE\u05D3\u05D9\u05D3\u05D4."}</span>
                </span>
              </div>}
            <CompletionButton tone="dark" />
          </div>
        </div>

        <div className="flex flex-col gap-8 p-6 md:p-10">
          {task.steps_he.length > 0 && <div className="flex flex-col gap-4">
              <h3 className="text-xs font-medium text-primary-foreground/60">השלבים</h3>
              <ol className="relative flex flex-col gap-4">
                <span aria-hidden className="absolute bottom-3 start-[0.9rem] top-3 w-px bg-primary-foreground/15" />
                {task.steps_he.map((s, i) => <li key={s} className="relative flex items-start gap-4">
                    <span className="z-10 grid size-7 shrink-0 place-items-center rounded-full border border-primary-foreground/25 bg-primary text-xs tabular-nums">
                      <Ltr>{i + 1}</Ltr>
                    </span>
                    <span className="pt-0.5 text-sm leading-relaxed text-primary-foreground/90">{s}</span>
                  </li>)}
              </ol>
            </div>}
          <dl className="grid gap-4 sm:grid-cols-2">
            {task.output_he && <div className="flex flex-col gap-1.5 rounded-2xl bg-primary-foreground/5 p-4">
                <dt className="text-xs text-primary-foreground/60">התוצר</dt>
                <dd className="text-sm leading-relaxed">{task.output_he}</dd>
              </div>}
            {task.success_criteria_he && <div className="flex flex-col gap-1.5 rounded-2xl bg-primary-foreground/5 p-4">
                <dt className="text-xs text-primary-foreground/60">איך יודעים שהצלחת</dt>
                <dd className="text-sm leading-relaxed">{task.success_criteria_he}</dd>
              </div>}
          </dl>
        </div>
      </div>
    </section>;
}
function Milestone({ mission: m, index, challengeGoal }) {
  const now = index === 0;
  const showTask = m.task_he && m.task_he !== challengeGoal;
  return <li className="relative flex gap-5">
      <div className="flex w-10 shrink-0 flex-col items-center">
        <span
    className={cn(
      "relative z-10 grid size-10 place-items-center rounded-full font-display text-sm tabular-nums",
      now ? "bg-accent text-accent-foreground ring-4 ring-accent/25" : "border-2 border-primary/25 bg-background text-primary"
    )}
  >
          <Ltr>{m.career_roi.personal_rank}</Ltr>
        </span>
        <span aria-hidden className={cn("w-0.5 flex-1", now ? "bg-accent" : "border-s-2 border-dashed border-primary/20 bg-transparent")} />
      </div>

      <article className={cn("mb-6 flex flex-1 flex-col gap-4 rounded-2xl border p-5 md:p-6", now ? "border-accent/50 bg-card shadow-sm" : "bg-card/70")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn("text-xs font-medium", now ? "text-brand" : "text-muted-foreground")}>{now ? "\u05E2\u05DB\u05E9\u05D9\u05D5" : "\u05D4\u05EA\u05D7\u05E0\u05D4 \u05D4\u05D1\u05D0\u05D4"}</span>
          <PriorityTag priority={m.priority} />
        </div>
        <div className="flex flex-col gap-1.5">
          <h3 className="font-display text-3xl leading-none text-primary">
            <Ltr>{m.skill}</Ltr>
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {m.job_count == null ? "\u05D4\u05D5\u05D0 \u05D1\u05E1\u05D3\u05E8 \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05E9\u05E0\u05E9\u05DE\u05E8." : <>\u05E0\u05D1\u05D7\u05E8 \u05DB\u05D9 \u05D4\u05D5\u05D0 \u05D7\u05E1\u05E8 \u05D1-<Ltr className="font-semibold text-primary">{m.job_count}</Ltr> \u05DE\u05E9\u05E8\u05D5\u05EA \u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA, \u05D5\u05E0\u05DE\u05E6\u05D0 \u05D1\u05DE\u05E7\u05D5\u05DD{" "}
            <Ltr className="font-semibold text-primary">{m.career_roi.personal_rank}</Ltr> \u05D1\u05E1\u05D3\u05E8 \u05D4\u05E2\u05D3\u05D9\u05E4\u05D5\u05EA \u05D4\u05D0\u05D9\u05E9\u05D9.</>}
          </p>
          {showTask && <p className="text-sm leading-relaxed text-foreground">משימה: {m.task_he}</p>}
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
          {[
    ["\u05D1\u05D9\u05E7\u05D5\u05E9", <Ltr key="d">{m.career_roi.demand_score}</Ltr>],
    ["\u05DE\u05E9\u05E8\u05D5\u05EA", <Ltr key="j">{m.career_roi.unique_relevant_jobs}</Ltr>],
    ["\u05DE\u05E9\u05E7\u05DC", <Ltr key="w">{m.career_roi.requirement_weight}</Ltr>],
    [
      "\u05DE\u05D0\u05DE\u05E5 \u05DE\u05E9\u05D5\u05E2\u05E8",
      m.effort.hours !== null ? <span key="e">
                  <Ltr>{m.effort.hours}</Ltr> שעות
                </span> : <span key="e" className="text-xs font-normal leading-snug text-muted-foreground">
                  אין מספיק מידע להערכת זמן
                </span>
    ]
  ].map(([label, val]) => <div key={label} className="flex flex-col gap-0.5 bg-card px-3 py-2.5">
              <dt className="text-[0.7rem] text-muted-foreground">{label}</dt>
              <dd className="text-sm font-semibold text-primary">{val}</dd>
            </div>)}
        </dl>

        {m.resources.length > 0 && <ul className="flex flex-wrap gap-2">
            {m.resources.filter((r) => isHttps(r.url)).map((r) => <li key={r.url}>
                <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm text-primary hover:bg-ink-soft">
                  <BookOpen aria-hidden className="size-3.5 text-brand" />
                  <Ltr>{r.name}</Ltr>
                  <ArrowUpLeft aria-hidden className="size-3.5 text-muted-foreground" />
                  <span className="sr-only">(נפתח בלשונית חדשה)</span>
                </a>
              </li>)}
          </ul>}
        {!m.resources?.length && m.resource_note_he ? <p className="text-xs leading-relaxed text-muted-foreground">{m.resource_note_he}</p> : null}
        {m.practice_completed_before ? <p className="text-xs leading-relaxed text-muted-foreground">התרגול הקודם סומן כבוצע. זו לא עדות לשליטה, וציון ההתאמה לא השתנה.</p> : null}
        {now && m.career_roi?.precision_note_he ? <p className="text-xs leading-relaxed text-muted-foreground">{m.career_roi.precision_note_he}</p> : null}
      </article>
    </li>;
}
export {
  PlanScreen
};
