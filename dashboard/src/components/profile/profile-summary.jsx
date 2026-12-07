import { useState } from "react";
import { ArrowUpLeft, ChevronDown, Pencil, Upload } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Ltr, StatusMessage } from "@/components/shared/primitives";
import { employmentLabel, formatDate, isHttps, sourceContributed, sourceDetail, sourceKindLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { SourceIcon } from "./profile-fields";
import { ReportSettings } from "./report-settings";
function ProfileSummary({ profile, flash }) {
  const { startEditing, setProfileMode } = useCompass();
  const [reportOpen, setReportOpen] = useState(false);
  const { body } = profile;
  const skillCount = (/* @__PURE__ */ new Set([...body.professional_skills, ...body.stated_skills])).size;
  const edu = [body.education.credential, body.education.field].filter(Boolean).join(" \xB7 ");
  const facts = [
    { label: "\u05D4\u05E9\u05DB\u05DC\u05D4", value: edu ? <Ltr>{edu}</Ltr> : "\u05DC\u05D0 \u05E6\u05D5\u05D9\u05DF", sub: body.education.institution ? <Ltr>{body.education.institution}</Ltr> : null },
    { label: "\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \u05EA\u05E2\u05E1\u05D5\u05E7\u05EA\u05D9 \u05D1\u05E4\u05D9\u05EA\u05D5\u05D7", value: employmentLabel(body.software_developer_employment), sub: null },
    { label: "\u05DB\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD", value: <Ltr className="font-display text-2xl">{skillCount}</Ltr>, sub: null },
    { label: "\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8\u05D9\u05DD", value: <Ltr className="font-display text-2xl">{body.projects.length}</Ltr>, sub: null }
  ];
  return <section aria-labelledby="profile-title" className="flex flex-col gap-5 rounded-2xl border bg-card p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="profile-title" className="text-lg font-bold text-primary">
            המצפן כבר מכיר אותך
          </h2>
          <p className="text-xs text-muted-foreground">
            גרסה <Ltr>{profile.version_number}</Ltr> · עודכנה ב-<Ltr>{formatDate(profile.approved_at)}</Ltr>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={startEditing} className="inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium text-primary hover:bg-secondary">
            <Pencil aria-hidden className="size-3.5" />
            לערוך את הפרטים
          </button>
          <button type="button" onClick={() => setProfileMode("onboarding")} className="inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium text-primary hover:bg-secondary">
            <Upload aria-hidden className="size-3.5" />
            להחליף קורות חיים או קישורים
          </button>
        </div>
      </div>

      {flash && <StatusMessage tone={flash.tone}>{flash.text}</StatusMessage>}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
        {facts.map((f) => <div key={f.label} className="flex flex-col gap-1 bg-card p-4">
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="text-sm font-medium text-primary">{f.value}</dd>
            {f.sub && <dd className="text-xs text-muted-foreground">{f.sub}</dd>}
          </div>)}
      </dl>

      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-medium text-muted-foreground">מקורות</h3>
        <ul className="flex flex-wrap gap-2">
          {profile.sources.map((s) => {
    const contributed = sourceContributed(s.analysis_status);
    const chip = <>
                <SourceIcon kind={s.kind} className={contributed ? "text-primary" : "text-muted-foreground"} />
                <Ltr className="font-medium">{sourceKindLabel[s.kind]}</Ltr>
                {sourceDetail(s.kind, s.analysis_status) && <span className={cn("text-xs", contributed ? "text-brand" : "text-muted-foreground")}>{sourceDetail(s.kind, s.analysis_status)}</span>}
                {isHttps(s.url) && <ArrowUpLeft aria-hidden className="size-3.5 text-muted-foreground" />}
              </>;
    const cls = cn(
      "inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm",
      contributed ? "border-accent/40 bg-accent-soft/60 text-primary" : "border-dashed text-muted-foreground"
    );
    return <li key={s.kind}>
                {isHttps(s.url) ? <a href={s.url} target="_blank" rel="noreferrer" className={cn(cls, "hover:border-primary/40")}>
                    {chip}
                    <span className="sr-only">(נפתח בלשונית חדשה)</span>
                  </a> : <span className={cls}>{chip}</span>}
              </li>;
  })}
        </ul>
      </div>

      <div className="rounded-xl bg-background">
        <button
    type="button"
    aria-expanded={reportOpen}
    onClick={() => setReportOpen((v) => !v)}
    className="flex min-h-12 w-full items-center justify-between gap-3 px-4 text-sm font-medium text-primary"
  >
          הגדרות הדוח השבועי
          <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform", reportOpen && "rotate-180")} />
        </button>
        {reportOpen && <div className="border-t px-4 py-4">
            <ReportSettings />
          </div>}
      </div>
    </section>;
}
export {
  ProfileSummary
};
