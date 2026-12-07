import { useId, useRef, useState } from "react";
import { FileText, Globe, LoaderCircle, UploadCloud, X } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { GitHubIcon, LinkedInIcon } from "@/components/shared/brand";
import { CompassMark } from "@/components/shared/brand";
import { Ltr, StatusMessage } from "@/components/shared/primitives";
import { cn } from "@/lib/utils";
import { inputCls, labelCls, PreferenceFields } from "./profile-fields";
const MAX_BYTES = 4 * 1024 * 1024;
function validateFile(f) {
  const name = f.name.toLowerCase();
  if (!name.endsWith(".pdf") && !name.endsWith(".docx")) return "\u05D4\u05E7\u05D5\u05D1\u05E5 \u05D0\u05D9\u05E0\u05D5 PDF \u05D0\u05D5 DOCX.";
  if (f.size === 0) return "\u05D4\u05E7\u05D5\u05D1\u05E5 \u05E8\u05D9\u05E7.";
  if (f.size > MAX_BYTES) return "\u05D4\u05E7\u05D5\u05D1\u05E5 \u05D2\u05D3\u05D5\u05DC \u05DE-4MB.";
  return null;
}
const linkFields = [
  { key: "github", label: "GitHub", placeholder: "https://github.com/username", Icon: GitHubIcon },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://www.linkedin.com/in/username", Icon: LinkedInIcon },
  { key: "portfolio", label: "Portfolio", placeholder: "https://your-site.dev", Icon: Globe }
];
function ProfileOnboarding() {
  const { data, analyzeProfile, setProfileMode } = useCompass();
  const id = useId();
  const fileRef = useRef(null);
  const isReplace = Boolean(data.profile);
  const [file, setFile] = useState(null);
  const [drag, setDrag] = useState(false);
  const [links, setLinks] = useState({ github: "", linkedin: "", portfolio: "" });
  const [prefs, setPrefs] = useState(
    {
      roles: data.profile?.body.preferences?.roles?.length ? data.profile.body.preferences.roles : ["junior", "backend", "python", "ai", "ai_automation", "solutions", "remote"],
      area: data.profile?.body.preferences?.area || "israel",
      remote: data.profile?.body.preferences?.remote || "preferred"
    }
  );
  const [hours, setHours] = useState(data.learning_preferences.weekly_hours?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  function pick(f) {
    if (!f) return;
    const err = validateFile(f);
    if (err) {
      setFile(null);
      setMsg({ tone: "error", text: `${err} ${isReplace ? "\u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D4\u05E9\u05DE\u05D5\u05E8 \u05DC\u05D0 \u05D4\u05D5\u05D7\u05DC\u05E3." : ""}` });
      return;
    }
    setMsg(null);
    setFile(f);
  }
  async function submit(e) {
    e.preventDefault();
    const anyLink = Object.values(links).some((v) => v.trim());
    if (!file && !anyLink) return setMsg({ tone: "error", text: "\u05DB\u05D3\u05D9 \u05DC\u05D1\u05E0\u05D5\u05EA \u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E6\u05E8\u05D9\u05DA \u05E7\u05D5\u05D1\u05E5 \u05E7\u05D5\u05E8\u05D5\u05EA \u05D7\u05D9\u05D9\u05DD \u05D0\u05D5 \u05DC\u05E4\u05D7\u05D5\u05EA \u05E7\u05D9\u05E9\u05D5\u05E8 \u05D0\u05D7\u05D3." });
    setBusy(true);
    try {
      await analyzeProfile({
        file,
        links,
        hours,
        preferences: prefs,
        onProgress: (m) => setMsg({ tone: "pending", text: m })
      });
    } catch (error) {
      setMsg({ tone: "error", text: error?.message || `\u05D4\u05E0\u05D9\u05EA\u05D5\u05D7 \u05E0\u05DB\u05E9\u05DC. ${isReplace ? "\u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D4\u05E9\u05DE\u05D5\u05E8 \u05DC\u05D0 \u05D4\u05D5\u05D7\u05DC\u05E3." : "\u05D0\u05E4\u05E9\u05E8 \u05DC\u05E0\u05E1\u05D5\u05EA \u05E9\u05D5\u05D1."}` });
      setBusy(false);
    }
  }
  function cancel() {
    if (isReplace) return setProfileMode("summary");
    setFile(null);
    setLinks({ github: "", linkedin: "", portfolio: "" });
    setMsg(null);
  }
  return <section aria-labelledby="onboard-title" className="overflow-hidden rounded-3xl border bg-card">
      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="dark-surface relative flex flex-col justify-between gap-8 bg-primary p-6 text-primary-foreground md:p-10">
          <div className="flex flex-col gap-4">
            <CompassMark className="size-12 text-primary-foreground" />
            <h2 id="onboard-title" className="text-balance text-3xl font-bold leading-tight">
              {isReplace ? "\u05DE\u05E2\u05D3\u05DB\u05E0\u05D9\u05DD \u05D0\u05EA \u05D4\u05DE\u05E6\u05E4\u05DF" : "\u05D1\u05D5\u05E0\u05D9\u05DD \u05D0\u05EA \u05D4\u05DE\u05E6\u05E4\u05DF \u05D4\u05D0\u05D9\u05E9\u05D9"}
            </h2>
            <p className="max-w-sm text-pretty leading-relaxed text-primary-foreground/70">
              {isReplace ? "\u05E7\u05D5\u05D1\u05E5 \u05D0\u05D5 \u05E7\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD \u05D7\u05D3\u05E9\u05D9\u05DD \u05D9\u05D5\u05E6\u05E8\u05D9\u05DD \u05D8\u05D9\u05D5\u05D8\u05D4 \u05DC\u05D1\u05D3\u05D9\u05E7\u05D4. \u05D4\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05D4\u05E7\u05D9\u05D9\u05DD \u05E0\u05E9\u05D0\u05E8 \u05E2\u05D3 \u05E9\u05EA\u05D0\u05E9\u05E8\u05D9." : "\u05E7\u05D5\u05E8\u05D5\u05EA \u05D4\u05D7\u05D9\u05D9\u05DD \u05D5\u05D4\u05E7\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD \u05E9\u05DC\u05DA \u05D4\u05D5\u05E4\u05DB\u05D9\u05DD \u05DC\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05DE\u05E7\u05E6\u05D5\u05E2\u05D9. \u05D0\u05D7\u05E8 \u05DB\u05DA \u05DB\u05DC \u05DE\u05E9\u05E8\u05D4 \u05E0\u05DE\u05D3\u05D3\u05EA \u05DE\u05D5\u05DC\u05D5, \u05D5\u05D0\u05EA \u05DE\u05E7\u05D1\u05DC\u05EA \u05E6\u05E2\u05D3 \u05D1\u05E8\u05D5\u05E8 \u05DC\u05E9\u05D1\u05D5\u05E2."}
            </p>
          </div>
          <ol className="flex flex-col gap-4 text-sm">
            {["\u05DE\u05E2\u05DC\u05D9\u05DD \u05E7\u05D5\u05E8\u05D5\u05EA \u05D7\u05D9\u05D9\u05DD \u05D5\u05E7\u05D9\u05E9\u05D5\u05E8\u05D9\u05DD", "\u05D1\u05D5\u05D3\u05E7\u05D5\u05EA \u05D9\u05D7\u05D3 \u05D0\u05EA \u05D4\u05D8\u05D9\u05D5\u05D8\u05D4", "\u05D4\u05DE\u05E6\u05E4\u05DF \u05DE\u05E6\u05D1\u05D9\u05E2 \u05E2\u05DC \u05D4\u05E6\u05E2\u05D3 \u05D4\u05D1\u05D0"].map((t, i) => <li key={t} className="flex items-center gap-3">
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-xs", i === 0 ? "border-accent bg-accent text-accent-foreground" : "border-primary-foreground/25 text-primary-foreground/70")}>
                  <Ltr>{i + 1}</Ltr>
                </span>
                <span className={i === 0 ? "text-primary-foreground" : "text-primary-foreground/65"}>{t}</span>
              </li>)}
          </ol>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-8 p-6 md:p-10" noValidate>
          <div className="flex flex-col gap-2">
            <span className={labelCls} id={`${id}-cv`}>
              קורות חיים
            </span>
            <div
    onDragOver={(e) => {
      e.preventDefault();
      setDrag(true);
    }}
    onDragLeave={() => setDrag(false)}
    onDrop={(e) => {
      e.preventDefault();
      setDrag(false);
      pick(e.dataTransfer.files?.[0]);
    }}
    className={cn(
      "relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors",
      drag ? "border-accent bg-accent-soft" : "border-input bg-background hover:border-primary/30"
    )}
  >
              {file ? <div className="flex w-full items-center gap-3 rounded-xl bg-card p-3 text-start shadow-sm">
                  <span className="grid size-10 place-items-center rounded-lg bg-accent-soft text-brand">
                    <FileText aria-hidden className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Ltr className="truncate text-sm font-medium text-primary">{file.name}</Ltr>
                    <span className="text-xs text-muted-foreground">
                      <Ltr>{(file.size / 1024).toFixed(0)} KB</Ltr> · מוכן לניתוח
                    </span>
                  </span>
                  <button type="button" onClick={() => setFile(null)} disabled={busy} className="grid size-9 place-items-center rounded-full hover:bg-secondary" aria-label="להסיר את הקובץ">
                    <X aria-hidden className="size-4" />
                  </button>
                </div> : <>
                  <span className="grid size-12 place-items-center rounded-full bg-card text-brand shadow-sm">
                    <UploadCloud aria-hidden className="size-5" />
                  </span>
                  <p className="text-sm text-primary">
                    לגרור לכאן קובץ, או{" "}
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="font-semibold text-brand underline underline-offset-4">
                      לבחור מהמחשב
                    </button>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <Ltr>PDF</Ltr> או <Ltr>DOCX</Ltr>, עד <Ltr>4MB</Ltr>
                  </p>
                </>}
              <input
    ref={fileRef}
    type="file"
    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    aria-labelledby={`${id}-cv`}
    className="sr-only"
    onChange={(e) => {
      pick(e.target.files?.[0]);
      e.target.value = "";
    }}
  />
            </div>
          </div>

          <fieldset className="flex flex-col gap-3" disabled={busy}>
            <legend className={cn(labelCls, "mb-1")}>
              קישורים <span className="font-normal text-muted-foreground">(רשות)</span>
            </legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              מקור שנותח מוסיף מידע מקצועי לפרופיל. מקור שלא ניתן לנתח נשמר כקישור בלבד, ותראי את ההבדל בבדיקה.
            </p>
            {linkFields.map(({ key, label, placeholder, Icon }) => <div key={key} className="relative">
                <label htmlFor={`${id}-${key}`} className="sr-only">
                  {label}
                </label>
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-primary">
                  <Icon className="size-4" />
                </span>
                <input
    id={`${id}-${key}`}
    type="url"
    dir="ltr"
    inputMode="url"
    className={cn(inputCls, "pl-10 text-left")}
    placeholder={placeholder}
    value={links[key]}
    onChange={(e) => setLinks((l) => ({ ...l, [key]: e.target.value }))}
  />
              </div>)}
          </fieldset>

          <PreferenceFields value={prefs} onChange={setPrefs} hours={hours} onHoursChange={setHours} disabled={busy} />

          {msg && <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>}

          <div className="flex flex-wrap items-center gap-3 border-t pt-6">
            <button type="submit" disabled={busy} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-wait disabled:opacity-80">
              {busy && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
              לנתח ולבנות פרופיל
            </button>
            <button type="button" onClick={cancel} disabled={busy} className="inline-flex min-h-12 items-center rounded-full px-5 text-sm font-medium text-primary hover:bg-secondary disabled:opacity-60">
              ביטול
            </button>
          </div>
        </form>
      </div>
    </section>;
}
export {
  ProfileOnboarding
};
