import { Link } from "react-router-dom";
import { ArrowLeft, Check, Flag } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { CompletionButton } from "@/components/shared/completion-button";
import { DistributionBar, EmptyNote, FitBadge, Ltr, RightEng, ScoreRing, ScoreText, StatusBadge } from "@/components/shared/primitives";
import { exclusionFor, jobKey, jobScore, jobStatus, statusCounts, topOpportunity } from "@/lib/derive";
import { cn } from "@/lib/utils";
import { exclusionReason } from "@/lib/labels";
function NextOpportunity() {
  const { data } = useCompass();
  const job = topOpportunity(data);
  return <section aria-labelledby="next-op" className="flex flex-col gap-5 rounded-2xl border bg-card p-6">
      <h2 id="next-op" className="text-sm font-medium text-muted-foreground">
        ההזדמנות הבאה
      </h2>
      {job ? <>
          <div className="flex items-start gap-5">
            <ScoreRing score={jobScore(job)} size={84} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <Ltr className="font-display text-2xl leading-tight text-primary">{job.company}</Ltr>
              <Ltr className="text-sm text-foreground">{job.title}</Ltr>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <StatusBadge status={jobStatus(data, job)} />
                <FitBadge fit={job.fit.value} />
              </div>
            </div>
          </div>
          {jobScore(job) === null && <p className="text-sm text-muted-foreground">עדיין אין ציון למשרה הזו.</p>}
          <p className="text-xs text-muted-foreground">ציון התאמה, לא סיכוי להתקבל לעבודה.</p>
          <Link
    to={`/matches?job=${encodeURIComponent(jobKey(job))}`}
    className="mt-auto inline-flex min-h-11 w-fit items-center gap-2 rounded-full border px-4 text-sm font-medium text-primary transition-colors hover:bg-secondary"
  >
            לראות את ההתאמה
            <ArrowLeft aria-hidden className="size-4" />
          </Link>
        </> : <div className="flex flex-col gap-1">
          <p className="font-medium text-primary">עדיין אין משרה על המסלול</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {data.jobs.length > 0 ? "\u05D9\u05E9 \u05DE\u05E9\u05E8\u05D5\u05EA \u05E9\u05DE\u05D5\u05E8\u05D5\u05EA, \u05D0\u05D1\u05DC \u05D0\u05E3 \u05D0\u05D7\u05EA \u05DE\u05D4\u05DF \u05DC\u05D0 \u05E0\u05DB\u05E0\u05E1\u05D4 \u05DC\u05DE\u05E1\u05DC\u05D5\u05DC." : "\u05DE\u05E9\u05E8\u05D5\u05EA \u05D9\u05D5\u05E4\u05D9\u05E2\u05D5 \u05DB\u05D0\u05DF \u05DB\u05E9\u05D9\u05D9\u05D0\u05E1\u05E4\u05D5."}
          </p>
        </div>}
    </section>;
}
function WeeklyChallengeCard() {
  const { data } = useCompass();
  const task = data.weekly_plan?.practice_task;
  const completed = data.weekly_plan?.practice_completed;
  return <section aria-labelledby="challenge-card" className="relative flex flex-col gap-5 overflow-hidden rounded-2xl border bg-card p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="challenge-card" className="text-sm font-medium text-muted-foreground">
          אתגר השבוע
        </h2>
        {completed && <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-brand">
            <Check aria-hidden className="size-3" /> הושלם
          </span>}
      </div>
      {task ? <>
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-accent">
              <Flag aria-hidden className="size-5" />
            </span>
            <div className="flex flex-col gap-1.5">
              <Ltr className="font-display text-2xl leading-tight text-primary">{task.skills.join(", ")}</Ltr>
              <p className="text-pretty text-sm leading-relaxed text-foreground">{task.measurable_goal_he || "\u05D0\u05D9\u05DF \u05D9\u05E2\u05D3 \u05E9\u05DE\u05D5\u05E8 \u05DC\u05D0\u05EA\u05D2\u05E8."}</p>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-3">
            <CompletionButton />
            <Link to="/plan" className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-brand hover:underline">
              למסלול המלא
              <ArrowLeft aria-hidden className="size-4" />
            </Link>
          </div>
        </> : <p className="text-sm text-muted-foreground">עדיין אין אתגר שמור לשבוע.</p>}
    </section>;
}
function JobsOverview() {
  const { data } = useCompass();
  const counts = statusCounts(data);
  const sorted = [...data.jobs].sort((a, b) => (jobScore(b) ?? -1) - (jobScore(a) ?? -1));
  return <section aria-labelledby="jobs-overview" className="flex flex-col gap-5 rounded-2xl border bg-card p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="jobs-overview" className="text-lg font-bold text-primary">
            לאן המצפן מצביע
          </h2>
          <p className="text-sm text-muted-foreground">כל המשרות השמורות, לפי ציון.</p>
        </div>
        {data.jobs.length > 0 && <DistributionBar counts={counts} className="md:w-80" />}
      </div>
      {sorted.length === 0 ? <EmptyNote>עדיין אין משרות על המפה.</EmptyNote> : <div className="-mx-2">
          <div className="hidden px-2 pb-1 text-xs font-medium text-muted-foreground md:grid md:grid-cols-[minmax(0,1.7fr)_10.5rem_7rem_11rem_5rem] md:gap-x-4">
            <span>משרה</span>
            <span>חברה</span>
            <span>סטטוס</span>
            <span>סיבה</span>
            <span className="text-left">ציון</span>
          </div>
          <ul className="flex flex-col">
          {sorted.map((job) => {
    const status = jobStatus(data, job);
    const reason = exclusionFor(data, job);
    return <li key={jobKey(job)}>
                <Link
      to={`/matches?job=${encodeURIComponent(jobKey(job))}`}
                  className="group grid min-h-14 grid-cols-[minmax(0,1fr)_5rem] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 transition-colors hover:bg-secondary/70 md:grid-cols-[minmax(0,1.7fr)_10.5rem_7rem_11rem_5rem] md:gap-x-4"
                >
                  <RightEng className="col-start-1 row-start-1 text-sm font-medium text-primary md:col-start-1">{job.title}</RightEng>
                  <RightEng className="col-start-1 row-start-2 text-xs text-muted-foreground md:col-start-2 md:row-start-1 md:text-sm">{job.company}</RightEng>
                  <span className="col-start-2 row-start-2 justify-self-end md:col-start-3 md:row-start-1 md:justify-self-start">
                    <StatusBadge status={status} />
                  </span>
                  <span className={cn("min-w-0 truncate text-xs text-warning", reason ? "col-span-2 row-start-3 md:col-span-1 md:col-start-4 md:row-start-1" : "hidden md:col-start-4 md:row-start-1 md:block")}>
                    {reason ? exclusionReason(reason) : ""}
                  </span>
                  <span className="col-start-2 row-start-1 justify-self-end md:col-start-5 md:row-start-1">
                    <ScoreText score={jobScore(job)} meter className="text-sm" />
                  </span>
                </Link>
              </li>;
  })}
          </ul>
        </div>}
    </section>;
}
export {
  JobsOverview,
  NextOpportunity,
  WeeklyChallengeCard
};
