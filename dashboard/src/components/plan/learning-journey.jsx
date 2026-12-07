import { useState } from "react";
import { Compass } from "lucide-react";
import { useCompass } from "@/components/compass-provider";
import { Ltr } from "@/components/shared/primitives";
import { formatDate } from "@/lib/labels";
import { cvRecommendation, proposeProfileAddition, reviewResumeDraft } from "../../../../scoring/learning-growth.js";
import { cn } from "@/lib/utils";

const STATUSES = [
  ["not_started", "טרם התחלתי"],
  ["in_progress", "בתהליך"],
  ["completed", "הושלם"],
];
const ACTIVITIES = [
  ["study", "למידה תאורטית"],
  ["practice", "תרגול מעשי"],
  ["project", "שימוש בפרויקט"],
];

function skillKey(value) {
  return String(value || "").trim().toLowerCase();
}

function profileHas(profile, skill) {
  const key = skillKey(skill);
  const body = profile?.body;
  if (!body || !key) return false;
  const names = [
    ...(body.stated_skills || []),
    ...(body.professional_skills || []).map((item) => item?.name || item),
    ...(body.projects || []).flatMap((project) => project?.skills || []),
  ];
  return names.some((name) => skillKey(name) === key);
}

function saveError(error) {
  if (error?.message === "invalid_action") return "השמירה בענן עדיין לא מחוברת לעדכון הזה, ולכן הסטטוס לא נשמר.";
  if (error?.message === "invalid_url") return "אפשר לשמור רק קישור שמתחיל ב-https.";
  return "השמירה לא הצליחה. מה שהיה שמור נשאר כפי שהוא.";
}

