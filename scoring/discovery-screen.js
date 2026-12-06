const SENIOR_TITLE = /\b(senior|sr\.?|principal|staff|director|head of|lead)\b/i;
const DAY_MS = 24 * 60 * 60 * 1000;
const QUERIES = {
  1: { query: 'Backend Developer in Israel', query_label: 'backend' },
  2: { query: 'Python Developer in Israel', query_label: 'python' },
  3: { query: 'AI Developer in Israel', query_label: 'ai' },
  4: { query: 'AI Automation in Israel', query_label: 'ai_automation' },
  5: { query: 'Solutions Engineer in Israel', query_label: 'solutions' },
  6: { query: 'Remote Software Developer in Israel', query_label: 'remote' },
  7: { query: 'Junior Software Developer in Israel', query_label: 'junior' },
};

function searchQuery(weekday, roles) {
  const all = Object.entries(QUERIES).map(([day, item]) => ({ day: Number(day), ...item }));
  const allowed = Array.isArray(roles) && roles.length
    ? all.filter((item) => roles.includes(item.query_label))
    : all;
  const found = allowed.find((item) => item.day === weekday) || allowed[0];
  if (!found) return QUERIES[7];
  return { query: found.query, query_label: found.query_label };
}

function outsideArea(job, preferences) {
  const prefs = preferences || {};
  const area = prefs.area || 'israel';
  const remotePref = prefs.remote || 'preferred';
  const location = String(job && job.location || '').toLowerCase();
  const remote = job && job.is_remote === true || location.includes('remote');
  if (remotePref === 'required' && !remote) return location.length > 0;
  if (area !== 'center') return false;
  if (remote || !location) return false;
  return !/(tel aviv|tel-aviv|ramat gan|herzliya|petah tikva|petach tikva|givatayim|rishon|holon|netanya|ra.?anana|kfar saba|modiin|rehovot|ramat hasharon|hod hasharon|airport city|givat shmuel|yehud|or yehuda)/.test(location);
}

function publishedAt(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return value;
}

function rejectReason(job, nowMs, preferences) {
  if (!job || typeof job.source !== 'string' || !job.source.trim()) return 'missing_identity';
  if (typeof job.external_id !== 'string' || !job.external_id.trim()) return 'missing_identity';
  if (typeof job.apply_url !== 'string' || !/^https:\/\/\S+$/i.test(job.apply_url)) return 'missing_apply_link';
  const description = typeof job.description === 'string' ? job.description.trim() : '';
  if (description.length < 200) return 'description_too_short';
  const posted = publishedAt(job.posted_at);
  if (posted && Date.parse(posted) < nowMs - 30 * DAY_MS) return 'older_than_30_days';
  if (SENIOR_TITLE.test(job.title || '')) return 'senior_title';
  if (outsideArea(job, preferences)) return 'outside_area';
  return null;
}

function classifyRequestError(value) {
  const text = typeof value === 'string' ? value : '';
  if (/429|rate limit|too many requests/i.test(text)) return 'rate_limit';
  if (/timeout|timed out|aborted/i.test(text)) return 'timeout';
  if (/\b(500|502|503|504)\b|bad gateway|service unavailable|internal server/i.test(text)) return 'server_error';
  if (/empty/i.test(text)) return 'empty_response';
  return 'request_failed';
}

function classifyAnalysisError(value) {
  const text = typeof value === 'string' ? value : '';
  if (/429|rate limit|too many requests/i.test(text)) return 'rate_limit';
  if (/timeout|timed out|aborted/i.test(text)) return 'timeout';
  if (/\b(500|502|503|504)\b|bad gateway|service unavailable|internal server/i.test(text)) return 'server_error';
  if (/not valid json|schema|parser|output parser|\bFAIL\b/i.test(text)) return 'invalid_output';
  if (/empty/i.test(text)) return 'empty_response';
  return 'analysis_failed';
}

module.exports = {
  QUERIES,
  searchQuery,
  publishedAt,
  rejectReason,
  classifyRequestError,
  classifyAnalysisError,
};
