import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { CompassMark } from "@/components/shared/brand";
import { Ltr } from "@/components/shared/primitives";
import { sortedMissions } from "@/lib/derive";
import { CompassDial } from "./compass-dial";
import { statusCounts } from "@/lib/derive";
function CompassHero() {
  const { data } = useCompass();
  const missions = sortedMissions(data);
  const counts = statusCounts(data);
  const next = missions[0];
  const stats = [
    { label: "\u05DE\u05E9\u05E8\u05D5\u05EA \u05E9\u05E0\u05D0\u05E1\u05E4\u05D5", value: data.jobs.length },
    { label: "\u05DE\u05E9\u05E8\u05D5\u05EA \u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA", value: counts.relevant },
    { label: "\u05DB\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD \u05DC\u05DC\u05DE\u05D9\u05D3\u05D4", value: missions.length }
  ];
  return <section aria-labelledby="hero-title" className="dark-surface relative overflow-hidden rounded-3xl bg-primary text-primary-foreground">
      <div className="grid items-center gap-8 p-6 md:p-10 lg:grid-cols-[1fr_auto] lg:gap-12">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-accent">
              <CompassMark className="size-5" />
              הכיוון של השבוע
            </p>
            <h2 id="hero-title" className="text-balance text-3xl font-bold leading-tight md:text-4xl">
              {next ? <>
                  התחנה הבאה שלך היא <Ltr className="font-display font-normal text-accent">{next.skill}</Ltr>
                </> : "\u05E2\u05D3\u05D9\u05D9\u05DF \u05D0\u05D9\u05DF \u05EA\u05D7\u05E0\u05D4 \u05E9\u05DE\u05D5\u05E8\u05D4 \u05D1\u05DE\u05E1\u05DC\u05D5\u05DC"}
            </h2>
            <p className="max-w-lg text-pretty leading-relaxed text-primary-foreground/70">
              {next ? next.career_roi?.unique_relevant_jobs == null ? "\u05D4\u05D5\u05D0 \u05E8\u05D0\u05E9\u05D5\u05DF \u05D1\u05E1\u05D3\u05E8 \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05E9\u05E0\u05E9\u05DE\u05E8." : `\u05D4\u05DB\u05D9\u05E9\u05D5\u05E8 \u05D4\u05D6\u05D4 \u05D7\u05E1\u05E8 \u05D1-${next.career_roi.unique_relevant_jobs} \u05DE\u05D4\u05DE\u05E9\u05E8\u05D5\u05EA \u05D4\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA \u05E9\u05DC\u05DA, \u05D5\u05D4\u05D5\u05D0 \u05E8\u05D0\u05E9\u05D5\u05DF \u05D1\u05E1\u05D3\u05E8 \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05E9\u05E0\u05E9\u05DE\u05E8.` : "\u05DB\u05E9\u05EA\u05D9\u05E9\u05DE\u05E8 \u05EA\u05D5\u05DB\u05E0\u05D9\u05EA \u05E9\u05D1\u05D5\u05E2\u05D9\u05EA, \u05D4\u05DE\u05E6\u05E4\u05DF \u05D9\u05E6\u05D1\u05D9\u05E2 \u05DB\u05D0\u05DF \u05E2\u05DC \u05D4\u05DB\u05D9\u05E9\u05D5\u05E8 \u05D4\u05E8\u05D0\u05E9\u05D5\u05DF \u05D1\u05E1\u05D3\u05E8."}
            </p>
            {next && <Link to="/plan" className="mt-1 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-primary-foreground px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary-foreground/90">
                למסלול השבוע
                <ArrowLeft aria-hidden className="size-4" />
              </Link>}
          </div>

          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-primary-foreground/10">
            {stats.map((s) => <div key={s.label} className="flex flex-col gap-1 bg-primary p-4">
                <dt className="text-xs leading-snug text-primary-foreground/60">{s.label}</dt>
                <dd className="font-display text-3xl tabular-nums md:text-4xl">
                  <Ltr>{s.value}</Ltr>
                </dd>
              </div>)}
          </dl>
        </div>

        <div className="mx-auto w-full max-w-sm lg:w-[24rem]">
          <CompassDial missions={missions} />
        </div>
      </div>
    </section>;
}
export {
  CompassHero
};
