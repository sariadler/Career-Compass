const statusLabel = {
  relevant: "\u05E8\u05DC\u05D5\u05D5\u05E0\u05D8\u05D9\u05EA",
  potential: "\u05E4\u05D5\u05D8\u05E0\u05E6\u05D9\u05D0\u05DC\u05D9\u05EA",
  excluded: "\u05D4\u05D5\u05D7\u05E8\u05D2\u05D4"
};
const statusExplanation = {
  relevant: "\u05D4\u05DE\u05E9\u05E8\u05D4 \u05E2\u05DC \u05D4\u05DE\u05E1\u05DC\u05D5\u05DC \u05D4\u05E9\u05D1\u05D5\u05E2\u05D9. \u05DE\u05DE\u05E0\u05D4 \u05E0\u05D1\u05E0\u05D4 \u05DB\u05D9\u05D5\u05D5\u05DF \u05D4\u05DC\u05DE\u05D9\u05D3\u05D4.",
  potential: "\u05D4\u05DE\u05E9\u05E8\u05D4 \u05E0\u05D0\u05E1\u05E4\u05D4 \u05D5\u05DC\u05D0 \u05D4\u05D5\u05D7\u05E8\u05D2\u05D4, \u05D0\u05D1\u05DC \u05E2\u05D3\u05D9\u05D9\u05DF \u05DC\u05D0 \u05E2\u05DC \u05D4\u05DE\u05E1\u05DC\u05D5\u05DC \u05D4\u05E9\u05D1\u05D5\u05E2\u05D9.",
  excluded: "\u05D4\u05DE\u05E9\u05E8\u05D4 \u05D9\u05E6\u05D0\u05D4 \u05DE\u05D4\u05DE\u05E1\u05DC\u05D5\u05DC. \u05D4\u05E1\u05D9\u05D1\u05D4 \u05E9\u05DE\u05D5\u05E8\u05D4 \u05DC\u05DE\u05D8\u05D4."
};
const fitLabel = {
  suitable: "\u05DE\u05EA\u05D0\u05D9\u05DE\u05D4 \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA",
  potentially_suitable: "\u05E2\u05E9\u05D5\u05D9\u05D4 \u05DC\u05D4\u05EA\u05D0\u05D9\u05DD \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA",
  unclear: "\u05E2\u05E9\u05D5\u05D9\u05D4 \u05DC\u05D4\u05EA\u05D0\u05D9\u05DD \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA",
  not_suitable: "\u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05D0\u05D9\u05DE\u05D4 \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA"
};
const priorityLabel = (p) => p === "required" ? "\u05E0\u05D3\u05E8\u05E9" : p === "preferred" ? "\u05DE\u05D5\u05E2\u05D3\u05E3" : null;
const sourceKindLabel = {
  cv: "\u05E7\u05D5\u05E8\u05D5\u05EA \u05D7\u05D9\u05D9\u05DD",
  github: "GitHub",
  linkedin: "LinkedIn",
  portfolio: "Portfolio",
  manual: "\u05E2\u05D3\u05DB\u05D5\u05DF \u05D9\u05D3\u05E0\u05D9",
  seed: "\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E9\u05DE\u05D5\u05E8"
};
const sourceStatusLabel = {
  analyzed: "\u05E0\u05D5\u05EA\u05D7",
  link_only: "\u05D4\u05E7\u05D9\u05E9\u05D5\u05E8 \u05E0\u05E9\u05DE\u05E8, \u05D1\u05DC\u05D9 \u05E0\u05D9\u05EA\u05D5\u05D7",
  not_accessible: "\u05DC\u05D0 \u05E0\u05D2\u05D9\u05E9",
  failed: "\u05D4\u05E0\u05D9\u05EA\u05D5\u05D7 \u05E0\u05DB\u05E9\u05DC",
  not_provided: "\u05DC\u05D0 \u05E1\u05D5\u05E4\u05E7",
  seeded: "\u05DE\u05E4\u05E8\u05D5\u05E4\u05D9\u05DC \u05E9\u05DE\u05D5\u05E8"
};
const sourceContributed = (s) => s === "analyzed" || s === "seeded";
const sourceDetail = (kind, status) => {
  const name = sourceKindLabel[kind] || "";
  const detail = sourceStatusLabel[status] || "";
  if (!detail || !name) return detail;
  if (kind === "seed" && status === "seeded") return "";
  if (detail === name || detail.includes(name)) return "";
  return detail;
};
const roleOptions = [
  { key: "junior", label: "Junior Software Developer" },
  { key: "backend", label: "Backend Developer" },
  { key: "python", label: "Python Developer" },
  { key: "ai", label: "AI Developer" },
  { key: "ai_automation", label: "AI Automation" },
  { key: "solutions", label: "Solutions Engineer" },
  { key: "remote", label: "Remote Software Developer" }
];
const areaOptions = [
  { key: "israel", label: "\u05D9\u05E9\u05E8\u05D0\u05DC, \u05DB\u05D5\u05DC\u05DC \u05DE\u05E9\u05E8\u05D5\u05EA \u05DE\u05E8\u05D5\u05D7\u05E7\u05D5\u05EA" },
  { key: "center", label: "\u05D4\u05DE\u05E8\u05DB\u05D6 \u05D5\u05DE\u05E9\u05E8\u05D5\u05EA \u05DE\u05E8\u05D5\u05D7\u05E7\u05D5\u05EA" }
];
const remoteOptions = [
  { key: "preferred", label: "\u05E2\u05D3\u05D9\u05E4\u05D4, \u05DC\u05D0 \u05D7\u05D5\u05D1\u05D4" },
  { key: "only", label: "\u05E8\u05E7 \u05DE\u05E9\u05E8\u05D5\u05EA \u05DE\u05E8\u05D7\u05D5\u05E7" },
  { key: "none", label: "\u05D1\u05DC\u05D9 \u05D4\u05E2\u05D3\u05E4\u05D4" }
];
const reasonMap = {
  senior_role: "\u05EA\u05E4\u05E7\u05D9\u05D3 \u05D1\u05DB\u05D9\u05E8",
  min_experience_3_years: "\u05D3\u05E8\u05D9\u05E9\u05D4 \u05DC\u05E9\u05DC\u05D5\u05E9 \u05E9\u05E0\u05D5\u05EA \u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \u05DC\u05E4\u05D7\u05D5\u05EA",
  minimum_years_at_least_3: "\u05D3\u05E8\u05D9\u05E9\u05D4 \u05DC\u05E9\u05DC\u05D5\u05E9 \u05E9\u05E0\u05D5\u05EA \u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \u05DC\u05E4\u05D7\u05D5\u05EA",
  outside_target_roles: "\u05DE\u05D7\u05D5\u05E5 \u05DC\u05EA\u05E4\u05E7\u05D9\u05D3\u05D9 \u05D4\u05D9\u05E2\u05D3",
  not_entry_level: "\u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05D0\u05D9\u05DE\u05D4 \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA",
  not_suitable: "\u05D0\u05D9\u05E0\u05D4 \u05DE\u05EA\u05D0\u05D9\u05DE\u05D4 \u05DC\u05EA\u05D7\u05D9\u05DC\u05EA \u05D4\u05D3\u05E8\u05DA",
  no_personal_score: "\u05D0\u05D9\u05DF \u05E6\u05D9\u05D5\u05DF \u05D0\u05D9\u05E9\u05D9",
  outside_area: "\u05DE\u05D7\u05D5\u05E5 \u05DC\u05D0\u05D6\u05D5\u05E8 \u05E9\u05E0\u05D1\u05D7\u05E8",
  latest_description_without_score: "\u05DC\u05EA\u05D9\u05D0\u05D5\u05E8 \u05D4\u05D0\u05D7\u05E8\u05D5\u05DF \u05D0\u05D9\u05DF \u05E6\u05D9\u05D5\u05DF \u05E9\u05DE\u05D5\u05E8",
  latest_description_without_analysis: "\u05DC\u05EA\u05D9\u05D0\u05D5\u05E8 \u05D4\u05D0\u05D7\u05E8\u05D5\u05DF \u05D0\u05D9\u05DF \u05E0\u05D9\u05EA\u05D5\u05D7 \u05E9\u05DE\u05D5\u05E8",
  description_missing: "\u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8 \u05EA\u05D9\u05D0\u05D5\u05E8 \u05DC\u05DE\u05E9\u05E8\u05D4"
};
const exclusionReason = (key) => reasonMap[key] ?? "\u05DC\u05D0 \u05E0\u05E9\u05DE\u05E8 \u05E4\u05D9\u05E8\u05D5\u05D8 \u05DC\u05E1\u05D9\u05D1\u05EA \u05D4\u05D4\u05D7\u05E8\u05D2\u05D4";
const evidenceKindLabel = {
  project: "\u05E4\u05E8\u05D5\u05D9\u05E7\u05D8",
  professional: "\u05E2\u05D1\u05D5\u05D3\u05D4 \u05DE\u05E7\u05E6\u05D5\u05E2\u05D9\u05EA",
  stated: "\u05DB\u05D9\u05E9\u05D5\u05E8 \u05E9\u05E6\u05D5\u05D9\u05DF",
  stated_skill: "\u05DB\u05D9\u05E9\u05D5\u05E8 \u05E9\u05E6\u05D5\u05D9\u05DF",
  education: "\u05D4\u05E9\u05DB\u05DC\u05D4"
};
const employmentLabel = (v) => v === true ? "\u05E6\u05D5\u05D9\u05DF \u05E9\u05D9\u05E9" : v === false ? "\u05E6\u05D5\u05D9\u05DF \u05E9\u05D0\u05D9\u05DF" : "\u05DC\u05D0 \u05E6\u05D5\u05D9\u05DF";
const notEvaluatedLabel = {
  location: "\u05DE\u05D9\u05E7\u05D5\u05DD",
  language: "\u05E9\u05E4\u05D4",
  salary: "\u05E9\u05DB\u05E8",
  target_role: "\u05EA\u05E4\u05E7\u05D9\u05D3 \u05D9\u05E2\u05D3",
  role_type: "\u05E1\u05D5\u05D2 \u05EA\u05E4\u05E7\u05D9\u05D3"
};
const dateFmt = new Intl.DateTimeFormat("he-IL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jerusalem"
});
const formatDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return dateFmt.format(d);
};
const isHttps = (url) => {
  if (!url) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};
export {
  areaOptions,
  employmentLabel,
  evidenceKindLabel,
  exclusionReason,
  fitLabel,
  formatDate,
  isHttps,
  notEvaluatedLabel,
  priorityLabel,
  remoteOptions,
  roleOptions,
  sourceContributed,
  sourceDetail,
  sourceKindLabel,
  sourceStatusLabel,
  statusExplanation,
  statusLabel
};
