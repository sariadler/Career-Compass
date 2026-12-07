import { Check, ChevronDown, CircleAlert, CircleDashed, CircleHelp, Info, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { fitLabel, priorityLabel, statusLabel } from "@/lib/labels";
function Ltr({ children, className }) {
  return <bdi dir="ltr" className={className}>
      {children}
    </bdi>;
}
function RightEng({ children, className }) {
  return <span dir="ltr" className={cn("flex w-full min-w-0 justify-end", className)}>
      <span className="min-w-0 max-w-full truncate">{children}</span>
    </span>;
}
function ScoreText({ score, className, meter = false }) {
  if (score === null) return <span className={cn("text-muted-foreground", className)}>אין ציון</span>;
  const figure = <Ltr className={cn("tabular-nums", className)}>
      <span className="font-semibold text-primary">{score}</span>
      <span className="text-muted-foreground">/100</span>
    </Ltr>;
  if (!meter) return figure;
  return <span className="inline-flex w-16 shrink-0 flex-col items-end gap-1">
      {figure}
      <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-secondary">
        <span className="block h-full rounded-full bg-accent/80" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
      </span>
    </span>;
}
const statusStyles = {
  relevant: "bg-accent-soft text-brand",
  potential: "bg-secondary text-primary",
  excluded: "bg-warning-soft text-warning"
};
const statusDot = {
  relevant: "bg-accent",
  potential: "bg-primary/40",
  excluded: "bg-warning"
};
function StatusBadge({ status, className }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", statusStyles[status], className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", statusDot[status])} />
      {statusLabel[status]}
    </span>;
}
function StatusDot({ status }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", statusDot[status])} />;
}
function FitBadge({ fit, tone = "light" }) {
  return <span
    className={cn(
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs",
      tone === "dark" ? fit === "suitable" ? "border-accent/70 text-accent" : "border-primary-foreground/30 text-primary-foreground/80" : fit === "suitable" ? "border-accent/60 text-brand" : fit === "not_suitable" ? "border-warning/40 text-warning" : "border-border text-muted-foreground"
    )}
  >
      {fitLabel[fit] || "\u05E7\u05E8\u05D9\u05D0\u05EA \u05D4\u05DE\u05D5\u05D3\u05E2\u05D4 \u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8\u05D4"}
    </span>;
}
function PriorityTag({ priority }) {
  const label = priorityLabel(priority);
  if (!label) return null;
  return <span className={cn("rounded-md px-2 py-1 text-xs font-medium leading-none", priority === "required" ? "bg-primary text-primary-foreground" : "bg-secondary text-primary")}>
      {label}
    </span>;
}
function ScoreRing({
  score,
  size = 88,
  stroke = 6,
  tone = "light",
  className
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score === null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  const label = score === null ? "\u05D0\u05D9\u05DF \u05E6\u05D9\u05D5\u05DF \u05D4\u05EA\u05D0\u05DE\u05D4 \u05DC\u05DE\u05E9\u05E8\u05D4 \u05D4\u05D6\u05D5" : `\u05E6\u05D9\u05D5\u05DF \u05D4\u05EA\u05D0\u05DE\u05D4 ${score} \u05DE\u05EA\u05D5\u05DA 100. \u05D6\u05D4 \u05DC\u05D0 \u05E1\u05D9\u05DB\u05D5\u05D9 \u05DC\u05D4\u05EA\u05E7\u05D1\u05DC \u05DC\u05E2\u05D1\u05D5\u05D3\u05D4.`;
  return <div role="img" aria-label={label} className={cn("relative inline-grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={tone === "dark" ? "stroke-primary-foreground/15" : "stroke-secondary"} strokeDasharray={score === null ? "2 5" : void 0} />
        {score !== null && <circle
    cx={size / 2}
    cy={size / 2}
    r={r}
    fill="none"
    strokeWidth={stroke}
    strokeLinecap="round"
    className="stroke-accent transition-[stroke-dashoffset] duration-700 ease-out"
    strokeDasharray={c}
    strokeDashoffset={c * (1 - pct)}
  />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span dir="ltr" className={cn("flex flex-col items-center", tone === "dark" ? "text-primary-foreground" : "text-primary")}>
          <span className="font-display leading-none tabular-nums" style={{ fontSize: size * 0.32 }}>
            {score ?? "\u2013"}
          </span>
          {size >= 72 && score !== null && <span className={cn("mt-0.5 text-[0.7rem] tabular-nums", tone === "dark" ? "text-primary-foreground/60" : "text-muted-foreground")}>/100</span>}
        </span>
      </div>
    </div>;
}
function DistributionBar({
  counts,
  className,
  tone = "light"
}) {
  const total = counts.relevant + counts.potential + counts.excluded;
  const order = ["relevant", "potential", "excluded"];
  return <div className={cn("flex flex-col gap-2", className)}>
      <div
    role="img"
    aria-label={`${counts.relevant} \u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05D5\u05EA, ${counts.potential} \u05E4\u05D5\u05D8\u05E0\u05E6\u05D9\u05D0\u05DC\u05D9\u05D5\u05EA, ${counts.excluded} \u05D4\u05D5\u05D7\u05E8\u05D2\u05D5`}
    className={cn("flex h-2 w-full gap-0.5 overflow-hidden rounded-full", tone === "dark" ? "bg-primary-foreground/10" : "bg-secondary")}
  >
        {total > 0 && order.map(
    (s) => counts[s] > 0 ? <span key={s} className={cn("h-full first:rounded-s-full last:rounded-e-full", statusDot[s])} style={{ width: `${counts[s] / total * 100}%` }} /> : null
  )}
      </div>
      <ul className={cn("flex flex-wrap gap-x-4 gap-y-1 text-xs", tone === "dark" ? "text-primary-foreground/75" : "text-muted-foreground")}>
        {order.map((s) => <li key={s} className="flex items-center gap-1.5">
            <StatusDot status={s} />
            {statusLabel[s]}
            <Ltr className="font-medium tabular-nums">{counts[s]}</Ltr>
          </li>)}
      </ul>
    </div>;
}
function Collapsible({ title, children, className, defaultOpen }) {
  return <details className={cn("group rounded-xl border bg-card", className)} open={defaultOpen}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t px-5 py-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </details>;
}
function StatusMessage({ tone, children, className }) {
  const Icon = tone === "success" ? Check : tone === "error" ? CircleAlert : tone === "pending" ? LoaderCircle : Info;
  return <p
    role={tone === "error" ? "alert" : "status"}
    className={cn(
      "flex items-start gap-2 rounded-lg px-3 py-2 text-sm leading-relaxed",
      tone === "success" && "bg-accent-soft text-brand",
      tone === "error" && "bg-warning-soft text-warning",
      tone === "pending" && "bg-secondary text-primary",
      tone === "info" && "bg-secondary/60 text-muted-foreground",
      className
    )}
  >
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone === "pending" && "animate-spin")} />
      <span>{children}</span>
    </p>;
}
function SectionTitle({ eyebrow, title, description, className, id }) {
  return <div className={cn("flex flex-col gap-1", className)}>
      {eyebrow && <p className="text-xs font-medium tracking-wide text-brand">{eyebrow}</p>}
      <h2 id={id} className="text-pretty text-xl font-bold text-primary md:text-2xl">
        {title}
      </h2>
      {description && <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
    </div>;
}
function EmptyNote({ children, className }) {
  return <p className={cn("rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground", className)}>{children}</p>;
}
function SkillChip({ name, onClick, tone = "neutral", pressed }) {
  const cls = cn(
    "inline-flex min-h-9 items-center gap-1.5 rounded-full border ps-2.5 pe-3 py-1 text-sm font-medium transition-[colors,transform] active:scale-[0.97]",
    tone === "evidence" && "border-accent/60 bg-accent-soft text-brand",
    tone === "gap" && "border-dashed border-warning/60 bg-warning-soft/60 text-warning",
    tone === "unknown" && "border-dashed border-input bg-card text-muted-foreground",
    tone === "neutral" && "border-border bg-card px-3 text-primary",
    onClick && "cursor-pointer",
    onClick && tone === "evidence" && "hover:border-brand/60 hover:bg-accent-soft/70",
    onClick && tone === "gap" && "hover:bg-warning-soft",
    onClick && (tone === "unknown" || tone === "neutral") && "hover:border-primary/40",
    pressed && "ring-2 ring-ring ring-offset-1"
  );
  const Icon = tone === "evidence" ? Check : tone === "gap" ? CircleDashed : tone === "unknown" ? CircleHelp : null;
  const content = <>
      {Icon && <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.4} />}
      <Ltr>{name}</Ltr>
    </>;
  if (!onClick) return <span className={cls}>{content}</span>;
  return <button type="button" className={cls} onClick={onClick} aria-pressed={pressed}>
      {content}
    </button>;
}
export {
  Collapsible,
  DistributionBar,
  EmptyNote,
  FitBadge,
  Ltr,
  RightEng,
  PriorityTag,
  ScoreRing,
  ScoreText,
  SectionTitle,
  SkillChip,
  StatusBadge,
  StatusDot,
  StatusMessage
};
