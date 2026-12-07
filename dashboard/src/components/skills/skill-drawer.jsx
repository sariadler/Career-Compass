import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, X } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { EmptyNote, Ltr, PriorityTag, ScoreText, StatusDot } from "@/components/shared/primitives";
import { jobKey, jobScore, jobStatus, jobsRequiring, strengths } from "@/lib/derive";
import { evidenceKindLabel } from "@/lib/labels";
function SkillDrawer({ target, onClose }) {
  const ref = useRef(null);
  const { data } = useCompass();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (target && !d.open) d.showModal();
    if (!target && d.open) d.close();
  }, [target]);
  const jobs = target ? target.kind === "skill" ? jobsRequiring(data, target.name) : target.jobs : [];
  const evidence = target?.kind === "skill" ? strengths(data).find((s) => s.skill === target.name)?.evidence ?? [] : [];
  return <dialog
    ref={ref}
    onClose={onClose}
    onClick={(e) => e.target === ref.current && onClose()}
    aria-labelledby="drawer-title"
    className="m-0 ms-auto h-dvh max-h-dvh w-full max-w-md bg-card p-0 text-foreground shadow-2xl backdrop:bg-primary/40 backdrop:backdrop-blur-[2px]"
  >
      {target && <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b p-6">
            <div className="flex flex-col gap-1">
              <p className="text-xs text-muted-foreground">{target.kind === "skill" ? "\u05DB\u05D9\u05E9\u05D5\u05E8" : "\u05D3\u05E8\u05D9\u05E9\u05D4 \u05E9\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05D0\u05DE\u05EA"}</p>
              <h2 id="drawer-title" className="font-display text-3xl text-primary">
                <Ltr>{target.name}</Ltr>
              </h2>
            </div>
            <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full hover:bg-secondary" aria-label="לסגור">
              <X aria-hidden className="size-5" />
            </button>
          </header>
          <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
            {target.kind === "skill" && <section className="flex flex-col gap-2">
                <h3 className="text-sm font-bold text-primary">מה ידוע עלייך</h3>
                {evidence.length > 0 ? <ul className="flex flex-col gap-1.5 text-sm">
                    {evidence.map((e) => <li key={e.source} className="rounded-lg bg-accent-soft px-3 py-2 text-brand">
                        עדות מ{evidenceKindLabel[e.evidence_kind]}: <bdi className="font-medium">{e.source}</bdi>
                      </li>)}
                  </ul> : <p className="text-sm leading-relaxed text-muted-foreground">לא נמצאה עדות שמורה. זה לא אומר שהכישור לא מוכר לך.</p>}
              </section>}
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-primary">
                משרות שמבקשות את זה <Ltr className="font-normal text-muted-foreground">({jobs.length})</Ltr>
              </h3>
              {jobs.length === 0 ? <EmptyNote>אין משרה שמורה שמבקשת את הכישור.</EmptyNote> : <ul className="flex flex-col gap-1">
                  {jobs.map((j) => {
    const pr = target.kind === "skill" ? j.skills.find((s) => s.name === target.name)?.priority ?? null : null;
    return <li key={jobKey(j)}>
                        <Link to={`/matches?job=${encodeURIComponent(jobKey(j))}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 rounded-xl px-3 py-3 hover:bg-secondary">
                          <Ltr className="truncate text-sm font-medium text-primary">{j.title}</Ltr>
                          <ScoreText score={jobScore(j)} className="text-sm" />
                          <span className="flex items-center gap-2 text-xs text-muted-foreground">
                            <StatusDot status={jobStatus(data, j)} />
                            <Ltr>{j.company}</Ltr>
                            <PriorityTag priority={pr} />
                          </span>
                          <ArrowLeft aria-hidden className="size-4 justify-self-end text-muted-foreground" />
                        </Link>
                      </li>;
  })}
                </ul>}
            </section>
          </div>
        </div>}
    </dialog>;
}
export {
  SkillDrawer
};