function SkillStatus({ skill }) {
  const { data, setSkillLearning, draftCvLine, approveLearningProfile } = useCompass();
  const saved = (data.learning_history?.skills || []).find((item) => skillKey(item.skill) === skillKey(skill));
  const [activity, setActivity] = useState(saved?.activity || "study");
  const [learned, setLearned] = useState(saved?.learned_he || "");
  const [practiced, setPracticed] = useState(saved?.practiced_he || "");
  const [project, setProject] = useState(saved?.project_name || "");
  const [output, setOutput] = useState(saved?.output_he || "");
  const [url, setUrl] = useState(saved?.url || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState(null);
  const [englishLine, setEnglishLine] = useState("");
  const status = saved?.status || "not_started";
  const inProfile = profileHas(data.profile, skill) || Boolean(saved?.profile_added_at);

  async function save(nextStatus, celebrate) {
    setBusy(true);
    setError("");
    try {
      await setSkillLearning({
        skill,
        status: nextStatus,
        activity,
        learned_he: learned,
        practiced_he: practiced,
        project_name: project,
        output_he: output,
        url,
      });
      setMessage(celebrate ? "עוד צעד בכיוון הנכון!" : "התיעוד נשמר.");
      setPreview(null);
      setDraft(null);
    } catch (caught) {
      setError(saveError(caught));
    } finally {
      setBusy(false);
    }
  }

  function prepareProfile() {
    const proposal = proposeProfileAddition(data.profile?.rawBody || data.profile?.body, {
      skill,
      status,
      activity,
      learned_he: learned,
      practiced_he: practiced,
      project_name: project,
      output_he: output,
      url,
    });
    setPreview(proposal);
  }

  async function confirmProfile() {
    if (!preview?.body) return;
    setBusy(true);
    setError("");
    try {
      await approveLearningProfile(preview.body, skill);
      setMessage("הפרופיל עודכן, והציונים חושבו מחדש לפי העדות שאושרה.");
      setPreview(null);
    } catch (caught) {
      setError(caught?.message === "partial" ? "הפרופיל נשמר, וחישוב הציונים מחדש לא הושלם." : "הפרופיל לא עודכן.");
    } finally {
      setBusy(false);
    }
  }

  const notes = {
    skill,
    status,
    activity,
    learned_he: learned,
    practiced_he: practiced,
    project_name: project,
    output_he: output,
    url,
  };
  const recommendation = status === "completed" ? cvRecommendation(notes) : null;

  async function requestDraft() {
    setBusy(true);
    setError("");
    try {
      const result = await draftCvLine(notes);
      const checked = reviewResumeDraft(notes, result);
      if (!checked.ok) {
        setDraft(null);
        setError(checked.reason === "not_enough"
          ? "אין עדיין מספיק עדות לניסוח המלצה. התיעוד נשמר, ואפשר להשלים ולנסות שוב."
          : "הניסוח לא הופק כי הוא כלל פרט שלא נכתב. התיעוד נשמר, ואפשר לנסות שוב.");
        return;
      }
      setDraft(result);
      setEnglishLine(checked.english_line);
    } catch {
      setDraft(null);
      setError("הניסוח לא הופק. התיעוד נשמר, ואפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex flex-col gap-3 rounded-xl bg-background p-3">
      <div role="radiogroup" aria-label={`סטטוס הלמידה של ${skill}`} className="flex flex-wrap gap-1">
        {STATUSES.map(([key, label]) => <button
          key={key}
          type="button"
          role="radio"
          aria-checked={status === key}
          disabled={busy}
          onClick={() => save(key, key === "completed" && status !== "completed")}
          className={cn("min-h-10 rounded-full px-3 text-sm", status === key ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-primary")}
        >
            {label}
          </button>)}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">השלמה כאן היא תיעוד למידה, לא ניסיון תעסוקתי ולא סימן של שליטה. ציון ההתאמה לא משתנה עד שתאשרי הוספה לפרופיל.</p>
      {message ? <p className="text-sm font-medium text-primary" role="status">{message}</p> : null}
      {error ? <p className="text-sm text-warning" role="alert">{error}</p> : null}
      {status !== "not_started" ? <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            סוג ההתנסות
            <select value={activity} onChange={(event) => setActivity(event.target.value)} className="min-h-10 rounded-lg border bg-card px-2 text-sm text-primary">
              {ACTIVITIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            מה למדתי?
            <textarea value={learned} onChange={(event) => setLearned(event.target.value)} rows={2} className="rounded-lg border bg-card px-3 py-2 text-right text-sm text-primary" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            מה תרגלתי בפועל?
            <textarea value={practiced} onChange={(event) => setPracticed(event.target.value)} rows={2} className="rounded-lg border bg-card px-3 py-2 text-right text-sm text-primary" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            באיזה פרויקט השתמשתי בכישור?
            <input value={project} onChange={(event) => setProject(event.target.value)} dir="auto" className="min-h-10 rounded-lg border bg-card px-3 text-right text-sm text-primary" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            מה היה התוצר?
            <input value={output} onChange={(event) => setOutput(event.target.value)} dir="auto" className="min-h-10 rounded-lg border bg-card px-3 text-right text-sm text-primary" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            קישור ל-GitHub או לתיק העבודות, אם יש
            <input value={url} onChange={(event) => setUrl(event.target.value)} dir="ltr" className="min-h-10 rounded-lg border bg-card px-3 text-right text-sm text-primary" placeholder="https://" />
          </label>
          <button type="button" disabled={busy} onClick={() => save(status, false)} className="min-h-10 self-start rounded-full border px-4 text-sm text-primary">
            שמירת התיעוד
          </button>
        </div> : null}
      {recommendation && !recommendation.enough ? <p className="text-sm leading-relaxed text-primary">{recommendation.text_he}</p> : null}
      {recommendation?.enough ? <div className="flex flex-col gap-2">
          <button type="button" disabled={busy} onClick={requestDraft} className="min-h-10 self-start rounded-full border px-4 text-sm text-primary">
            ניסוח המלצה לקורות החיים
          </button>
          {draft ? <>
              <p className="text-sm leading-relaxed text-primary">{draft.explanation_he}</p>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                שורה באנגלית, אפשר לערוך לפני ההעתקה
                <textarea value={englishLine} onChange={(event) => setEnglishLine(event.target.value)} rows={3} dir="ltr" className="rounded-lg border bg-card px-3 py-2 text-left text-sm text-primary" />
              </label>
              <p className="text-xs leading-relaxed text-muted-foreground">השורה מבוססת על מה שנכתב כאן. היא אינה ניסיון תעסוקתי, ואינה משנה את קובץ קורות החיים או את ציון ההתאמה.</p>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(`${englishLine}\n${draft.explanation_he || ""}`).catch(() => setError("ההעתקה לא הצליחה בדפדפן הזה."))}
                className="min-h-10 self-start rounded-full border px-4 text-sm text-primary"
              >
                העתקת ההמלצה
              </button>
            </> : null}
        </div> : null}
      {status === "completed" ? <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">{inProfile ? "הכישור כבר נמצא בפרופיל המקצועי." : "הכישור עדיין לא נוסף לפרופיל המקצועי."}</p>
          {!inProfile ? <button type="button" disabled={busy} onClick={prepareProfile} className="min-h-10 self-start rounded-full bg-secondary px-4 text-sm text-primary">
              הוספה לפרופיל המקצועי
            </button> : null}
          {preview?.changes?.length ? <div className="flex flex-col gap-2 rounded-xl border p-3">
              <p className="text-sm font-medium text-primary">זה מה שיתווסף</p>
              <ul className="flex list-disc flex-col gap-1 ps-5 text-sm text-primary">
                {preview.changes.map((line) => <li key={line}>{line}</li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={confirmProfile} className="min-h-10 rounded-full bg-primary px-4 text-sm text-primary-foreground">
                  אני מאשרת להוסיף את זה לפרופיל
                </button>
                <button type="button" onClick={() => setPreview(null)} className="min-h-10 rounded-full border px-4 text-sm text-primary">
                  לא עכשיו
                </button>
              </div>
            </div> : null}
          {preview && !preview.changes?.length ? <p className="text-sm text-primary">{preview.message_he}</p> : null}
        </div> : null}
    </div>;
}

function LearningHistory() {
  const { data } = useCompass();
  const skills = data.learning_history?.skills || [];
  const practices = data.learning_history?.practices || [];
  const learned = skills.filter((item) => item.status === "completed").length;
  const active = skills.filter((item) => item.status === "in_progress").length;
  return <section aria-labelledby="journey" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:p-6">
      <div className="flex items-center gap-2">
        <Compass aria-hidden className="size-4 text-brand" />
        <h2 id="journey" className="text-lg font-bold text-primary">הדרך שעברת</h2>
      </div>
      <div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
        {[[learned, "כישורים שהושלמו"], [active, "כישורים בתהליך"], [practices.length, "אתגרים מעשיים"]].map(([count, label]) => <div key={label} className="bg-card p-4">
            <div className="font-display text-3xl text-primary"><Ltr>{count}</Ltr></div>
            <p className="text-sm text-muted-foreground">{label}</p>
          </div>)}
      </div>
      {skills.length === 0 && practices.length === 0 ? <p className="text-sm leading-relaxed text-muted-foreground">עדיין אין כאן צעדים שמורים. כשתסמני התחלה או השלמה, הם יישארו גם אחרי מסלול שבועי חדש.</p> : null}
      {skills.length > 0 ? <ul className="flex flex-col gap-3">
          {skills.map((item) => <li key={item.skill} className="flex flex-col gap-1 border-t pt-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Ltr className="font-semibold text-primary">{item.skill}</Ltr>
                <span className="text-xs text-muted-foreground">{STATUSES.find(([key]) => key === item.status)?.[1]}{item.completed_at ? ` · ${formatDate(item.completed_at) || ""}` : ""}</span>
              </div>
              {item.practiced_he || item.learned_he ? <p className="leading-relaxed text-muted-foreground">{item.practiced_he || item.learned_he}</p> : null}
              {item.url ? <a href={item.url} target="_blank" rel="noreferrer" className="text-brand"><Ltr>{item.url}</Ltr></a> : null}
              <p className="text-xs text-muted-foreground">{profileHas(data.profile, item.skill) || item.profile_added_at ? "נוסף לפרופיל המקצועי." : "עדיין לא נוסף לפרופיל המקצועי."}</p>
            </li>)}
        </ul> : null}
      {practices.length > 0 ? <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-primary">אתגרים מעשיים שהושלמו</h3>
          <ul className="flex flex-col gap-2">
            {practices.map((item) => <li key={`${item.plan_sha256}-${item.skill}`} className="text-sm text-muted-foreground">
                <Ltr className="font-medium text-primary">{item.skill}</Ltr>
                {item.completed_at ? ` · ${formatDate(item.completed_at) || ""}` : ""}
                {item.goal ? ` · ${item.goal}` : ""}
              </li>)}
          </ul>
        </div> : null}
    </section>;
}

export { LearningHistory, SkillStatus };
