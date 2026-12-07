import { useState } from "react";
import { Clock, LoaderCircle, RefreshCw } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Ltr, StatusMessage } from "@/components/shared/primitives";
import { cn } from "@/lib/utils";
function BudgetControl() {
  const { data, saveBudget, regeneratePlan } = useCompass();
  const saved = data.learning_preferences?.weekly_hours ?? data.weekly_plan?.learning_time_budget?.hours ?? null;
  const [value, setValue] = useState(saved?.toString() ?? "");
  const [busy, setBusy] = useState(null);
  const [msg, setMsg] = useState({
    tone: "info",
    text: "\u05D4\u05E9\u05D3\u05D4 \u05D4\u05E8\u05D9\u05E7 \u05E0\u05E9\u05DE\u05E8 \u05D1\u05DC\u05D9 \u05EA\u05E7\u05E6\u05D9\u05D1. 0 \u05E2\u05D3 40 \u05D4\u05DF \u05E9\u05E2\u05D5\u05EA \u05E9\u05E0\u05D1\u05D7\u05E8\u05D5, \u05DC\u05D0 \u05DE\u05D3\u05D9\u05D3\u05D4."
  });
  async function run(kind) {
    let hours = null;
    if (kind === "save") {
      const t = value.trim();
      if (t !== "") {
        const n = Number(t);
        if (!Number.isInteger(n) || n < 0 || n > 40) {
          return setMsg({ tone: "error", text: "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05E9\u05DE\u05D5\u05E8 \u05DE\u05E1\u05E4\u05E8 \u05E9\u05DC\u05DD \u05D1\u05D9\u05DF 0 \u05DC-40, \u05D0\u05D5 \u05DC\u05D4\u05E9\u05D0\u05D9\u05E8 \u05D0\u05EA \u05D4\u05E9\u05D3\u05D4 \u05E8\u05D9\u05E7." });
        }
        hours = n;
      }
    }
    setBusy(kind);
    setMsg({ tone: "pending", text: kind === "regen" ? "\u05DE\u05E2\u05D3\u05DB\u05E0\u05D9\u05DD \u05D0\u05EA \u05D4\u05DE\u05E1\u05DC\u05D5\u05DC" : "\u05E9\u05D5\u05DE\u05E8\u05D9\u05DD \u05D0\u05EA \u05D4\u05EA\u05E7\u05E6\u05D9\u05D1" });
    try {
      if (kind === "regen") {
        const text = await regeneratePlan();
        setMsg({ tone: "success", text });
      } else {
        await saveBudget(hours);
        if (kind === "clear") setValue("");
        setMsg({ tone: "success", text: hours === null ? "\u05E0\u05E9\u05DE\u05E8 \u05D1\u05DC\u05D9 \u05EA\u05E7\u05E6\u05D9\u05D1 \u05E9\u05E2\u05D5\u05EA." : `\u05D4\u05EA\u05E7\u05E6\u05D9\u05D1 \u05E0\u05E9\u05DE\u05E8: ${hours} \u05E9\u05E2\u05D5\u05EA \u05D1\u05E9\u05D1\u05D5\u05E2.` });
      }
    } catch {
      setMsg({ tone: "error", text: kind === "regen" ? "\u05D4\u05E2\u05D3\u05DB\u05D5\u05DF \u05E0\u05E2\u05E6\u05E8. \u05D4\u05DE\u05E1\u05DC\u05D5\u05DC \u05D4\u05E7\u05D5\u05D3\u05DD \u05E0\u05E9\u05D0\u05E8." : "\u05D4\u05E9\u05DE\u05D9\u05E8\u05D4 \u05E0\u05E2\u05E6\u05E8\u05D4. \u05D4\u05EA\u05E7\u05E6\u05D9\u05D1 \u05D4\u05E7\u05D5\u05D3\u05DD \u05E0\u05E9\u05D0\u05E8." });
    } finally {
      setBusy(null);
    }
  }
  const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium disabled:opacity-60";
  return <section aria-labelledby="budget" className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-brand">
          <Clock aria-hidden className="size-5" />
        </span>
        <div className="flex flex-col">
          <h2 id="budget" className="text-sm font-bold text-primary">
            תקציב שעות לשבוע
          </h2>
          <p className="text-xs text-muted-foreground">
            {saved === null ? "\u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8 \u05EA\u05E7\u05E6\u05D9\u05D1" : <>
                שמור כרגע: <Ltr className="font-medium text-primary">{saved}</Ltr> שעות
              </>}
          </p>
        </div>
      </div>
      <div className="flex items-stretch gap-2">
        <label htmlFor="budget-hours" className="sr-only">
          שעות למידה בשבוע
        </label>
        <div className="relative flex-1">
          <input
    id="budget-hours"
    type="number"
    inputMode="numeric"
    min={0}
    max={40}
    dir="ltr"
    value={value}
    onChange={(e) => setValue(e.target.value)}
    disabled={busy !== null}
    placeholder="—"
    className="min-h-11 w-full rounded-lg border border-input bg-background ps-3 pe-14 text-end font-display text-xl tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
  />
          <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">שעות</span>
        </div>
        <button type="button" onClick={() => run("save")} disabled={busy !== null} className={cn(btn, "bg-primary text-primary-foreground hover:bg-primary/90")}>
          {busy === "save" && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
          שמירת התקציב
        </button>
      </div>
      <div className="flex gap-2 [&>button:last-child]:flex-1">
        <button type="button" onClick={() => run("clear")} disabled={busy !== null} className={cn(btn, "shrink-0 border text-primary hover:bg-secondary")}>
          {busy === "clear" && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
          בלי תקציב
        </button>
        <button type="button" onClick={() => run("regen")} disabled={busy !== null} className={cn(btn, "border text-primary hover:bg-secondary")}>
          <RefreshCw aria-hidden className={cn("size-4", busy === "regen" && "animate-spin")} />
          לעדכן את המסלול עכשיו
        </button>
      </div>
      <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>
    </section>;
}
export {
  BudgetControl
};
