import { useState } from "react";
import { cn } from "@/lib/utils";
const SIZE = 320;
const C = SIZE / 2;
function angleFor(i, n) {
  if (n <= 1) return 0;
  const spread = Math.min(150, 50 * (n - 1));
  return spread / 2 - spread / (n - 1) * i;
}
function CompassDial({ missions }) {
  const [selected, setSelected] = useState(0);
  const hasOrder = missions.length > 0;
  const angle = hasOrder ? angleFor(selected, missions.length) : 90;
  const current = missions[selected];
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  return <div className="flex flex-col items-center gap-5">
      <div className="relative w-full max-w-[22rem]" style={{ aspectRatio: "1 / 1" }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full" aria-hidden>
          <circle cx={C} cy={C} r={150} fill="none" className="stroke-primary-foreground/15" strokeWidth={1} />
          <circle cx={C} cy={C} r={112} fill="none" className="stroke-primary-foreground/10" strokeWidth={1} />
          <circle cx={C} cy={C} r={64} className="fill-primary-foreground/[0.04] stroke-primary-foreground/10" strokeWidth={1} />
          {ticks.map((deg) => {
    const major = deg % 30 === 0;
    const r1 = major ? 136 : 142;
    const rad = deg * Math.PI / 180;
    return <line
      key={deg}
      x1={C + r1 * Math.sin(rad)}
      y1={C - r1 * Math.cos(rad)}
      x2={C + 148 * Math.sin(rad)}
      y2={C - 148 * Math.cos(rad)}
      className={major ? "stroke-primary-foreground/40" : "stroke-primary-foreground/15"}
      strokeWidth={major ? 1.5 : 1}
    />;
  })}
          {hasOrder && missions.map((_, i) => {
    const rad = angleFor(i, missions.length) * Math.PI / 180;
    return <line
      key={i}
      x1={C + 70 * Math.sin(rad)}
      y1={C - 70 * Math.cos(rad)}
      x2={C + 108 * Math.sin(rad)}
      y2={C - 108 * Math.cos(rad)}
      className={i === selected ? "stroke-accent" : "stroke-primary-foreground/20"}
      strokeWidth={1}
      strokeDasharray="2 4"
    />;
  })}
        </svg>

        <div
    aria-hidden
    className="absolute inset-0 transition-transform duration-[1100ms]"
    style={{ transform: `rotate(${angle}deg)`, transitionTimingFunction: "cubic-bezier(0.34, 1.45, 0.5, 1)" }}
  >
          <div className={cn("size-full", hasOrder && "needle-drift")}>
            <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full">
              <path d={`M${C} ${C - 104} L${C + 9} ${C} L${C} ${C + 8} L${C - 9} ${C} Z`} className={hasOrder ? "fill-accent" : "fill-primary-foreground/20"} />
              <path d={`M${C} ${C + 78} L${C - 9} ${C} L${C} ${C - 8} L${C + 9} ${C} Z`} className="fill-primary-foreground/30" />
              <circle cx={C} cy={C} r={7} className="fill-primary stroke-primary-foreground/60" strokeWidth={1.5} />
            </svg>
          </div>
        </div>

        {hasOrder && missions.map((m, i) => {
    const rad = angleFor(i, missions.length) * Math.PI / 180;
    const x = 50 + 46 * Math.sin(rad);
    const y = 50 - 46 * Math.cos(rad);
    const active = i === selected;
    return <button
      key={m.skill}
      type="button"
      onClick={() => setSelected(i)}
      aria-pressed={active}
      aria-label={`${m.skill}, \u05EA\u05D7\u05E0\u05D4 ${i + 1} \u05D1\u05E1\u05D3\u05E8 \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05D4\u05E9\u05DE\u05D5\u05E8`}
      className={cn(
        "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
        active ? "border-accent bg-accent text-accent-foreground" : "border-primary-foreground/25 bg-primary text-primary-foreground/80 hover:border-primary-foreground/60 hover:text-primary-foreground"
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
                <span dir="ltr">{m.skill}</span>
              </button>;
  })}

        <div className="pointer-events-none absolute inset-x-0 top-[62%] flex flex-col items-center text-center">
          {current ? <>
              <span className="text-[0.7rem] text-primary-foreground/55">
                תחנה <bdi dir="ltr">{selected + 1}</bdi> מתוך <bdi dir="ltr">{missions.length}</bdi>
              </span>
              <span dir="ltr" className="font-display text-2xl text-primary-foreground">
                {current.skill}
              </span>
            </> : <span className="max-w-[12rem] text-xs leading-relaxed text-primary-foreground/60">אין סדר למידה שמור</span>}
        </div>
      </div>
      <p className="max-w-xs text-center text-xs leading-relaxed text-primary-foreground/60">
        {hasOrder ? "\u05D4\u05DE\u05D7\u05D8 \u05DE\u05E6\u05D1\u05D9\u05E2\u05D4 \u05E2\u05DC \u05E1\u05D3\u05E8 \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4 \u05E9\u05E0\u05E9\u05DE\u05E8. \u05D6\u05D4 \u05DC\u05D0 \u05DE\u05D3\u05D3 \u05D7\u05D3\u05E9." : "\u05DB\u05E9\u05D9\u05D9\u05E9\u05DE\u05E8 \u05E1\u05D3\u05E8 \u05DC\u05DE\u05D9\u05D3\u05D4, \u05D4\u05DE\u05D7\u05D8 \u05EA\u05E6\u05D1\u05D9\u05E2 \u05E2\u05DC\u05D9\u05D5. \u05E2\u05D3 \u05D0\u05D6 \u05D4\u05D9\u05D0 \u05DC\u05D0 \u05DE\u05E6\u05D9\u05D2\u05D4 \u05DB\u05D9\u05D5\u05D5\u05DF."}
      </p>
    </div>;
}
export {
  CompassDial
};
