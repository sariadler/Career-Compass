import { useState } from "react";
import { ArrowRight, ArrowUpLeft, CircleHelp, MapPin, Wifi } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { EmptyNote, FitBadge, Ltr, PriorityTag, ScoreRing, SkillChip, StatusBadge } from "@/components/shared/primitives";
import { exclusionFor, jobScore, jobStatus } from "@/lib/derive";
import { evidenceKindLabel, exclusionReason, formatDate, isHttps, notEvaluatedLabel, statusExplanation } from "@/lib/labels";
const componentLabels = { skills: "\u05DB\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD", experience: "\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF", education: "\u05D4\u05E9\u05DB\u05DC\u05D4" };
function Section({ title, children }) {
  return <section className="flex flex-col gap-3 border-t pt-6">
      <h3 className="text-sm font-bold text-primary">{title}</h3>
      {children}
    </section>;
}
function JobDetail({ job, onBack }) {
  const { data } = useCompass();
  const status = jobStatus(data, job);
  const reason = exclusionFor(data, job);
  const pm = job.personal_match;
  const score = jobScore(job);
  const [openSkill, setOpenSkill] = useState(null);
  const components = pm?.components;
  const missingComponents = Object.keys(componentLabels).filter((k) => components && !components[k]);
  const posted = formatDate(job.posted_at);
  const seen = formatDate(job.last_seen_at);
  const matched = pm?.matched_skills ?? [];
  const openMatched = matched.find((m) => m.name === openSkill);
  const openGap = job.gaps.find((g) => g.skill === openSkill);
  return <article aria-labelledby="job-title" className="rise-in flex flex-col gap-6 rounded-3xl border bg-card p-5 md:p-8">
      <button type="button" onClick={onBack} className="-ms-2 inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full px-2 text-sm font-medium text-brand lg:hidden">
        <ArrowRight aria-hidden className="size-4" />
        חזרה לרשימה
      </button>

      <header className="flex flex-col-reverse gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-3">
          <Ltr className="font-display text-lg text-muted-foreground">{job.company}</Ltr>
          <h2 id="job-title" className="text-balance text-2xl font-bold leading-tight text-primary xl:text-3xl">
            <Ltr>{job.title}</Ltr>
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <MapPin aria-hidden className="size-4" />
              {job.location ? <Ltr>{job.location}</Ltr> : "\u05DE\u05D9\u05E7\u05D5\u05DD \u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8"}
            </span>
            <span className="flex items-center gap-1.5">
              <Wifi aria-hidden className="size-4" />
              {job.is_remote === true ? "\u05DE\u05E8\u05D7\u05D5\u05E7" : job.is_remote === false ? "\u05DC\u05D0 \u05DE\u05E8\u05D7\u05D5\u05E7" : "\u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8 \u05D0\u05DD \u05D4\u05DE\u05E9\u05E8\u05D4 \u05DE\u05E8\u05D7\u05D5\u05E7"}
            </span>
            <span>
              מקור: <Ltr>{job.source === "jsearch" ? "JSearch" : job.source || "\u05DE\u05E7\u05D5\u05E8 \u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8"}</Ltr>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={status} />
            <FitBadge fit={job.fit.value} />
          </div>
          <p className="text-sm leading-relaxed text-foreground">
            {statusExplanation[status]}
            {reason && <>
                {" "}
                סיבה: <span className="font-medium text-warning">{exclusionReason(reason)}</span>.
              </>}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-background p-4 md:flex-col md:items-center md:text-center">
          <ScoreRing score={score} size={112} stroke={8} />
          <p className="max-w-[9rem] text-xs leading-relaxed text-muted-foreground">
            {score === null ? "\u05D0\u05D9\u05DF \u05E6\u05D9\u05D5\u05DF \u05D0\u05D9\u05E9\u05D9 \u05DC\u05DE\u05E9\u05E8\u05D4 \u05D4\u05D6\u05D5. \u05D6\u05D4 \u05DC\u05D0 \u05E6\u05D9\u05D5\u05DF \u05E0\u05DE\u05D5\u05DA." : "\u05E6\u05D9\u05D5\u05DF \u05D4\u05EA\u05D0\u05DE\u05D4, \u05DC\u05D0 \u05E1\u05D9\u05DB\u05D5\u05D9 \u05DC\u05D4\u05EA\u05E7\u05D1\u05DC \u05DC\u05E2\u05D1\u05D5\u05D3\u05D4."}
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {posted && <span className="text-muted-foreground">
            פורסמה <Ltr className="text-foreground">{posted}</Ltr>
          </span>}
        {seen && <span className="text-muted-foreground">
            נראתה לאחרונה <Ltr className="text-foreground">{seen}</Ltr>
          </span>}
        {isHttps(job.apply_url) ? <a href={job.apply_url} target="_blank" rel="noreferrer" className="ms-auto inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            למודעה המקורית
            <ArrowUpLeft aria-hidden className="size-4" />
            <span className="sr-only">(נפתח בלשונית חדשה)</span>
          </a> : <span className="ms-auto text-xs text-muted-foreground">לא נשמר קישור למודעה המקורית.</span>}
      </div>

      <Section title="איך נבנה הציון">
        {components ? <div className="flex flex-col gap-4">
            {Object.keys(componentLabels).map((k) => {
    const c = components[k];
    if (!c) return null;
    return <div key={k} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-primary">{componentLabels[k]}</span>
                    <Ltr className="tabular-nums text-muted-foreground">
                      <span className="font-semibold text-primary">{c.points}</span> / {c.max}
                    </Ltr>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${componentLabels[k]}: ${c.points} \u05E0\u05E7\u05D5\u05D3\u05D5\u05EA \u05DE\u05EA\u05D5\u05DA ${c.max}`}>
                    <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${c.points / c.max * 100}%` }} />
                  </div>
                </div>;
  })}
            {missingComponents.length > 0 && <p className="text-xs text-muted-foreground">לא נכלל בציון: {missingComponents.map((k) => componentLabels[k]).join(", ")}.</p>}
            {pm && pm.not_evaluated.length > 0 && <p className="text-xs text-muted-foreground">לא נבדק: {pm.not_evaluated.map((n) => notEvaluatedLabel[n] ?? n).join(", ")}.</p>}
          </div> : <EmptyNote>אין פירוט רכיבים שמור.</EmptyNote>}
      </Section>

      {job.quote && <blockquote dir="ltr" className="border-s-2 border-accent ps-4 text-left font-display text-lg italic leading-relaxed text-primary/90">
          “{job.quote}”
        </blockquote>}

      <div className="grid gap-6 border-t pt-6 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-bold text-primary">כישורים עם עדות</h3>
          {matched.length > 0 ? <div className="flex flex-wrap gap-2">
              {matched.map((m) => <SkillChip key={m.name} name={m.name} tone="evidence" pressed={openSkill === m.name} onClick={() => setOpenSkill(openSkill === m.name ? null : m.name)} />)}
            </div> : <EmptyNote>לא נשמרה עדות לכישור תואם.</EmptyNote>}
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-bold text-primary">פערים</h3>
          {job.gaps.length > 0 ? <div className="flex flex-wrap gap-2">
              {job.gaps.map((g) => <span key={g.skill} className="inline-flex items-center gap-1.5">
                  <SkillChip name={g.skill} tone="gap" pressed={openSkill === g.skill} onClick={() => setOpenSkill(openSkill === g.skill ? null : g.skill)} />
                  <PriorityTag priority={g.priority} />
                </span>)}
            </div> : <EmptyNote>אין פער שמור לציון האחרון.</EmptyNote>}
        </section>
      </div>

      {(openMatched || openGap) && <div role="status" className="rise-in -mt-2 rounded-xl bg-background p-4 text-sm leading-relaxed">
          {openMatched ? <p>
              <Ltr className="font-semibold text-primary">{openMatched.name}</Ltr>: העדות הגיעה מ{evidenceKindLabel[openMatched.evidence_kind]}, <bdi className="font-medium">{openMatched.source}</bdi>.
            </p> : openGap ? <p>
              <Ltr className="font-semibold text-primary">{openGap.skill}</Ltr> מופיע במודעה ולא נמצאה לו עדות בפרופיל. זה לא אומר שהכישור לא מוכר לך.
            </p> : null}
        </div>}

      {pm && pm.experience_gaps.length > 0 && <Section title="הערות על ניסיון">
          <ul className="flex flex-col gap-2 text-sm leading-relaxed">
            {pm.experience_gaps.map((e) => <li key={e} className="rounded-lg bg-background px-3 py-2">
                {e}
              </li>)}
          </ul>
        </Section>}

      {pm && pm.uncertain_requirements.length > 0 && <Section title="דרישות לא ודאיות">
          <div className="flex flex-wrap gap-2">
            {pm.uncertain_requirements.map((u) => <span key={u} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-dashed px-3 text-sm text-muted-foreground">
                <CircleHelp aria-hidden className="size-3.5" />
                <Ltr>{u}</Ltr>
              </span>)}
          </div>
          <p className="text-xs text-muted-foreground">דרישות שלא ניתן היה לאמת מול הפרופיל.</p>
        </Section>}

      {job.requirements_not_extracted.length > 0 && <p className="border-t pt-4 text-xs text-muted-foreground">
          נזכרו במודעה ולא נכנסו לציון: <Ltr>{job.requirements_not_extracted.join(", ")}</Ltr>
        </p>}
    </article>;
}
export {
  JobDetail
};
