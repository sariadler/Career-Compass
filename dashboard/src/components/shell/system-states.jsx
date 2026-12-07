import { useCompass } from "@/components/compass-provider";
import { CompassMark } from "@/components/shared/brand";
const errorMessages = {
  missing: "\u05D4\u05D7\u05D9\u05D1\u05D5\u05E8 \u05D4\u05DE\u05E7\u05D5\u05DE\u05D9 \u05D7\u05E1\u05E8.",
  unreachable: "\u05DC\u05D0 \u05D4\u05D2\u05E2\u05E0\u05D5 \u05DC\u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05D4\u05E9\u05DE\u05D5\u05E8\u05D9\u05DD. \u05DC\u05D0 \u05D4\u05DE\u05E6\u05D0\u05E0\u05D5 \u05E0\u05EA\u05D5\u05E0\u05D9\u05DD \u05DB\u05D3\u05D9 \u05DC\u05DE\u05DC\u05D0 \u05D0\u05EA \u05D4\u05DE\u05E1\u05DA.",
  unreadable: "\u05D4\u05EA\u05E9\u05D5\u05D1\u05D4 \u05DC\u05D0 \u05E0\u05E7\u05E8\u05D0\u05D4.",
  redirected: "\u05D4\u05D7\u05D9\u05D1\u05D5\u05E8 \u05D4\u05D5\u05E4\u05E0\u05D4 \u05D5\u05E0\u05E2\u05E6\u05E8."
};
function LoadingScreen() {
  return <div role="status" aria-live="polite" className="flex min-h-[70dvh] flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="relative grid size-20 place-items-center rounded-full border text-primary">
        <CompassMark className="size-12 needle-drift" />
      </div>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-primary">מכינים את המצפן</h1>
        <p className="text-sm text-muted-foreground">רגע, אוספים את מה שכבר נשמר.</p>
      </div>
      <div aria-hidden className="mt-4 flex w-full max-w-md flex-col gap-3">
        <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-16 animate-pulse rounded-xl bg-secondary" />
          <div className="h-16 animate-pulse rounded-xl bg-secondary" />
        </div>
      </div>
    </div>;
}
function ErrorScreen() {
  const { errorKind, reload } = useCompass();
  return <div role="alert" className="flex min-h-[70dvh] flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="grid size-20 place-items-center rounded-full border border-warning/30 bg-warning-soft text-warning">
        <CompassMark className="size-12 opacity-80" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-xl font-bold text-primary">המצפן נעצר לרגע</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{errorMessages[errorKind]} לא מוצגים נתונים עד שהחיבור יחזור.</p>
      </div>
      <button type="button" onClick={() => reload().catch(() => {})} className="min-h-11 rounded-full border bg-card px-5 text-sm font-medium text-primary hover:bg-secondary">
        לנסות שוב
      </button>
    </div>;
}
export {
  ErrorScreen,
  LoadingScreen
};
