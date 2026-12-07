const jobKey = (j) => `${j.source}:${j.external_id}`;
function skillKey(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}
function jobStatus(data, job) {
  const plan = data.weekly_plan;
  const key = jobKey(job);
  if (plan?.relevant_jobs?.some((e) => jobKey(e) === key)) return "relevant";
  if (plan?.excluded_jobs?.some((e) => jobKey(e) === key)) return "excluded";
  return "potential";
}
function exclusionFor(data, job) {
  return data.weekly_plan?.excluded_jobs.find((e) => jobKey(e) === jobKey(job))?.reason ?? null;
}
const jobScore = (job) => job.personal_match?.score ?? null;
function sortedMissions(data) {
  return [...data.weekly_plan?.missions ?? []].sort(
    (a, b) => (a.career_roi?.personal_rank ?? 99) - (b.career_roi?.personal_rank ?? 99)
  );
}
function topOpportunity(data) {
  return data.jobs.filter((j) => jobStatus(data, j) === "relevant").sort((a, b) => (jobScore(b) ?? -1) - (jobScore(a) ?? -1))[0] ?? null;
}
function statusCounts(data) {
  const counts = { relevant: 0, potential: 0, excluded: 0 };
  for (const j of data.jobs) counts[jobStatus(data, j)]++;
  return counts;
}
function skillDemand(data, scope) {
  const pool = scope === "all" ? data.jobs : data.jobs.filter((j) => jobStatus(data, j) === "relevant");
  const map = /* @__PURE__ */ new Map();
  for (const job of pool) {
    const unique = new Set();
    for (const skill of job.skills || []) {
      const key = skillKey(skill.name);
      if (!key || unique.has(key)) continue;
      unique.add(key);
      const current = map.get(key) || { skill: skill.name, count: 0 };
      current.count += 1;
      map.set(key, current);
    }
  }
  return {
    total: pool.length,
    rows: [...map.values()].sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
  };
}
function jobsRequiring(data, skill) {
  const key = skillKey(skill);
  return data.jobs.filter((j) => (j.skills || []).some((s) => skillKey(s.name) === key));
}
function strengths(data) {
  const map = /* @__PURE__ */ new Map();
  for (const job of data.jobs) {
    for (const m of job.personal_match?.matched_skills ?? []) {
      const list = map.get(m.name) ?? [];
      if (!list.some((x) => x.source === m.source)) list.push(m);
      map.set(m.name, list);
    }
  }
  return [...map.entries()].map(([skill, evidence]) => ({ skill, evidence }));
}
function relevantGaps(data) {
  const map = /* @__PURE__ */ new Map();
  for (const job of data.jobs.filter((j) => jobStatus(data, j) === "relevant")) {
    for (const g of job.gaps || []) {
      const name = g.skill || g.name;
      const key = skillKey(name);
      if (!key) continue;
      const entry = map.get(key) ?? { skill: name, jobs: [] };
      entry.jobs.push(job);
      map.set(key, entry);
    }
  }
  return [...map.values()].sort((a, b) => b.jobs.length - a.jobs.length);
}
function unverified(data) {
  const map = /* @__PURE__ */ new Map();
  for (const job of data.jobs) {
    for (const u of job.personal_match?.uncertain_requirements ?? []) {
      map.set(u, [...map.get(u) ?? [], job]);
    }
  }
  return [...map.entries()].map(([requirement, jobs]) => ({ requirement, jobs }));
}
function futureDirections(data) {
  const missionSkills = new Set((data.weekly_plan?.missions || []).map((m) => skillKey(m.skill)));
  const skipped = new Set((data.weekly_plan?.skipped_skills || []).map((s) => skillKey(s.skill)));
  const out = /* @__PURE__ */ new Map();
  for (const job of data.jobs.filter((j) => jobStatus(data, j) === "relevant")) {
    for (const gap of job.gaps || []) {
      const name = gap.skill || gap.name;
      const key = skillKey(name);
      if (!key || missionSkills.has(key) || skipped.has(key) || out.has(key)) continue;
      out.set(key, name);
    }
  }
  return [...out.values()];
}
export {
  exclusionFor,
  futureDirections,
  jobKey,
  jobScore,
  jobStatus,
  jobsRequiring,
  relevantGaps,
  skillDemand,
  sortedMissions,
  statusCounts,
  strengths,
  topOpportunity,
  unverified
};
