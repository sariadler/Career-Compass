import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Collapsible, EmptyNote, Ltr, PriorityTag, SkillChip } from "@/components/shared/primitives";
import { relevantGaps, skillDemand, sortedMissions, strengths, unverified } from "@/lib/derive";
import { cn } from "@/lib/utils";
import { SkillDrawer } from "./skill-drawer";
function SkillsScreen() {
  const { data } = useCompass();
  const [drawer, setDrawer] = useState(null);
  const missions = sortedMissions(data);
  const str = strengths(data);
  const gaps = relevantGaps(data);
  const unv = unverified(data);
  const stats = [
    { label: "\u05DE\u05D5\u05DE\u05DC\u05E6\u05D9\u05DD \u05DC\u05DC\u05DE\u05D9\u05D3\u05D4", value: missions.length },
    { label: "\u05D7\u05D5\u05D6\u05E7\u05D5\u05EA \u05E2\u05DD \u05E2\u05D3\u05D5\u05EA", value: str.length },
    { label: "\u05E4\u05E2\u05E8\u05D9\u05DD \u05D1\u05DE\u05E9\u05E8\u05D4 \u05D4\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05EA", value: gaps.length },
    { label: "\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D0\u05DE\u05EA", value: unv.length }
  ];
  const openSkill = (name) => setDrawer({ kind: "skill", name });
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-6 md:px-8 md:py-10">
      <header className="rise-in flex flex-col gap-2">
        <p className="text-sm font-medium text-brand">Skills</p>
        <h1 className="text-balance text-3xl font-bold text-primary md:text-4xl">מפת הכישורים שלך</h1>
        <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">
          המסך מבוסס על <Ltr className="font-semibold text-primary">{data.jobs.length}</Ltr> משרות שמורות. זו תמונה אישית, לא תמונת שוק. כל כישור נספר פעם אחת בכל משרה.
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-4">
        {stats.map((s) => <div key={s.label} className="flex flex-col gap-1 bg-card p-5">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="font-display text-4xl text-primary">
              <Ltr>{s.value}</Ltr>
            </dd>
          </div>)}
      </dl>

      <RecommendedSkills onOpen={openSkill} />
      <DemandChart onOpen={openSkill} />

      <section aria-labelledby="known" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id="known" className="text-xl font-bold text-primary md:text-2xl">
            הכישורים, לפי מה שידוע
          </h2>
          <p className="text-sm text-muted-foreground">היעדר עדות בפרופיל אינו הוכחה שכישור לא מוכר לך.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <KnowledgeColumn title="חוזקות עם עדות" hint="נמצאה עדות בפרויקט, בקורות החיים או בכישור שצוין." tone="evidence" empty="לא נמצאה עדות שמורה.">
            {str.map((s) => <SkillChip key={s.skill} name={s.skill} tone="evidence" onClick={() => openSkill(s.skill)} />)}
          </KnowledgeColumn>
          <KnowledgeColumn title="פערים שזוהו" hint="מופיעים במשרות הרלוונטיות, בלי עדות בפרופיל." tone="gap" empty="אין פערים שמורים.">
            {gaps.map((g) => <SkillChip key={g.skill} name={g.skill} tone="gap" onClick={() => openSkill(g.skill)} />)}
          </KnowledgeColumn>
          <KnowledgeColumn title="לא ניתן לאמת" hint="דרישות שלא ניתן היה לבדוק מול הפרופיל." tone="unknown" empty="אין דרישה שמורה שלא ניתן היה לאמת.">
            {unv.map((u) => <SkillChip key={u.requirement} name={u.requirement} tone="unknown" onClick={() => setDrawer({ kind: "requirement", name: u.requirement, jobs: u.jobs })} />)}
          </KnowledgeColumn>
        </div>
      </section>

      <SkillDrawer target={drawer} onClose={() => setDrawer(null)} />
    </div>;
}
function KnowledgeColumn({ title, hint, tone, empty, children }) {
  return <div className={cn("flex flex-col gap-3 rounded-2xl border p-5", tone === "evidence" ? "bg-card" : "bg-card/60")}>
      <div className="flex items-center gap-2">
        <span aria-hidden className={cn("size-2.5 rounded-full", tone === "evidence" && "bg-accent", tone === "gap" && "border border-dashed border-warning", tone === "unknown" && "border border-dashed border-muted-foreground")} />
        <h3 className="text-sm font-bold text-primary">{title}</h3>
        <Ltr className="ms-auto text-xs text-muted-foreground">{children.length}</Ltr>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      {children.length > 0 ? <div className="flex flex-wrap gap-2">{children}</div> : <EmptyNote>{empty}</EmptyNote>}
    </div>;
}
function RecommendedSkills({ onOpen }) {
  const { data } = useCompass();
  const missions = sortedMissions(data);
  const allEqual = missions.length > 1 && missions.every((m) => m.career_roi.score === missions[0].career_roi.score);
  return <section aria-labelledby="grow" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 id="grow" className="text-xl font-bold text-primary md:text-2xl">
          איפה אפשר להתחזק?
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          ציון הלמידה הוא סדר עדיפות, לא סיכוי להתקבל.
          {allEqual && " \u05D4\u05E6\u05D9\u05D5\u05DF \u05D6\u05D4\u05D4 \u05D0\u05E6\u05DC \u05DB\u05DC \u05D4\u05DB\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD, \u05D5\u05DC\u05DB\u05DF \u05D0\u05D9\u05DF \u05D9\u05EA\u05E8\u05D5\u05DF \u05DC\u05D0\u05D7\u05D3 \u05DE\u05D4\u05DD."}
        </p>
      </div>
      {missions.length === 0 ? <EmptyNote>עדיין אין כישורים על המסלול השבועי.</EmptyNote> : <ol className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          {missions.map((m, i) => {
    const first = i === 0;
    const company = m.learning_sources[0]?.company;
    return <li
      key={m.skill}
      className={cn(
        "flex flex-col gap-5 rounded-2xl border p-6",
        first ? "dark-surface bg-primary text-primary-foreground lg:row-span-2" : "bg-card"
      )}
    >
                <div className="flex items-center justify-between gap-3">
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", first ? "bg-accent text-accent-foreground" : "bg-secondary text-primary")}>{first ? "\u05D4\u05E9\u05D1\u05D5\u05E2" : "\u05D0\u05D7\u05E8 \u05DB\u05DA"}</span>
                  <PriorityTag priority={m.priority} />
                </div>
                <div className="flex flex-col gap-2">
                  <Ltr className={cn("font-display leading-none", first ? "text-5xl" : "text-3xl text-primary")}>{m.skill}</Ltr>
                  <p className={cn("text-sm leading-relaxed", first ? "text-primary-foreground/75" : "text-muted-foreground")}>
                    חסר ב-<Ltr className="font-semibold">{m.career_roi.unique_relevant_jobs}</Ltr> משרות רלוונטיות
                    {company && <>
                        , למשל אצל <Ltr className="font-semibold">{company}</Ltr>
                      </>}
                    .
                  </p>
                </div>
                {first && <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-primary-foreground/10 text-center">
                    {[
      ["\u05D1\u05D9\u05E7\u05D5\u05E9", m.career_roi.demand_score],
      ["\u05DE\u05E9\u05E8\u05D5\u05EA", m.career_roi.unique_relevant_jobs],
      ["\u05DE\u05E9\u05E7\u05DC \u05D3\u05E8\u05D9\u05E9\u05D4", m.career_roi.requirement_weight]
    ].map(([l, v]) => <div key={l} className="flex flex-col gap-0.5 bg-primary px-2 py-3">
                        <dt className="text-[0.7rem] text-primary-foreground/60">{l}</dt>
                        <dd className="font-display text-xl">
                          <Ltr>{v}</Ltr>
                        </dd>
                      </div>)}
                  </dl>}
                <div className="mt-auto flex flex-wrap gap-2">
                  <button
      type="button"
      onClick={() => onOpen(m.skill)}
      className={cn("inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium", first ? "border-primary-foreground/25 hover:bg-primary-foreground/10" : "text-primary hover:bg-secondary")}
    >
                    לראות איפה זה מופיע
                  </button>
                  <Link
      to="/plan"
      className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold", first ? "bg-primary-foreground text-primary hover:bg-primary-foreground/90" : "text-brand hover:underline")}
    >
                    למסלול השבוע
                    <ArrowLeft aria-hidden className="size-4" />
                  </Link>
                </div>
              </li>;
  })}
        </ol>}
      <Collapsible title="איך מחושב ציון הלמידה">
        <div className="flex flex-col gap-3">
          <p>ציון הלמידה עונה על שאלה אחת: איזה כישור יפתח לך הכי הרבה דלתות מבין המשרות ששמרת. שלושה דברים משפיעים עליו:</p>
          <ul className="flex list-disc flex-col gap-1.5 ps-5">
            <li>
              <span className="font-medium text-primary">ביקוש</span>: כמה פעמים הכישור מופיע במשרות הרלוונטיות.
            </li>
            <li>
              <span className="font-medium text-primary">משרות</span>: בכמה משרות שונות הוא חסר לך.
            </li>
            <li>
              <span className="font-medium text-primary">משקל דרישה</span>: דרישה מחייבת שוקלת יותר מדרישה מועדפת.
            </li>
          </ul>
          <p>זה סדר עדיפות אישי בתוך המשרות השמורות, לא סיכוי להתקבל ולא תמונת שוק.</p>
        </div>
      </Collapsible>
    </section>;
}
function DemandChart({ onOpen }) {
  const { data } = useCompass();
  const [scope, setScope] = useState("all");
  const [expanded, setExpanded] = useState(false);
  const { rows, total } = skillDemand(data, scope);
  const evidenced = new Set(strengths(data).map((s) => s.skill));
  const gapSet = new Set(relevantGaps(data).map((g) => g.skill));
  const shown = expanded ? rows : rows.slice(0, 8);
  return <section aria-labelledby="demand" className="flex flex-col gap-5 rounded-3xl border bg-card p-5 md:p-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="demand" className="text-xl font-bold text-primary md:text-2xl">
            מה המשרות האלה מבקשות
          </h2>
          <p className="text-sm text-muted-foreground">
            אורך הפס הוא מתוך <Ltr className="font-medium text-primary">{total}</Ltr> {scope === "all" ? "\u05D4\u05DE\u05E9\u05E8\u05D5\u05EA \u05D4\u05E9\u05DE\u05D5\u05E8\u05D5\u05EA" : "\u05D4\u05DE\u05E9\u05E8\u05D5\u05EA \u05D4\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA"}.
          </p>
        </div>
        <div role="radiogroup" aria-label="היקף המשרות" className="flex w-fit gap-1 rounded-xl bg-secondary p-1">
          {[
    ["all", "\u05DB\u05DC \u05D4\u05DE\u05E9\u05E8\u05D5\u05EA"],
    ["relevant", "\u05E8\u05E7 \u05D4\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA"]
  ].map(([k, l]) => <button
    key={k}
    type="button"
    role="radio"
    aria-checked={scope === k}
    onClick={() => setScope(k)}
    className={cn("min-h-9 rounded-lg px-3 text-xs font-medium", scope === k ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-primary")}
  >
              {l}
            </button>)}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground" aria-label="מקרא">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-full bg-accent" /> יש עדות
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-full bg-warning/70" /> פער שזוהה
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-full bg-primary/25" /> בלי עדות שמורה
        </li>
      </ul>

      {rows.length === 0 ? <EmptyNote>אין כישורים שמורים בהיקף הזה.</EmptyNote> : <ul className="flex flex-col">
          {shown.map((r) => {
    const pct = total ? r.count / total * 100 : 0;
    const color = evidenced.has(r.skill) ? "bg-accent" : gapSet.has(r.skill) ? "bg-warning/70" : "bg-primary/25";
    return <li key={r.skill}>
                <button
      type="button"
      onClick={() => onOpen(r.skill)}
      className="grid w-full grid-cols-[7rem_1fr_3rem] items-center gap-4 rounded-lg px-2 py-2.5 text-start hover:bg-secondary/70 md:grid-cols-[10rem_1fr_4rem]"
      aria-label={`${r.skill}: \u05DE\u05D5\u05E4\u05D9\u05E2 \u05D1-${r.count} \u05DE\u05EA\u05D5\u05DA ${total} \u05DE\u05E9\u05E8\u05D5\u05EA`}
    >
                  <Ltr className="truncate text-sm font-medium text-primary">{r.skill}</Ltr>
                  <span className="h-3 overflow-hidden rounded-full bg-secondary">
                    <span className={cn("block h-full rounded-full transition-[width] duration-700", color)} style={{ width: `${pct}%` }} />
                  </span>
                  <Ltr className="text-end text-sm tabular-nums text-muted-foreground">
                    {r.count}/{total}
                  </Ltr>
                </button>
              </li>;
  })}
        </ul>}
      {rows.length > 8 && <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="min-h-10 w-fit rounded-full border px-4 text-sm font-medium text-primary hover:bg-secondary">
          {expanded ? "\u05DC\u05E7\u05E4\u05DC" : `\u05DC\u05D4\u05E6\u05D9\u05D2 \u05D0\u05EA \u05D4\u05E9\u05D0\u05E8 (${rows.length - 8})`}
        </button>}
    </section>;
}
export {
  SkillsScreen
};
