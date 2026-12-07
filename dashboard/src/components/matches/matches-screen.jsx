import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { EmptyNote, Ltr, RightEng, ScoreText, StatusDot } from "@/components/shared/primitives";
import { jobKey, jobScore, jobStatus, statusCounts } from "@/lib/derive";
import { statusLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { JobDetail } from "./job-detail";
const filters = [
  { key: "all", label: "\u05D4\u05DB\u05D5\u05DC" },
  { key: "relevant", label: "\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA" },
  { key: "potential", label: "\u05E4\u05D5\u05D8\u05E0\u05E6\u05D9\u05D0\u05DC\u05D9\u05D5\u05EA" },
  { key: "excluded", label: "\u05D4\u05D5\u05D7\u05E8\u05D2\u05D5" }
];
function MatchesScreen() {
  const { data } = useCompass();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const filter = params.get("filter") || "all";
  const sort = params.get("sort") || "score";
  const selected = params.get("job") || params.get("role");
  const update = useCallback(
    (patch) => {
      const next = new URLSearchParams(params);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") next.delete(k);
        else next.set(k, v);
      }
      if (patch.job) next.delete("role");
      setParams(next, { replace: true });
    },
    [params, setParams]
  );
  const counts = statusCounts(data);
  const countFor = (f) => f === "all" ? data.jobs.length : counts[f];
  const visible = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.jobs.filter((j) => filter === "all" || jobStatus(data, j) === filter).filter(
      (j) => !term || j.company.toLowerCase().includes(term) || j.title.toLowerCase().includes(term) || j.skills.some((s) => s.name.toLowerCase().includes(term))
    ).sort((a, b) => {
      if (sort === "company") return a.company.localeCompare(b.company);
      if (sort === "seen") return (b.last_seen_at ?? "").localeCompare(a.last_seen_at ?? "");
      return (jobScore(b) ?? -1) - (jobScore(a) ?? -1);
    });
  }, [data, q, filter, sort]);
  const active = data.jobs.find((j) => jobKey(j) === selected) ?? visible[0] ?? null;
  useEffect(() => {
    if (!selected) return;
    const onKey = (e) => {
      if (e.key === "Escape") update({ job: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, update]);
  return <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8 md:py-10">
      <header className={cn("flex flex-col gap-2", selected && "hidden lg:flex")}>
        <p className="text-sm font-medium text-brand">Matches</p>
        <h1 className="text-balance text-3xl font-bold text-primary md:text-4xl">המשרות שבכיוון שלך</h1>
        <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">הציון אומר עד כמה משרה קרובה אלייך. הוא לא אומר מה הסיכוי להתקבל.</p>
      </header>

      <div dir="ltr" className="grid gap-6 lg:grid-cols-[minmax(16rem,32%)_minmax(0,1fr)] lg:items-start">
        <div dir="rtl" className={cn("flex flex-col gap-4 lg:sticky lg:top-6", selected && "hidden lg:flex")}>
          <div className="relative">
            <label htmlFor="job-search" className="sr-only">
              חיפוש לפי חברה, תפקיד או כישור
            </label>
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-muted-foreground" />
            <input
    id="job-search"
    type="search"
    dir="auto"
    value={q}
    onChange={(e) => update({ q: e.target.value })}
    placeholder="חיפוש לפי חברה, תפקיד או כישור"
    className="min-h-12 w-full rounded-xl border border-input bg-card pr-10 pl-3 text-right text-sm placeholder:text-right placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
  />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div role="radiogroup" aria-label="סינון לפי סטטוס" className="flex gap-1 overflow-x-auto rounded-xl bg-secondary p-1">
              {filters.map((f) => {
    const on = filter === f.key;
    return <button
      key={f.key}
      type="button"
      role="radio"
      aria-checked={on}
      onClick={() => update({ filter: f.key === "all" ? null : f.key })}
      className={cn("flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors", on ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-primary")}
    >
                    {f.key !== "all" && <StatusDot status={f.key} />}
                    {f.label}
                    <Ltr className="tabular-nums opacity-70">{countFor(f.key)}</Ltr>
                  </button>;
  })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="job-sort" className="text-xs text-muted-foreground">
              מיון
            </label>
            <select id="job-sort" value={sort} onChange={(e) => update({ sort: e.target.value === "score" ? null : e.target.value })} className="min-h-9 rounded-lg border border-input bg-card px-2 text-xs">
              <option value="score">לפי ציון</option>
              <option value="company">לפי חברה</option>
              <option value="seen">נראתה לאחרונה</option>
            </select>
            <span className="ms-auto text-xs text-muted-foreground">
              <Ltr>{visible.length}</Ltr> משרות
            </span>
          </div>

          {visible.length === 0 ? <EmptyNote>
              {filter === "potential" && !q ? "\u05D0\u05D9\u05DF \u05DB\u05D0\u05DF \u05DE\u05E9\u05E8\u05D4 \u05E4\u05D5\u05D8\u05E0\u05E6\u05D9\u05D0\u05DC\u05D9\u05EA. \u05D0\u05DC\u05D4 \u05DE\u05E9\u05E8\u05D5\u05EA \u05E9\u05E0\u05D0\u05E1\u05E4\u05D5, \u05DC\u05D0 \u05D4\u05D5\u05D7\u05E8\u05D2\u05D5, \u05D5\u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05E2\u05DC \u05D4\u05DE\u05E1\u05DC\u05D5\u05DC \u05D4\u05E9\u05D1\u05D5\u05E2\u05D9." : "\u05D0\u05D9\u05DF \u05DE\u05E9\u05E8\u05D4 \u05E9\u05DE\u05D5\u05E8\u05D4 \u05E9\u05DE\u05EA\u05D0\u05D9\u05DE\u05D4 \u05DC\u05D7\u05D9\u05E4\u05D5\u05E9 \u05D0\u05D5 \u05DC\u05E1\u05D9\u05E0\u05D5\u05DF."}
            </EmptyNote> : <ul className="job-scroll flex flex-col gap-1 lg:max-h-[calc(100dvh-20rem)] lg:overflow-y-auto lg:pe-1">
              {visible.map((job) => {
    const key = jobKey(job);
    const isActive = active && jobKey(active) === key;
    const status = jobStatus(data, job);
    return <li key={key}>
                    <button
      type="button"
      onClick={() => update({ job: key })}
      aria-current={isActive ? "true" : void 0}
      className={cn(
        "relative grid w-full grid-cols-[minmax(0,1fr)_4.75rem] items-center gap-x-3 gap-y-0.5 rounded-xl border px-4 py-3 text-start transition-colors",
        isActive ? "border-primary bg-card shadow-md ring-2 ring-accent/50" : "border-transparent hover:bg-card"
      )}
    >
                      {isActive && <span aria-hidden className="absolute inset-y-2 start-0 hidden w-1 rounded-full bg-accent lg:block" />}
                      <RightEng className="col-start-1 row-start-1 text-sm font-semibold text-primary">{job.title}</RightEng>
                      <span className="col-start-2 row-start-1 justify-self-end">
                        <ScoreText score={jobScore(job)} className="text-sm" />
                      </span>
                      <RightEng className="col-start-1 row-start-2 text-xs text-muted-foreground">{job.company}</RightEng>
                      <span className="col-start-2 row-start-2 flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
                        <StatusDot status={status} />
                        {statusLabel[status]}
                      </span>
                    </button>
                  </li>;
  })}
            </ul>}
        </div>

        <div dir="rtl" className={cn(!selected && "hidden lg:block")}>
          {active ? <JobDetail key={jobKey(active)} job={active} onBack={() => update({ job: null })} /> : <EmptyNote>אין משרה לבחירה.</EmptyNote>}
        </div>
      </div>
    </div>;
}
export {
  MatchesScreen
};
