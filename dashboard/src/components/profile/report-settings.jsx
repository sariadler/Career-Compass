import { useId, useState } from "react";
import { Eye, LoaderCircle, Mail, X } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Ltr, StatusMessage } from "@/components/shared/primitives";
import { cn } from "@/lib/utils";
import { inputCls, labelCls } from "./profile-fields";
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function ReportSettings() {
  const { data, saveReportEmail } = useCompass();
  const id = useId();
  const [email, setEmail] = useState(data.learning_preferences.report_email);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("closed");
  const [previewHtml, setPreviewHtml] = useState("");
  async function save() {
    const v = email.trim();
    if (v && !emailOk(v)) return setMsg({ tone: "error", text: "\u05DB\u05EA\u05D5\u05D1\u05EA \u05D4\u05DE\u05D9\u05D9\u05DC \u05DC\u05D0 \u05EA\u05E7\u05D9\u05E0\u05D4." });
    setBusy(true);
    setMsg(null);
    try {
      await saveReportEmail(v);
      setMsg(v ? { tone: "success", text: "\u05D4\u05DB\u05EA\u05D5\u05D1\u05EA \u05E0\u05E9\u05DE\u05E8\u05D4. \u05D4\u05D3\u05D5\u05D7 \u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05E0\u05E9\u05DC\u05D7." } : { tone: "info", text: "\u05D4\u05DB\u05EA\u05D5\u05D1\u05EA \u05D4\u05D5\u05E1\u05E8\u05D4. \u05D1\u05DC\u05D9 \u05DB\u05EA\u05D5\u05D1\u05EA \u05DC\u05D0 \u05EA\u05E6\u05D0 \u05E9\u05DC\u05D9\u05D7\u05D4." });
    } catch {
      setMsg({ tone: "error", text: "\u05D4\u05E9\u05DE\u05D9\u05E8\u05D4 \u05E0\u05E2\u05E6\u05E8\u05D4. \u05D4\u05DB\u05EA\u05D5\u05D1\u05EA \u05D4\u05E7\u05D5\u05D3\u05DE\u05EA \u05E0\u05E9\u05D0\u05E8\u05D4." });
    } finally {
      setBusy(false);
    }
  }
  async function openPreview() {
    setPreview("loading");
    setPreviewHtml("");
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "report_facts" })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.html) {
        setPreview("error");
        return;
      }
      setPreviewHtml(body.html);
      setPreview("open");
    } catch {
      setPreview("error");
    }
  }
  return <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
          <Mail aria-hidden className="size-4 text-brand" />
          דוח שבועי
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          ביום ראשון ב-<Ltr>09:00</Ltr> הדוח נשלח אל הכתובת השמורה, אחרי שהמסלול נשמר.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className={labelCls}>
          כתובת לדוח
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
    id={id}
    type="email"
    dir="ltr"
    autoComplete="email"
    className={cn(inputCls, "text-left sm:flex-1")}
    placeholder="name@example.com"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    disabled={busy}
  />
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-70 sm:flex-none">
              {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
              שמירת הכתובת
            </button>
            <button type="button" onClick={openPreview} disabled={preview === "loading"} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium text-primary hover:bg-secondary sm:flex-none">
              {preview === "loading" ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Eye aria-hidden className="size-4" />}
              תצוגה מקדימה
            </button>
          </div>
        </div>
      </div>
      {msg && <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>}
      {preview === "error" && <StatusMessage tone="error">התצוגה לא נטענה. שום דוח לא נשלח.</StatusMessage>}
      {preview === "open" && <ReportPreview html={previewHtml} onClose={() => setPreview("closed")} />}
    </div>;
}
function ReportPreview({ html, onClose }) {
  return <div className="rise-in flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <StatusMessage tone="info">זו תצוגה מקדימה. המייל לא נשלח.</StatusMessage>
        <button type="button" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-secondary" aria-label="לסגור את התצוגה המקדימה">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <iframe title="תצוגה מקדימה של הדוח השבועי" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={html} className="h-[32rem] w-full rounded-xl border bg-card" />
    </div>;
}
export {
  ReportSettings
};
