const assert = require('assert');
const { applyPersistence, buildAnalysisSavePayload, buildDailyPersistencePayload, buildJobSavePayload, buildPersistencePayload, emptyStore, restoreJobItems, sha256 } = require('./persistence');
const { attachOriginalJob } = require('./personal-match');

const description = 'Junior UI Engineer. React and Figma are used. The original posting text stays intact.';
const scored = [
  {
    source: 'jsearch',
    external_id: 'netapp',
    title: 'Junior UI Engineer',
    company: 'NetApp',
    link_status: 'matched',
    general_early_career_fit: { value: 'suitable' },
    general_fit_quote_verified: true,
    quote_failures: [],
    personal_match: {
      score: 69,
      missing_required_skills: [],
      missing_unspecified_skills: ['Figma', 'React'],
      missing_preferred_skills: [],
    },
    analysis: { schema_version: '2', skills: [{ name: 'Figma' }] },
  },
  {
    source: 'jsearch',
    external_id: 'siemens',
    title: 'C++ Software Engineer with Qt Expertise',
    company: 'Siemens EDA',
    link_status: 'matched',
    general_early_career_fit: { value: 'not_suitable' },
    general_fit_quote_verified: true,
    personal_match: { score: 35, missing_required_skills: ['QT'], missing_unspecified_skills: [], missing_preferred_skills: [] },
    analysis: { schema_version: '2', seniority: { value: 'senior' } },
  },
];
const attached = [
  { source: 'jsearch', external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp', location: 'Tel Aviv', description, is_remote: false, posted_at: '2026-11-25T12:16:52Z' },
  { source: 'jsearch', external_id: 'siemens', title: 'C++ Software Engineer with Qt Expertise', company: 'Siemens EDA', location: 'Tel Aviv-Yafo', description: '5+ years of C++.', is_remote: false },
];
const plan = {
  recurrence_available: false,
  missions: [{ skill: 'Figma' }, { skill: 'GitHub Copilot' }, { skill: 'React' }],
  relevant_jobs: [{ source: 'jsearch', external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp' }],
  excluded_jobs: [{ source: 'jsearch', external_id: 'siemens', reason: 'senior_role' }],
  deferred_gaps: ['Storybook', 'TypeScript'],
};

const payload = buildPersistencePayload({ scoredItems: scored, attachedItems: attached, learningPlan: plan });
assert.strictEqual(payload.jobs.length, 2);
assert.strictEqual(payload.jobs[0].description, description);
const privateProfilePath = require('path').join(__dirname, '..', 'docs', 'PROFILE.json');
const privateInstitution = require('fs').existsSync(privateProfilePath)
  ? (JSON.parse(require('fs').readFileSync(privateProfilePath, 'utf8')).education || {}).institution
  : null;
assert.ok(!privateInstitution || !JSON.stringify(payload).includes(privateInstitution));
assert.deepStrictEqual(payload.results[0].skill_gaps.map((gap) => gap.skill_name), ['Figma', 'React']);
assert.strictEqual(payload.learning_plan.plan_sha256.length, 64);
assert.strictEqual(payload.results[0].description_sha256, payload.jobs[0].description_sha256);
assert.strictEqual(payload.results[0].description_sha256.length, 64);

const store = emptyStore();
const first = applyPersistence(store, payload);
assert.strictEqual(first.jobs_inserted, 2);
assert.strictEqual(first.descriptions_inserted, 2);
assert.strictEqual(first.analyses_inserted, 2);
assert.strictEqual(first.scores_inserted, 2);
assert.strictEqual(first.gaps_inserted, 3);
assert.strictEqual(first.plans_inserted, 1);
assert.strictEqual(first.plan_links_inserted, 2);
assert.strictEqual(first.plan_links_skipped, 0);

const second = applyPersistence(store, payload);
assert.strictEqual(second.jobs_inserted, 0);
assert.strictEqual(second.jobs_existing, 2);
assert.strictEqual(second.descriptions_inserted, 0);
assert.strictEqual(second.analyses_inserted, 0);
assert.strictEqual(second.analyses_existing, 2);
assert.strictEqual(second.scores_inserted, 0);
assert.strictEqual(second.plans_inserted, 0);
assert.strictEqual(second.plans_existing, 1);
assert.strictEqual(second.plan_links_inserted, 0);
assert.strictEqual(store.jobs.get('jsearch\nnetapp').last_seen_at, 'updated');
assert.strictEqual(store.jobs.size, 2);
assert.strictEqual(store.analyses.size, 2);

const changed = buildPersistencePayload({
  scoredItems: scored,
  attachedItems: attached.map((item, index) => (index === 0 ? { ...item, description: `${description} Updated sentence.` } : item)),
  learningPlan: plan,
});
const third = applyPersistence(store, changed);
assert.strictEqual(third.jobs_inserted, 0);
assert.strictEqual(third.descriptions_inserted, 1);
assert.strictEqual(third.analyses_inserted, 1);
assert.strictEqual(third.analyses_existing, 1);
assert.strictEqual(third.scores_inserted, 1);
assert.strictEqual(third.gaps_inserted, 2);
assert.notStrictEqual(changed.results[0].description_sha256, payload.results[0].description_sha256);
assert.ok([...store.analyses].some((key) => key.includes(changed.results[0].description_sha256)));
assert.strictEqual(store.descriptions.size, 3);
assert.strictEqual(store.analyses.size, 3);

const sameExternalId = buildPersistencePayload({
  scoredItems: [
    { source: 'jsearch', external_id: 'same', link_status: 'matched', analysis: { schema_version: '2' }, personal_match: { score: 1, missing_required_skills: [], missing_unspecified_skills: [], missing_preferred_skills: [] } },
    { source: 'greenhouse', external_id: 'same', link_status: 'matched', analysis: { schema_version: '2' }, personal_match: { score: 2, missing_required_skills: ['SQL'], missing_unspecified_skills: [], missing_preferred_skills: [] } },
  ],
  attachedItems: [
    { source: 'jsearch', external_id: 'same', description: 'JSearch text.' },
    { source: 'greenhouse', external_id: 'same', description: 'Greenhouse text.' },
  ],
  learningPlan: {
    missions: [],
    recurrence_available: false,
    relevant_jobs: [{ external_id: 'same', title: 'Shared id' }],
    excluded_jobs: [{ source: 'greenhouse', external_id: 'same', reason: 'senior_role' }],
  },
});
const linked = applyPersistence(emptyStore(), sameExternalId);
assert.strictEqual(linked.jobs_inserted, 2);
assert.strictEqual(linked.descriptions_inserted, 2);
assert.strictEqual(linked.plan_links_inserted, 1);
assert.strictEqual(linked.plan_links_skipped, 1);
assert.notStrictEqual(sameExternalId.results[0].description_sha256, sameExternalId.results[1].description_sha256);

const ten = Array.from({ length: 10 }, (_, index) => ({
  source: 'jsearch',
  external_id: `job-${index}`,
  link_status: 'matched',
  analysis: { schema_version: '2', index },
  personal_match: { score: index, missing_required_skills: [], missing_unspecified_skills: [], missing_preferred_skills: [] },
}));
const daily = buildDailyPersistencePayload({
  scoredItems: ten,
  attachedItems: ten.map((item) => ({ ...item, description: `Posting ${item.external_id}` })),
});
assert.strictEqual(daily.jobs.length, 10);
assert.strictEqual(daily.results.length, 10);
assert.strictEqual(daily.learning_plan, null);
const dailyAgain = buildDailyPersistencePayload({ scoredItems: scored, attachedItems: attached });
assert.strictEqual(dailyAgain.learning_plan, null);
const seen = emptyStore();
const seenFirst = applyPersistence(seen, dailyAgain);
assert.strictEqual(seenFirst.plans_inserted, 0);
assert.strictEqual(seenFirst.analyses_inserted, 2);
const seenSecond = applyPersistence(seen, dailyAgain);
assert.strictEqual(seenSecond.jobs_existing, 2);
assert.strictEqual(seenSecond.analyses_inserted, 0);
assert.strictEqual(seen.jobs.get('jsearch\nnetapp').last_seen_at, 'updated');
assert.strictEqual([...seen.analyses].some((key) => key.includes(dailyAgain.results[0].description_sha256)), true);

const netappJob = { source: 'jsearch', external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp', description: 'Junior UI Engineer. React and Figma.', apply_url: 'https://example.test/netapp', is_remote: false, posted_at: '2026-11-25' };
const siemensJob = { source: 'jsearch', external_id: 'siemens', title: 'C++ Software Engineer', company: 'Siemens', description: '5+ years of C++.', apply_url: 'https://example.test/siemens', is_remote: false };
function validScore(job, analysis) {
  return {
    source: job.source,
    external_id: job.external_id,
    link_status: 'matched',
    analysis,
    personal_match: { score: 69, missing_required_skills: [], missing_unspecified_skills: ['Figma'], missing_preferred_skills: [] },
    general_fit_quote_verified: true,
    quote_failures: [],
  };
}
const savedJobs = buildJobSavePayload([netappJob, siemensJob]);
const savedAnalyses = buildAnalysisSavePayload({
  scoredItems: [validScore(netappJob, { schema_version: '2' }), validScore(siemensJob, { schema_version: '2', skills: [{ name: 'C++' }] })],
  attachedItems: [netappJob, siemensJob],
});
assert.strictEqual(savedJobs.payload.jobs.length, 2);
assert.strictEqual(savedJobs.payload.results.length, 0);
assert.strictEqual(savedJobs.payload.learning_plan, null);
assert.strictEqual(savedAnalyses.payload.results.length, 2);
assert.strictEqual(savedAnalyses.payload.results[0].description_sha256, savedJobs.payload.jobs[0].description_sha256);
assert.strictEqual(savedAnalyses.payload.results[0].description_sha256, sha256(netappJob.description));

const partialAnalyses = buildAnalysisSavePayload({
  scoredItems: [
    validScore(netappJob, { schema_version: '2' }),
    { source: 'jsearch', external_id: 'siemens', link_status: 'analysis_failed', analysis: null, personal_match: null },
  ],
  attachedItems: [netappJob, siemensJob],
});
assert.strictEqual(partialAnalyses.payload.results.length, 1);
assert.strictEqual(partialAnalyses.payload.results[0].external_id, 'netapp');
assert.strictEqual(partialAnalyses.not_saved[0].reason, 'not_matched');
assert.ok(!JSON.stringify(partialAnalyses.payload).includes('analysis_failed'));

const failedAnalyses = buildAnalysisSavePayload({
  scoredItems: [netappJob, siemensJob].map((job) => ({ source: job.source, external_id: job.external_id, link_status: 'analysis_failed', analysis: null, personal_match: null })),
  attachedItems: [netappJob, siemensJob],
});
assert.strictEqual(savedJobs.payload.jobs[0].description, netappJob.description);
assert.strictEqual(failedAnalyses.payload.results.length, 0);

const wrongModel = { schema_version: '2', job_ref: { external_id: 'WRONG', source: 'jsearch', title: 'Other' } };
const linkedToOriginal = attachOriginalJob(netappJob, wrongModel);
assert.strictEqual(linkedToOriginal.external_id, 'netapp');
assert.notStrictEqual(linkedToOriginal.external_id, 'WRONG');
const wrongSave = buildAnalysisSavePayload({
  scoredItems: [validScore(linkedToOriginal, linkedToOriginal.analysis)],
  attachedItems: [linkedToOriginal],
});
assert.strictEqual(wrongSave.payload.results[0].external_id, 'netapp');
assert.strictEqual(wrongSave.payload.results[0].source, 'jsearch');
assert.strictEqual(wrongSave.payload.results[0].analysis.job_ref.external_id, 'WRONG');
const unpairedSave = buildAnalysisSavePayload({
  scoredItems: [attachOriginalJob(null, wrongModel)],
  attachedItems: [],
});
assert.strictEqual(unpairedSave.payload.results.length, 0);
assert.strictEqual(unpairedSave.not_saved[0].reason, 'not_matched');
const quoteFailed = buildAnalysisSavePayload({
  scoredItems: [{ source: 'jsearch', external_id: 'netapp', link_status: 'matched', analysis: { schema_version: '2' }, personal_match: null, personal_match_reason: 'evidence_not_in_description' }],
  attachedItems: [netappJob],
});
assert.strictEqual(quoteFailed.payload.results.length, 0);
assert.strictEqual(quoteFailed.not_saved[0].reason, 'no_personal_score');

const dailyStore = emptyStore();
const firstJobSave = applyPersistence(dailyStore, savedJobs.payload);
assert.strictEqual(firstJobSave.jobs_inserted, 2);
assert.strictEqual(firstJobSave.descriptions_inserted, 2);
assert.strictEqual(firstJobSave.analyses_inserted, 0);
const firstAnalysisSave = applyPersistence(dailyStore, savedAnalyses.payload);
assert.strictEqual(firstAnalysisSave.jobs_inserted, 0);
assert.strictEqual(firstAnalysisSave.analyses_inserted, 2);
assert.strictEqual(firstAnalysisSave.scores_inserted, 2);
const repeatJobSave = applyPersistence(dailyStore, savedJobs.payload);
assert.strictEqual(repeatJobSave.jobs_inserted, 0);
assert.strictEqual(repeatJobSave.jobs_existing, 2);
assert.strictEqual(repeatJobSave.descriptions_inserted, 0);
const repeatAnalysisSave = applyPersistence(dailyStore, savedAnalyses.payload);
assert.strictEqual(repeatAnalysisSave.analyses_inserted, 0);
assert.strictEqual(repeatAnalysisSave.scores_inserted, 0);
assert.strictEqual(repeatAnalysisSave.analyses_existing, 2);

const restored = restoreJobItems([netappJob, siemensJob]);
assert.strictEqual(restored[1].json.external_id, 'siemens');
assert.strictEqual(restored[1].pairedItem.item, 1);
assert.strictEqual(restored[1].pairedItem.sourceOverwrite.previousNode, 'Deduplicate Jobs');

console.log('persistence tests passed');
