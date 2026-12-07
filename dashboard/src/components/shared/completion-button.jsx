import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { cn } from "@/lib/utils";
import { StatusMessage } from "./primitives";
function CompletionButton({ tone = "light", className }) {
  const { data, completePractice } = useCompass();
  const [state, setState] = useState("idle");
  const completed = data.weekly_plan?.practice_completed ?? false;
  async function handle() {
    setState("pending");
    try {
      await completePractice();
      setState("done");
    } catch {
      setState("error");
    }
  }
  if (completed) {
    return <div className={cn("flex flex-col gap-2", className)}>
        <p
      className={cn(
        "inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-4 text-sm font-medium",
        tone === "dark" ? "bg-accent text-accent-foreground" : "bg-accent-soft text-brand"
      )}
    >
          <Check aria-hidden className="size-4" />
          האתגר הושלם
        </p>
        <button type="button" onClick={handle} disabled={state === "pending"} className={cn("w-fit text-xs underline-offset-4 hover:underline", tone === "dark" ? "text-primary-foreground/80" : "text-muted-foreground")}>
          {state === "pending" ? "שומרים את הסימון" : "לבטל את הסימון"}
        </button>
        <p role="status" className={cn("text-xs leading-relaxed", tone === "dark" ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {state === "error" ? "הסימון לא נשמר. המצב הקודם נשאר." : "ההשלמה נשמרת במסלול. זו לא עדות לשליטה בכישור, וציון ההתאמה לא משתנה."}
        </p>
      </div>;
  }
  return <div className={cn("flex flex-col gap-2", className)}>
      <button
    type="button"
    onClick={handle}
    disabled={state === "pending"}
    className={cn(
      "inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-wait disabled:opacity-80",
      tone === "dark" ? "bg-accent text-accent-foreground hover:bg-accent/90" : "bg-primary text-primary-foreground hover:bg-primary/90"
    )}
  >
        {state === "pending" ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Check aria-hidden className="size-4" />}
        {state === "pending" ? "\u05E9\u05D5\u05DE\u05E8\u05D9\u05DD \u05D0\u05EA \u05D4\u05E1\u05D9\u05DE\u05D5\u05DF" : "\u05E1\u05D9\u05D9\u05DE\u05EA\u05D9 \u05D0\u05EA \u05D4\u05D0\u05EA\u05D2\u05E8!"}
      </button>
      {state === "error" && <StatusMessage tone="error">הסימון לא נשמר. האתגר עדיין פתוח, אפשר לנסות שוב.</StatusMessage>}
    </div>;
}
export {
  CompletionButton
};
