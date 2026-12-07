import { useId, useState } from "react";
import { Briefcase, GraduationCap, LoaderCircle, Plus, Sparkles, TriangleAlert, Trash2 } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Ltr, StatusMessage } from "@/components/shared/primitives";
import { sourceContributed, sourceDetail, sourceKindLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ChipEditor, inputCls, labelCls, PreferenceFields, SourceIcon } from "./profile-fields";
function Block({ title, icon, children, description }) {
  return <section className="grid gap-4 border-t py-6 first:border-t-0 first:pt-0 md:grid-cols-[14rem_1fr] md:gap-8">
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 font-bold text-primary">
          {icon}
          {title}
        </h3>
        {description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>;
}
function ProfileReview({ initial, fromAnalysis, onSaved }) {
  const { approveDraft, discardDraft, data } = useCompass();
  const id = useId();
  const [d, setD] = useState(initial);
  const [hours, setHours] = useState(initial.weekly_hours?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(
    fromAnalysis ? { tone: "success", text: "\u05D4\u05D8\u05D9\u05D5\u05D8\u05D4 \u05DE\u05D5\u05DB\u05E0\u05D4 \u05DC\u05D1\u05D3\u05D9\u05E7\u05D4. \u05D4\u05D9\u05D0 \u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8\u05D4." } : null
  );
  const body = d.body;
  const setBody = (patch) => setD((p) => ({ ...p, body: { ...p.body, ...patch } }));
  const contributed = d.sources.filter((s) => sourceContributed(s.analysis_status));
  const linkOnly = d.sources.filter((s) => !sourceContributed(s.analysis_status));
  async function approve() {
    const h = hours.trim() === "" ? null : Number(hours);
    if (h !== null && (!Number.isInteger(h) || h < 0 || h > 40)) {
      return setMsg({ tone: "error", text: "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05E9\u05DE\u05D5\u05E8 \u05DE\u05E1\u05E4\u05E8 \u05E9\u05DC\u05DD \u05D1\u05D9\u05DF 0 \u05DC-40, \u05D0\u05D5 \u05DC\u05D4\u05E9\u05D0\u05D9\u05E8 \u05D0\u05EA \u05D4\u05E9\u05D3\u05D4 \u05E8\u05D9\u05E7." });
    }
    setBusy(true);
    setMsg({ tone: "pending", text: "\u05E9\u05D5\u05DE\u05E8\u05D9\u05DD \u05D5\u05DE\u05D7\u05E9\u05D1\u05D9\u05DD \u05D4\u05EA\u05D0\u05DE\u05D5\u05EA \u05DE\u05D7\u05D3\u05E9" });
    try {
      const res = await approveDraft({ ...d, weekly_hours: h });
      onSaved(res === "ok" ? { tone: "success", text: "\u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E0\u05E9\u05DE\u05E8 \u05D5\u05D4\u05D4\u05EA\u05D0\u05DE\u05D5\u05EA \u05D7\u05D5\u05E9\u05D1\u05D5 \u05DE\u05D7\u05D3\u05E9." } : { tone: "info", text: "\u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E0\u05E9\u05DE\u05E8. \u05D7\u05D9\u05E9\u05D5\u05D1 \u05D4\u05D4\u05EA\u05D0\u05DE\u05D4 \u05DC\u05D0 \u05D4\u05D5\u05E9\u05DC\u05DD." });
    } catch {
      setMsg({ tone: "error", text: "\u05D4\u05E9\u05DE\u05D9\u05E8\u05D4 \u05E0\u05E2\u05E6\u05E8\u05D4. \u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D4\u05E7\u05D5\u05D3\u05DD \u05E0\u05E9\u05D0\u05E8." });
      setBusy(false);
    }
  }
  return <section aria-labelledby="review-title" className="flex flex-col overflow-hidden rounded-3xl border bg-card">
      <header className="flex flex-col gap-3 border-b bg-accent-soft/50 p-6 md:p-8">
        <p className="text-xs font-medium text-brand">טיוטה, לא נשמרה</p>
        <h2 id="review-title" className="text-2xl font-bold text-primary md:text-3xl">
          בודקים לפני שמחליפים
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {data.profile ? "\u05D1\u05DC\u05D9 \u05D0\u05D9\u05E9\u05D5\u05E8, \u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D4\u05E7\u05D9\u05D9\u05DD \u05E0\u05E9\u05D0\u05E8 \u05DB\u05DE\u05D5 \u05E9\u05D4\u05D5\u05D0." : "\u05D1\u05DC\u05D9 \u05D0\u05D9\u05E9\u05D5\u05E8, \u05E9\u05D5\u05DD \u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8."} כל שדה כאן ניתן לעריכה.
        </p>
        {msg && !busy && msg.tone === "success" && <StatusMessage tone="success">{msg.text}</StatusMessage>}
      </header>

      <div className="flex flex-col p-6 md:p-8">
        {d.conflicts_he.length > 0 && <div role="note" className="mb-6 flex gap-3 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm leading-relaxed text-warning">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <div className="flex flex-col gap-1">
              <p className="font-semibold">יש סתירה בין המקורות</p>
              {d.conflicts_he.map((c) => <p key={c}>{c}</p>)}
            </div>
          </div>}

        <Block title="מאיפה הגיע המידע" description="מקור שנותח תרם מידע מקצועי. קישור בלבד נשמר, אבל לא הוסיף דבר לפרופיל.">
          <div className="grid gap-3 sm:grid-cols-2">
            {contributed.map((s) => <div key={s.kind} className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-accent-soft/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                    <SourceIcon kind={s.kind} />
                    <Ltr>{sourceKindLabel[s.kind]}</Ltr>
                  </span>
                  {sourceDetail(s.kind, s.analysis_status) && <span className="text-xs font-medium text-brand">{sourceDetail(s.kind, s.analysis_status)}</span>}
                </div>
                {s.note && <p className="text-xs text-muted-foreground">{s.note}</p>}
                {s.projects_added && s.projects_added.length > 0 && <p className="text-xs text-primary">
                    נוספו ממנו: <Ltr className="font-medium">{s.projects_added.join(", ")}</Ltr>
                  </p>}
              </div>)}
            {linkOnly.map((s) => <div key={s.kind} className="flex flex-col gap-2 rounded-xl border border-dashed p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                    <SourceIcon kind={s.kind} />
                    <Ltr>{sourceKindLabel[s.kind]}</Ltr>
                  </span>
                  {sourceDetail(s.kind, s.analysis_status) && <span className="text-xs text-muted-foreground">{sourceDetail(s.kind, s.analysis_status)}</span>}
                </div>
                {s.note && <p className="text-xs text-muted-foreground">{s.note}</p>}
              </div>)}
          </div>
        </Block>

        <Block title="השכלה" icon={<GraduationCap aria-hidden className="size-4 text-brand" />}>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
    ["credential", "\u05EA\u05E2\u05D5\u05D3\u05D4"],
    ["field", "\u05EA\u05D7\u05D5\u05DD \u05DC\u05D9\u05DE\u05D5\u05D3"],
    ["institution", "\u05DE\u05D5\u05E1\u05D3"]
  ].map(([k, label]) => <div key={k} className="flex flex-col gap-2">
                <label htmlFor={`${id}-${k}`} className={labelCls}>
                  {label}
                </label>
                <input id={`${id}-${k}`} dir="auto" className={inputCls} value={body.education[k]} onChange={(e) => setBody({ education: { ...body.education, [k]: e.target.value } })} />
              </div>)}
          </div>
        </Block>

        <Block
    title="ניסיון תעסוקתי"
    icon={<Briefcase aria-hidden className="size-4 text-brand" />}
    description="ניסיון תעסוקתי הוא עבודה בתפקיד פיתוח. פרויקטים, קורסים והתנסות מעשית נשמרים בנפרד ולא נספרים כהעסקה."
  >
          <fieldset className="flex flex-col gap-3">
            <legend className={cn(labelCls, "mb-3")}>האם יש לך ניסיון תעסוקתי כמפתח/ת תוכנה?</legend>
            <div className="grid grid-cols-3 gap-2 sm:max-w-md">
              {[
    [true, "\u05DB\u05DF"],
    [false, "\u05DC\u05D0"],
    [null, "\u05DC\u05D0 \u05D9\u05D3\u05D5\u05E2"]
  ].map(([v, label]) => {
    const on = body.software_developer_employment === v;
    return <label
      key={label}
      className={cn(
        "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-primary hover:border-primary/40"
      )}
    >
                    <input type="radio" name={`${id}-emp`} className="sr-only" checked={on} onChange={() => setBody({ software_developer_employment: v })} />
                    {label}
                  </label>;
  })}
            </div>
          </fieldset>
        </Block>

        <Block title="כישורים" icon={<Sparkles aria-hidden className="size-4 text-brand" />}>
          <ChipEditor label="כישורים מקצועיים" values={body.professional_skills} onChange={(v) => setBody({ professional_skills: v })} description="כישורים שיש להם עדות במקורות." />
          <ChipEditor label="כישורים שצוינו" values={body.stated_skills} onChange={(v) => setBody({ stated_skills: v })} description="כישורים שהוזכרו, בלי עדות נוספת." />
        </Block>

        <Block title="פרויקטים" description="כל פרויקט נשמר כעדות, יחד עם המקורות שבהם הופיע.">
          <ul className="flex flex-col gap-3">
            {body.projects.map((p, i) => <li key={i} className="flex flex-col gap-3 rounded-xl border bg-background p-4">
                <div className="flex items-end gap-2">
                  <div className="flex flex-1 flex-col gap-2">
                    <label htmlFor={`${id}-p${i}`} className="text-xs text-muted-foreground">
                      שם הפרויקט
                    </label>
                    <input
    id={`${id}-p${i}`}
    dir="auto"
    className={inputCls}
    value={p.name}
    onChange={(e) => setBody({ projects: body.projects.map((x, j) => j === i ? { ...x, name: e.target.value } : x) })}
  />
                  </div>
                  <button
    type="button"
    onClick={() => setBody({ projects: body.projects.filter((_, j) => j !== i) })}
    className="grid size-11 place-items-center rounded-lg text-muted-foreground hover:bg-warning-soft hover:text-warning"
    aria-label={`\u05DC\u05D4\u05E1\u05D9\u05E8 \u05D0\u05EA \u05D4\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8 ${p.name}`}
  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
                <ChipEditor label="כישורים בפרויקט" values={p.skills} onChange={(v) => setBody({ projects: body.projects.map((x, j) => j === i ? { ...x, skills: v } : x) })} />
                {p.sources.length > 0 && <p className="text-xs text-muted-foreground">
                    מקורות: {p.sources.map((s, k) => <span key={s}>
                        {k > 0 && ", "}
                        <bdi>{s}</bdi>
                      </span>)}
                  </p>}
              </li>)}
          </ul>
          <button
    type="button"
    onClick={() => setBody({ projects: [...body.projects, { name: "", skills: [], source: "\u05E2\u05D3\u05DB\u05D5\u05DF \u05D9\u05D3\u05E0\u05D9", sources: ["\u05E2\u05D3\u05DB\u05D5\u05DF \u05D9\u05D3\u05E0\u05D9"] }] })}
    className="inline-flex min-h-10 w-fit items-center gap-2 rounded-full border border-dashed px-4 text-sm font-medium text-brand hover:bg-accent-soft"
  >
            <Plus aria-hidden className="size-4" />
            להוסיף פרויקט
          </button>
        </Block>

        <Block title="העדפות">
          <PreferenceFields value={body.preferences} onChange={(v) => setBody({ preferences: v })} hours={hours} onHoursChange={setHours} disabled={busy} />
        </Block>
      </div>

      <footer className="sticky bottom-16 flex flex-col gap-3 border-t bg-card/95 p-4 backdrop-blur md:p-6 lg:bottom-0">
        {msg && (busy || msg.tone !== "success") && <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            בטיוטה: <Ltr className="font-semibold text-primary">{body.projects.length}</Ltr> פרויקטים ו-<Ltr className="font-semibold text-primary">{d.evidence_count}</Ltr> עדויות
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={discardDraft} disabled={busy} className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-60">
              לבטל
            </button>
            <button type="button" onClick={approve} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-wait disabled:opacity-80">
              {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
              לאשר ולשמור
            </button>
          </div>
        </div>
      </footer>
    </section>;
}
export {
  ProfileReview
};
