const assert = require('assert');
const { buildWeeklyPlan } = require('./weekly-plan');
const { renderWeeklyReport } = require('./weekly-report');

async function main() {
const {
  transitionSkill,
  mergeHistory,
  cvRecommendation,
  reviewModelText,
  reviewResumeDraft,
  proposeProfileAddition,
} = await import('./learning-growth.js');

const now = '2026-12-07T12:00:00.000Z';
const started = transitionSkill(null, { skill: 'TypeScript', status: 'in_progress', activity: 'study' }, now);
assert.strictEqual(started.entry.status, 'in_progress');
assert.strictEqual(started.entry.started_at, now);
assert.strictEqual(started.entry.completed_at, null);

const done = transitionSkill(started.entry, {
  skill: 'TypeScript',
  status: 'completed',
  activity: 'practice',
  practiced_he: 'הוספתי טיפוס אחד בפרויקט הקיים',
}, '2026-12-07T15:00:00.000Z');
assert.strictEqual(done.entry.started_at, now);
assert.strictEqual(done.entry.completed_at, '2026-12-07T15:00:00.000Z');
assert.strictEqual(done.entry.profile_added_at, null);

const marked = { ...done.entry, profile_added_at: '2026-12-07T16:00:00.000Z' };
const undone = transitionSkill(marked, { skill: 'TypeScript', status: 'in_progress', activity: 'practice' }, '2026-12-07T17:00:00.000Z');
assert.strictEqual(undone.entry.completed_at, null);
assert.strictEqual(undone.entry.profile_added_at, '2026-12-07T16:00:00.000Z');
assert.strictEqual(transitionSkill(done.entry, { skill: 'TypeScript', status: 'completed', url: 'http://example.com' }).error, 'invalid_url');
assert.strictEqual(transitionSkill(null, { skill: 'TypeScript', status: 'completed', activity: 'employment' }).error, 'invalid_activity');

const history = mergeHistory([
  {
    plan_sha256: 'old',
    created_at: '2026-11-30T00:00:00.000Z',
    practice_completed_at: '2026-11-30T01:00:00.000Z',
    practice_skill: 'React',
    practice_goal: 'מסך אחד',
    skill_log: { react: { skill: 'React', status: 'completed', updated_at: '2026-11-30T01:00:00.000Z', completed_at: '2026-11-30T01:00:00.000Z' } },
  },
  {
    plan_sha256: 'new',
    created_at: '2026-12-07T00:00:00.000Z',
    practice_completed_at: null,
    skill_log: {},
  },
]);
assert.strictEqual(history.skills.length, 1);
assert.strictEqual(history.skills[0].skill, 'React');
assert.strictEqual(history.practices[0].skill, 'React');

const thin = cvRecommendation({ skill: 'TypeScript', status: 'completed', activity: 'practice' });
assert.strictEqual(thin.enough, false);
assert.strictEqual(thin.model, null);
const grounded = cvRecommendation(done.entry);
assert.strictEqual(grounded.enough, true);
assert.strictEqual(grounded.model, null);
assert.ok(grounded.text_he.includes('טיפוס אחד'));
assert.strictEqual(grounded.text_he.includes('Kubernetes'), false);
const review = reviewModelText(done.entry, 'Reduced API latency by 40% with Kubernetes.');
assert.strictEqual(review.ok, false);
assert.strictEqual(review.reason, 'invented');
assert.ok(review.extra.includes('40%'));
assert.ok(review.extra.some((token) => token.toLowerCase().includes('kubernetes')));

const profile = {
  software_developer_employment: false,
  professional_skills: [{ name: 'JavaScript', source: 'profile' }],
  stated_skills: [],
  projects: [{ name: 'קיים', skills: ['JavaScript'], evidence: 'עדות קיימת' }],
  skill_evidence: [],
};
const added = proposeProfileAddition(profile, done.entry);
assert.strictEqual(added.enough, true);
assert.strictEqual(added.body.software_developer_employment, false);
assert.deepStrictEqual(added.body.professional_skills, profile.professional_skills);
assert.deepStrictEqual(added.body.stated_skills, ['TypeScript']);
assert.strictEqual(added.body.skill_evidence[0].evidence_kind, 'stated_skill');
assert.notStrictEqual(added.body.projects[0].evidence, undefined);
const again = proposeProfileAddition(added.body, done.entry);
assert.strictEqual(again.duplicate, true);
assert.strictEqual(again.body, undefined);

function job(skills) {
  return {
    link_status: 'matched',
    external_id: 'example',
    title: 'Junior Software Developer',
    company: 'Example',
    general_early_career_fit: { value: 'suitable', status: 'stated', basis: 'job_text_only', evidence: 'quoted' },
    analysis: {
      seniority: { value: 'junior', status: 'stated', evidence: 'quoted' },
      years_of_experience: { minimum: 0, maximum: null, status: 'stated', evidence: 'quoted' },
    },
    personal_match: {
      score: 50,
      missing_required_skills: [],
      missing_preferred_skills: [],
      missing_unspecified_skills: skills,
    },
  };
}

const openFirst = buildWeeklyPlan([job(['TypeScript', 'React'])], {
  skillStatuses: [{ skill: 'TypeScript', status: 'completed' }, { skill: 'React', status: 'in_progress' }],
});
assert.strictEqual(openFirst.missions[0].skill, 'React');
assert.ok(openFirst.missions.some((mission) => mission.skill === 'TypeScript'));
const onlyDone = buildWeeklyPlan([job(['TypeScript'])], {
  skillStatuses: [{ skill: 'TypeScript', status: 'completed' }],
});
assert.strictEqual(onlyDone.missions[0].skill, 'TypeScript');
assert.strictEqual(onlyDone.missions[0].practice_completed_before, true);

const plain = renderWeeklyReport({ counts: {}, top_jobs: [], demanded_skills: [], missions: [], practice: null, progress: {}, budget: {}, period: {} });
assert.strictEqual(plain.html.includes('הדרך שעברת'), false);
const emptyGrowth = renderWeeklyReport({
  counts: {},
  top_jobs: [],
  demanded_skills: [],
  missions: [],
  practice: null,
  progress: {},
  budget: {},
  period: {},
  growth: { learned: [], practices: [], profile_suggestions: [] },
});
assert.strictEqual(emptyGrowth.html.includes('הדרך שעברת'), false);
const resumeDraft = reviewResumeDraft(
  { skill: 'React', learned_he: 'הוספתי שימוש אחד בקובץ קיים', practiced_he: '', project_name: '', output_he: '', url: '' },
  { enough: true, english_line: 'Practiced adding one React interaction in an existing file.', explanation_he: 'השורה מתרגמת את מה שנכתב על React.' },
);
assert.strictEqual(resumeDraft.ok, true);
const invented = reviewResumeDraft(
  { skill: 'React', learned_he: 'הוספתי שימוש אחד', practiced_he: '', project_name: '', output_he: '', url: '' },
  { enough: true, english_line: 'Reduced API latency by 40% with Kubernetes.', explanation_he: 'שיפור של שנתיים.' },
);
assert.strictEqual(invented.ok, false);
const grown = renderWeeklyReport({
  counts: {},
  top_jobs: [],
  demanded_skills: [],
  missions: [],
  practice: null,
  progress: {},
  budget: {},
  period: { start_label: '1.12.2026', end_label: '7.12.2026' },
  growth: { learned: [{ skill: 'TypeScript' }], practices: [], profile_suggestions: [] },
});
assert.ok(grown.html.includes('הדרך שעברת'));
assert.ok(grown.html.includes('TypeScript'));
assert.ok(grown.html.includes('dir="rtl"'));
assert.strictEqual(grown.html.includes('Kubernetes'), false);

console.log('learning growth tests passed');
}

main();
