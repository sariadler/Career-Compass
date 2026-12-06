const assert = require('assert');
const { applyPersistence, buildWeeklySavePayload, emptyStore } = require('./persistence');
const { buildWeeklyPlan, selectLatestMatch } = require('./weekly-plan');

function job(partial) {
  return {
    link_status: 'matched',
    external_id: partial.external_id,
    title: partial.title,
    company: partial.company,
    general_early_career_fit: { value: partial.fit, status: 'stated', basis: 'job_text_only', evidence: 'quoted' },
    analysis: {
      seniority: { value: partial.seniority || 'unknown', status: partial.seniority ? 'stated' : 'not_stated', evidence: partial.seniority ? 'quoted' : null },
      years_of_experience: {
        minimum: partial.years === undefined ? null : partial.years,
        maximum: null,
        status: partial.years === undefined ? 'not_stated' : 'stated',
        evidence: partial.years === undefined ? null : 'quoted',
      },
    },
    personal_match: partial.score === null ? null : {
      score: partial.score,
      missing_required_skills: partial.required || [],
      missing_preferred_skills: partial.preferred || [],
      missing_unspecified_skills: partial.unspecified || [],
      experience_gaps: partial.experienceGaps || [],
    },
  };
}

const cloudShape = [
  job({ external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp', fit: 'suitable', seniority: 'junior', years: 0, score: 69, unspecified: ['TypeScript', 'React', 'Figma', 'Storybook'] }),
  job({ external_id: 'varonis', title: 'Software Engineer - O365', company: 'Varonis', fit: 'not_suitable', years: 4, score: 45, unspecified: ['C#'] }),
  job({ external_id: 'applied', title: 'Full-Stack Developer (Frontend Oriented)', company: 'Applied Materials', fit: 'not_suitable', seniority: 'senior', years: 5, score: 36, preferred: ['Kubernetes'] }),
  job({ external_id: 'siemens', title: 'C++ Software Engineer with Qt Expertise', company: 'Siemens EDA', fit: 'not_suitable', seniority: 'senior', years: 5, score: 35, required: ['QT'], experienceGaps: [{ type: 'years', minimum: 5 }] }),
];

const single = buildWeeklyPlan(cloudShape);
assert.deepStrictEqual(single.relevant_jobs.map((item) => item.company), ['NetApp']);
assert.strictEqual(single.relevant_jobs[0].source, null);
assert.deepStrictEqual(single.excluded_jobs.map((item) => item.reason), ['minimum_years_at_least_3', 'senior_role', 'senior_role']);
assert.strictEqual(single.recurrence_available, false);
assert.deepStrictEqual(single.missions.map((mission) => mission.skill), ['Figma', 'React', 'Storybook']);
assert.ok(single.missions.every((mission) => mission.repeated === false));
assert.ok(!JSON.stringify(single.missions).includes('Kubernetes'));
assert.ok(!JSON.stringify(single.missions).includes('QT'));
assert.ok(!JSON.stringify(single.missions).includes('C#'));
assert.deepStrictEqual(single.deferred_gaps, ['TypeScript']);

const repeated = buildWeeklyPlan([
  cloudShape[0],
  job({ external_id: 'junior-api', title: 'Junior Backend Developer', company: 'Example', fit: 'potentially_suitable', years: 1, score: 60, required: ['TypeScript'], unspecified: ['PostgreSQL'] }),
  cloudShape[2],
]);
assert.strictEqual(repeated.recurrence_available, true);
assert.deepStrictEqual(repeated.missions.map((mission) => mission.skill), ['TypeScript']);
assert.strictEqual(repeated.missions[0].job_count, 2);
assert.strictEqual(repeated.missions[0].repeated, true);
assert.ok(repeated.seen_once.includes('React'));
assert.ok(!repeated.missions.some((mission) => mission.skill === 'Kubernetes'));

const withSource = buildWeeklyPlan([{ ...cloudShape[0], source: 'jsearch' }]);
assert.strictEqual(withSource.relevant_jobs[0].source, 'jsearch');
assert.strictEqual(withSource.relevant_jobs[0].external_id, 'netapp');

const noRelevant = buildWeeklyPlan([cloudShape[1], cloudShape[2], cloudShape[3]]);
assert.deepStrictEqual(noRelevant.missions, []);
assert.deepStrictEqual(noRelevant.relevant_jobs, []);

const unverified = buildWeeklyPlan([
  job({ external_id: 'open', title: 'Junior Python Developer', company: 'Example', fit: 'suitable', years: 0, score: null, required: ['FastAPI'] }),
]);
assert.strictEqual(unverified.excluded_jobs[0].reason, 'no_personal_score');
assert.deepStrictEqual(unverified.missions, []);

const empty = buildWeeklyPlan([]);
assert.deepStrictEqual(empty.missions, []);
assert.strictEqual(empty.practice_task, null);
assert.strictEqual(empty.learning_time_budget.practice_tasks, 1);
assert.strictEqual(empty.learning_time_budget.hours, null);
assert.strictEqual(empty.career_roi.acceptance_probability, false);

const few = buildWeeklyPlan([{ ...cloudShape[0], source: 'jsearch' }], { targetRoles: ['Junior Software Developer', 'Backend Developer'] });
assert.strictEqual(few.relevant_jobs.length, 1);
assert.strictEqual(few.missions.length, 3);
assert.deepStrictEqual(few.practice_task.skills, ['Figma', 'React', 'Storybook']);
assert.ok(few.practice_task.measurable_goal_he.includes('Figma'));
assert.ok(few.missions.every((mission) => mission.career_roi.acceptance_probability === false));
assert.ok(few.missions.every((mission) => mission.learning_sources.every((source) => source.kind === 'job_posting' && !source.url)));

const outside = buildWeeklyPlan([
  job({ external_id: 'admin', title: 'Office Administrator', company: 'Example', fit: 'suitable', years: 0, score: 40, required: ['Excel'] }),
], { targetRoles: ['Backend Developer'] });
assert.strictEqual(outside.relevant_jobs.length, 0);
assert.strictEqual(outside.excluded_jobs[0].reason, 'outside_target_roles');
assert.strictEqual(outside.practice_task, null);

const stale = selectLatestMatch({
  source: 'jsearch',
  external_id: 'netapp',
  title: 'Junior UI Engineer',
  company: 'NetApp',
  descriptions: [
    {
      id: 'old',
      first_seen_at: '2026-11-01T00:00:00Z',
      analyses: [{
        id: 'old-analysis',
        created_at: '2026-11-02T00:00:00Z',
        link_status: 'matched',
        analysis: { schema_version: '2', marker: 'old' },
        scores: [{
          created_at: '2026-11-02T00:00:00Z',
          general_fit_quote_verified: true,
          personal_match: { score: 10, missing_required_skills: ['OldSkill'], missing_unspecified_skills: [], missing_preferred_skills: [] },
          general_early_career_fit: { value: 'suitable' },
        }],
      }],
    },
    {
      id: 'new',
      first_seen_at: '2026-12-03T00:00:00Z',
      analyses: [{
        id: 'new-analysis',
        created_at: '2026-12-03T00:00:00Z',
        link_status: 'matched',
        analysis: { schema_version: '2', marker: 'new' },
        scores: [],
      }],
    },
  ],
});
assert.strictEqual(stale.link_status, 'latest_description_without_score');
assert.strictEqual(stale.personal_match, null);
assert.ok(!JSON.stringify(stale).includes('OldSkill'));

const saved = buildWeeklySavePayload({ ...few, window: { start: '2026-11-28', end: '2026-12-05' } });
const savedLater = buildWeeklySavePayload({ ...few, window: { start: '2026-11-29', end: '2026-12-06' } });
assert.strictEqual(saved.payload.learning_plan.plan_sha256, savedLater.payload.learning_plan.plan_sha256);
assert.ok(!JSON.stringify(saved.payload.learning_plan).includes('2026-11-28'));
const store = emptyStore();
applyPersistence(store, {
  jobs: [{ source: 'jsearch', external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp', description: 'A posting.', description_sha256: 'abc' }],
  results: [],
  learning_plan: null,
});
const firstPlan = applyPersistence(store, saved.payload);
assert.strictEqual(firstPlan.plans_inserted, 1);
assert.strictEqual(firstPlan.plan_links_inserted, 1);
const secondPlan = applyPersistence(store, saved.payload);
assert.strictEqual(secondPlan.plans_inserted, 0);
assert.strictEqual(secondPlan.plans_existing, 1);
assert.strictEqual(secondPlan.plan_links_inserted, 0);

const allowedUrls = new Set([
  'https://react.dev/learn',
  'https://www.typescriptlang.org/docs/',
  'https://help.figma.com/hc/en-us/categories/360002042553-Get-started',
  'https://docs.github.com/en/copilot/get-started/quickstart-for-using-github-copilot-on-github-com',
  'https://storybook.js.org/docs',
]);
assert.strictEqual(few.learning_time_budget.hours, null);
assert.strictEqual(few.learning_time_budget.hours_source, 'not_set');
assert.strictEqual(few.career_roi.budget_filter, 'not_applied');
assert.strictEqual(few.practice_task.fits_budget, null);
assert.strictEqual(few.practice_task.measured, false);
assert.strictEqual(few.practice_task.estimated_hours, 3);
assert.strictEqual(few.practice_task.included_in_learning_hours, true);
assert.strictEqual(few.learning_time_budget.scheduled_hours, null);
assert.ok(few.practice_task.success_criteria_he.includes('Auto Layout'));
assert.ok(few.practice_task.success_criteria_he.includes('פתיחה מחדש'));
assert.ok(few.practice_task.steps_he.length >= 3);
assert.ok(few.practice_task.output_he);
assert.ok(few.practice_task.success_criteria_he);
assert.ok(!few.practice_task.measurable_goal_he.includes('להריץ את השינוי'));
assert.ok(few.missions.every((mission) => mission.career_roi.score === mission.job_count * 10 + mission.career_roi.requirement_weight));
assert.ok(few.missions.every((mission) => mission.career_roi.evidence === 'no_profile_evidence' && mission.career_roi.effort_measured === false));
assert.ok(few.missions.every((mission) => (mission.resources || []).every((resource) => allowedUrls.has(resource.url) && resource.verified === true)));
assert.deepStrictEqual(few.learning_time_budget.not_scheduled.map((item) => item.skill + ':' + item.reason), ['TypeScript:mission_limit']);

const tight = buildWeeklyPlan(cloudShape, { weeklyHours: 5 });
assert.deepStrictEqual(tight.missions.map((mission) => mission.skill), ['Figma']);
assert.strictEqual(tight.learning_time_budget.hours, 5);
assert.strictEqual(tight.practice_task.estimated_hours, 3);
assert.strictEqual(tight.practice_task.fits_budget, true);
assert.ok(tight.learning_time_budget.not_scheduled.some((item) => item.skill === 'React' && item.reason === 'over_budget'));
assert.deepStrictEqual(tight.deferred_gaps, []);
assert.strictEqual(tight.learning_time_budget.scheduled_hours, 3);
assert.strictEqual(tight.practice_task.estimated_hours + tight.learning_time_budget.scheduled_hours, 6);

const tooSmall = buildWeeklyPlan(cloudShape, { weeklyHours: 2 });
assert.deepStrictEqual(tooSmall.missions, []);
assert.strictEqual(tooSmall.practice_task, null);
assert.strictEqual(tooSmall.learning_time_budget.hours, 2);
assert.ok(tooSmall.learning_time_budget.not_scheduled.every((item) => item.reason === 'over_budget'));

const unset = buildWeeklyPlan(cloudShape, { weeklyHours: null });
assert.strictEqual(unset.learning_time_budget.hours, null);
assert.deepStrictEqual(unset.missions.map((mission) => mission.skill), ['Figma', 'React', 'Storybook']);

const unknown = buildWeeklyPlan([
  job({ external_id: 'sheet', title: 'Junior Backend Developer', company: 'Example', fit: 'suitable', years: 0, score: 50, unspecified: ['Excel'] }),
], { weeklyHours: 10 });
assert.deepStrictEqual(unknown.missions, []);
assert.strictEqual(unknown.learning_time_budget.not_scheduled[0].reason, 'no_time_estimate');
assert.strictEqual(unknown.learning_time_budget.not_scheduled[0].estimate_hours, null);

const unknownOpen = buildWeeklyPlan([
  job({ external_id: 'sheet', title: 'Junior Backend Developer', company: 'Example', fit: 'suitable', years: 0, score: 50, unspecified: ['Excel'] }),
]);
assert.deepStrictEqual(unknownOpen.missions.map((mission) => mission.skill), ['Excel']);
assert.deepStrictEqual(unknownOpen.missions[0].resources, []);
assert.strictEqual(unknownOpen.missions[0].resource_status, 'none_verified');
assert.ok(!JSON.stringify(unknownOpen.missions[0]).includes('http'));
assert.strictEqual(unknownOpen.missions[0].effort.hours, null);
assert.ok(unknownOpen.practice_task.success_criteria_he.includes('אין כאן טענה'));

const roomy = buildWeeklyPlan(cloudShape, { weeklyHours: 20 });
assert.deepStrictEqual(roomy.missions.map((mission) => mission.skill), ['Figma', 'Storybook', 'React']);
assert.ok(roomy.learning_time_budget.not_scheduled.some((item) => item.skill === 'TypeScript' && item.reason === 'mission_limit'));

const liveShape = [
  job({ external_id: 'netapp', title: 'Junior UI Engineer', company: 'NetApp', fit: 'suitable', seniority: 'junior', years: 0, score: 68, unspecified: ['TypeScript', 'React', 'Figma', 'Storybook', 'GitHub Copilot'] }),
];
const five = buildWeeklyPlan(liveShape, { weeklyHours: 5 });
assert.deepStrictEqual(five.missions.map((mission) => mission.skill), ['GitHub Copilot', 'Figma']);
assert.strictEqual(five.learning_time_budget.scheduled_hours, 5);
assert.strictEqual(five.practice_task.estimated_hours, 2);
assert.ok(five.missions.every((mission) => mission.career_roi.demand_score === 12 && mission.career_roi.acceptance_probability === false));

const twoHours = buildWeeklyPlan(liveShape, { weeklyHours: 2 });
assert.deepStrictEqual(twoHours.missions.map((mission) => mission.skill), ['GitHub Copilot']);
assert.strictEqual(twoHours.learning_time_budget.scheduled_hours, 2);

const tenHours = buildWeeklyPlan(liveShape, { weeklyHours: 10 });
assert.deepStrictEqual(tenHours.missions.map((mission) => mission.skill), ['GitHub Copilot', 'Figma', 'Storybook']);
assert.strictEqual(tenHours.learning_time_budget.scheduled_hours, 8);

const noBudgetLive = buildWeeklyPlan(liveShape);
assert.deepStrictEqual(noBudgetLive.missions.map((mission) => mission.skill), ['Figma', 'GitHub Copilot', 'React']);

const skipHigh = buildWeeklyPlan([
  job({ external_id: 'one', title: 'Junior Backend Developer', company: 'Example', fit: 'suitable', years: 0, score: 50, required: ['React'], unspecified: ['GitHub Copilot'] }),
], { weeklyHours: 3 });
assert.deepStrictEqual(skipHigh.missions.map((mission) => mission.skill), ['GitHub Copilot']);
assert.ok(skipHigh.learning_time_budget.not_scheduled.some((item) => item.skill === 'React' && item.reason === 'over_budget'));
assert.strictEqual(skipHigh.missions[0].career_roi.demand_score, 12);

const afterPractice = buildWeeklyPlan(cloudShape, { completedSkills: ['Figma'] });
assert.deepStrictEqual(afterPractice.missions.map((mission) => mission.skill), ['React', 'Storybook', 'TypeScript']);
assert.strictEqual(afterPractice.missions[0].career_roi.score, 12);
assert.ok(afterPractice.learning_time_budget.not_scheduled.some((item) => item.skill === 'Figma' && item.reason === 'practice_already_completed'));

const fractional = buildWeeklyPlan(cloudShape, { weeklyHours: 5.5 });
assert.strictEqual(fractional.learning_time_budget.hours, null);
const tooLarge = buildWeeklyPlan(cloudShape, { weeklyHours: 41 });
assert.strictEqual(tooLarge.learning_time_budget.hours, null);

const noJobs = buildWeeklyPlan([cloudShape[1], cloudShape[2], cloudShape[3]], { weeklyHours: 8 });
assert.deepStrictEqual(noJobs.missions, []);
assert.strictEqual(noJobs.practice_task, null);
assert.strictEqual(noJobs.relevant_jobs.length, 0);

console.log(JSON.stringify({
  single_missions: single.missions.map((mission) => mission.skill),
  repeated_missions: repeated.missions.map((mission) => mission.skill),
  excluded: single.excluded_jobs,
}, null, 2));
console.log('weekly plan tests passed');
