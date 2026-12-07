import { useId, useState } from "react";
import { FileText, Globe, PencilLine, Plus, Save, X } from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/shared/brand";
import { Ltr } from "@/components/shared/primitives";
import { areaOptions, remoteOptions, roleOptions } from "@/lib/labels";
import { cn } from "@/lib/utils";
const inputCls = "min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60";
const labelCls = "text-sm font-medium text-primary";
function SourceIcon({ kind, className }) {
  const cls = cn("size-4", className);
  if (kind === "github") return <GitHubIcon className={cls} />;
  if (kind === "linkedin") return <LinkedInIcon className={cls} />;
  if (kind === "portfolio") return <Globe aria-hidden className={cls} />;
  if (kind === "manual") return <PencilLine aria-hidden className={cls} />;
  if (kind === "seed") return <Save aria-hidden className={cls} />;
  return <FileText aria-hidden className={cls} />;
}
function PreferenceFields({
  value,
  onChange,
  hours,
  onHoursChange,
  disabled
}) {
  const id = useId();
  const toggleRole = (r) => onChange({ ...value, roles: value.roles.includes(r) ? value.roles.filter((x) => x !== r) : [...value.roles, r] });
  return <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3" disabled={disabled}>
        <legend className={cn(labelCls, "mb-3")}>תפקידי יעד</legend>
        <div className="flex flex-wrap gap-2">
          {roleOptions.map((r) => {
    const on = value.roles.includes(r.key);
    return <label
      key={r.key}
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-primary hover:border-primary/40"
      )}
    >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleRole(r.key)} />
                <Ltr>{r.label}</Ltr>
              </label>;
  })}
        </div>
      </fieldset>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-area`} className={labelCls}>
            אזור
          </label>
          <select
    id={`${id}-area`}
    disabled={disabled}
    className={inputCls}
    value={value.area}
    onChange={(e) => onChange({ ...value, area: e.target.value })}
  >
            {areaOptions.map((a) => <option key={a.key} value={a.key}>
                {a.label}
              </option>)}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-remote`} className={labelCls}>
            עבודה מרחוק
          </label>
          <select
    id={`${id}-remote`}
    disabled={disabled}
    className={inputCls}
    value={value.remote}
    onChange={(e) => onChange({ ...value, remote: e.target.value })}
  >
            {remoteOptions.map((a) => <option key={a.key} value={a.key}>
                {a.label}
              </option>)}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-hours`} className={labelCls}>
            שעות למידה בשבוע <span className="font-normal text-muted-foreground">(רשות)</span>
          </label>
          <input
    id={`${id}-hours`}
    type="number"
    inputMode="numeric"
    min={0}
    max={40}
    dir="ltr"
    disabled={disabled}
    className={cn(inputCls, "text-end")}
    value={hours}
    onChange={(e) => onHoursChange(e.target.value)}
    placeholder="8"
  />
        </div>
      </div>
    </div>;
}
function ChipEditor({
  label,
  values,
  onChange,
  placeholder = "\u05DC\u05D4\u05D5\u05E1\u05D9\u05E3 \u05DB\u05D9\u05E9\u05D5\u05E8",
  description
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || values.includes(v)) return setDraft("");
    onChange([...values, v]);
    setDraft("");
  };
  return <div className="flex flex-col gap-2">
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      {description && <p className="-mt-1 text-xs text-muted-foreground">{description}</p>}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-input bg-card p-2 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
        {values.map((v) => <span key={v} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-secondary ps-3 pe-1 text-sm text-primary">
            <Ltr>{v}</Ltr>
            <button
    type="button"
    onClick={() => onChange(values.filter((x) => x !== v))}
    className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-card hover:text-primary"
    aria-label={`\u05DC\u05D4\u05E1\u05D9\u05E8 \u05D0\u05EA ${v}`}
  >
              <X aria-hidden className="size-3.5" />
            </button>
          </span>)}
        <span className="flex min-w-40 flex-1 items-center gap-1">
          <input
    id={id}
    dir="auto"
    value={draft}
    onChange={(e) => setDraft(e.target.value)}
    onKeyDown={(e) => {
      if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      add();
    }}
    placeholder={placeholder}
    className="min-h-8 w-full bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground/70"
  />
          <button type="button" onClick={add} className="grid size-8 shrink-0 place-items-center rounded-full text-brand hover:bg-accent-soft" aria-label="להוסיף">
            <Plus aria-hidden className="size-4" />
          </button>
        </span>
      </div>
    </div>;
}
export {
  ChipEditor,
  PreferenceFields,
  SourceIcon,
  inputCls,
  labelCls
};
