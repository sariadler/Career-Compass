const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { attachOriginalJob, editDistance, linkAnalysis, resolveProfile, scorePersonalMatch, validateAnalysis } = require('./personal-match');

const root = path.join(__dirname, '..');
const run = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'analysis-run.json'), 'utf8'));
const profile = JSON.parse(fs.readFileSync(path.join(root, 'docs', 'PROFILE.json'), 'utf8'));

function analysis(overrides = {}) {
  return {
    schema_version: '2',
    job_ref: { external_id: 'job-1', source: 'manual', title: 'Python Developer' },
    seniority: { value: 'unknown', status: 'not_stated', evidence: null },
    years_of_experience: { minimum: null, maximum: null, status: 'not_stated', evidence: null },
    skills: [{ name: 'Python', priority: 'required', evidence: 'Python is required' }],
    education: { level: null, fields: [], equivalent_accepted: false, status: 'not_stated', evidence: null },
    early_career_fit: { value: 'unknown', status: 'not_stated', basis: 'job_text_only', evidence: null },
    ...overrides,
  };
}

function item(extra) {
  return {
    link_status: 'matched',
    external_id: 'job-1',
    source: 'manual',
    title: 'Python Developer',
    company: 'Example',
    apply_url: 'https://example.com/job',
    description: 'Python is required',
    analysis: analysis(),
    ...extra,
  };
}

const synthetic = {
  software_developer_employment: false,
  education: { credential: 'B.Sc.', field: 'Computer Science' },
  projects: [{ name: 'Example Project', skills: ['Python'] }],
  stated_skills: ['Python', 'Java'],
  professional_skills: [],
};

assert.deepStrictEqual(validateAnalysis(run[0].analysis), []);
assert.deepStrictEqual(validateAnalysis(run[1].analysis), []);
assert.deepStrictEqual(validateAnalysis(run[2].analysis), []);
assert.deepStrictEqual(validateAnalysis(run[3].analysis), []);

assert.strictEqual(run.filter((entry) => entry.link_status === 'matched').length, 3);
assert.strictEqual(run[3].link_status, 'unmatched');
assert.strictEqual(editDistance('aW5kZWVkOjY4YmE1MDg2ODA1ZDkwZjc', run[3].analysis.job_ref.external_id), 1);

const storedJobs = [
  { external_id: 'bGlua2VkaW46NDQ2NjUzOTMzOA', source: 'jsearch', title: 'C++ Software Engineer with Qt Expertise', company: 'Siemens', description: 'stored' },
  { external_id: 'aW5kZWVkOjZlNzM5ZjA1YTUxYjg2OGU', source: 'jsearch', title: 'Full-Stack Developer (Frontend Oriented)', company: 'Applied Materials', description: 'stored' },
  { external_id: 'bGlua2VkaW46NDQ3OTAxNjk0NQ', source: 'jsearch', title: 'Software Engineer - O365', company: 'Varonis', description: 'stored' },
  { external_id: 'aW5kZWVkOjY4YmE1MDg2ODA1ZDkwZjc', source: 'jsearch', title: 'Junior UI Engineer', company: 'NetApp', description: 'stored' },
];
const repaired = linkAnalysis(storedJobs, run[3].analysis);
assert.strictEqual(repaired.link_status, 'matched');
assert.strictEqual(repaired.external_id, 'aW5kZWVkOjY4YmE1MDg2ODA1ZDkwZjc');
assert.strictEqual(repaired.company, 'NetApp');
assert.ok(repaired.link_note);

const ambiguous = linkAnalysis(
  storedJobs.concat({ ...storedJobs[3], external_id: 'other-id', company: 'Other' }),
  run[3].analysis
);
assert.strictEqual(ambiguous.link_status, 'unmatched');

const original = attachOriginalJob(
  { source: 'jsearch', external_id: 'real-id', title: 'Junior UI Engineer', company: 'NetApp', description: 'original text' },
  { schema_version: '2', job_ref: { external_id: 'model-id', source: 'jsearch', title: 'Changed' } }
);
assert.strictEqual(original.external_id, 'real-id');
assert.strictEqual(original.description, 'original text');
assert.strictEqual(original.link_status, 'matched');
assert.strictEqual(attachOriginalJob(null, { schema_version: '2', job_ref: { external_id: 'model-id' } }).link_status, 'source_unpaired');

assert.strictEqual(scorePersonalMatch(run[3], profile).personal_match, null);
assert.strictEqual(scorePersonalMatch(run[3], profile).personal_match_reason, 'unmatched');
assert.strictEqual(scorePersonalMatch({ link_status: 'conflict', analysis: run[0].analysis }, profile).personal_match_reason, 'conflict');
assert.strictEqual(scorePersonalMatch({ link_status: 'analysis_failed' }, profile).personal_match_reason, 'analysis_failed');
assert.strictEqual(scorePersonalMatch(item(), null).personal_match_reason, 'profile_not_loaded');
assert.strictEqual(scorePersonalMatch(item({ description: 'no quote here' }), synthetic).personal_match_reason, 'evidence_not_in_description');

const oneYear = scorePersonalMatch(item({
  description: 'Python is required. 1+ years of experience.',
  analysis: analysis({
    years_of_experience: { minimum: 1, maximum: null, status: 'stated', evidence: '1+ years of experience' },
    early_career_fit: { value: 'potentially_suitable', status: 'stated', basis: 'job_text_only', evidence: '1+ years of experience' },
  }),
}), synthetic);
assert.notStrictEqual(oneYear.personal_match, null);
assert.strictEqual(oneYear.personal_match.rejected, false);
assert.strictEqual(oneYear.personal_match.components.experience.rule, 'one_or_two_years_not_rejected');
assert.strictEqual(oneYear.personal_match.components.experience.points, 10);
assert.strictEqual(oneYear.general_early_career_fit.value, 'potentially_suitable');
assert.notStrictEqual(oneYear.personal_match.score, oneYear.general_early_career_fit.value);

const zeroYears = scorePersonalMatch(item({
  description: 'Python is required. 0 years of professional experience.',
  analysis: analysis({
    years_of_experience: { minimum: 0, maximum: 2, status: 'stated', evidence: '0 years of professional experience' },
    early_career_fit: { value: 'suitable', status: 'stated', basis: 'job_text_only', evidence: '0 years of professional experience' },
  }),
}), synthetic);
assert.strictEqual(zeroYears.personal_match.components.experience.points, 20);
const pythonMatch = scorePersonalMatch(item(), synthetic);
assert.ok(pythonMatch.personal_match.matched_skills.some((skill) => skill.name === 'Python' && skill.evidence_kind === 'project'));
const duplicatedProjects = scorePersonalMatch(item(), {
  ...synthetic,
  projects: [
    { name: 'Cloud News Aggregator', skills: ['Python'] },
    { name: 'cloud-news-aggregator', skills: ['Python'] },
  ],
});
assert.strictEqual(duplicatedProjects.personal_match.score, pythonMatch.personal_match.score);
assert.ok(duplicatedProjects.personal_match.matched_skills.every((skill) => skill.evidence_kind !== 'professional'));

const descriptions = {};
for (let index = 1; index <= 10; index += 1) {
  const file = `C:/Users/ASUS/AppData/Local/Temp/cc-job-${index}.txt`;
  if (fs.existsSync(file)) descriptions[index] = fs.readFileSync(file, 'utf8');
}
assert.ok(descriptions[4] && descriptions[5] && descriptions[6] && descriptions[7]);

function withDescription(entry, text) {
  return { ...entry, description: text };
}

const siemens = scorePersonalMatch(withDescription(run[0], descriptions[4]), profile);
const applied = scorePersonalMatch(withDescription(run[1], descriptions[7]), profile);
const varonis = scorePersonalMatch(withDescription(run[2], descriptions[6]), profile);
const netapp = scorePersonalMatch(withDescription(repaired, descriptions[5]), profile);

assert.strictEqual(siemens.personal_match_reason, null);
assert.strictEqual(applied.personal_match_reason, null);
assert.strictEqual(varonis.personal_match, null);
assert.strictEqual(varonis.personal_match_reason, 'evidence_not_in_description');
assert.ok(varonis.quote_failures.includes('years_of_experience'));
assert.strictEqual(varonis.general_fit_quote_verified, false);
assert.strictEqual(netapp.personal_match_reason, null);
assert.strictEqual(netapp.personal_match.components.experience.rule, 'zero_professional_years_allowed');
assert.strictEqual(netapp.personal_match.experience_gaps.length, 0);
assert.ok(netapp.personal_match.matched_skills.some((skill) => skill.name === 'JavaScript' && skill.evidence_kind === 'project'));
assert.ok(netapp.personal_match.missing_unspecified_skills.includes('React'));
assert.ok(siemens.personal_match.missing_required_skills.includes('QT'));
assert.ok(siemens.personal_match.experience_gaps.some((gap) => gap.minimum === 5));
assert.strictEqual(siemens.general_early_career_fit.value, 'not_suitable');
assert.strictEqual(siemens.personal_match.separate_from_general_fit, true);
assert.strictEqual(applied.personal_match.components.education.correction !== null, true);
assert.deepStrictEqual(scorePersonalMatch(withDescription(run[0], descriptions[4]), profile), siemens);

const flatProfileItem = [{ json: profile }][0].json;
assert.strictEqual(resolveProfile(flatProfileItem), profile);
assert.strictEqual(resolveProfile({ profile }).education.field, 'Computer Science');
assert.strictEqual(resolveProfile({ profile: null }), null);
const siemensFromN8nItem = scorePersonalMatch(withDescription(run[0], descriptions[4]), flatProfileItem);
assert.strictEqual(siemensFromN8nItem.personal_match_reason, null);
assert.strictEqual(siemensFromN8nItem.general_fit_quote_verified, true);
assert.strictEqual(siemensFromN8nItem.personal_match.score, 35);
assert.deepStrictEqual(siemensFromN8nItem.requirements_not_extracted, ['Desktop applications', 'PCB', 'English communication']);
assert.strictEqual(scorePersonalMatch(withDescription(run[0], descriptions[4]), { profile }).personal_match.score, 35);

const appliedNames = applied.analysis.skills.map((skill) => skill.name.toLowerCase());
assert.strictEqual(new Set(appliedNames).size, appliedNames.length);
assert.ok(run[1].analysis.skills.length > applied.analysis.skills.length);
assert.strictEqual(applied.personal_match.score, 35);
assert.strictEqual(applied.general_fit_quote_verified, true);
assert.ok(applied.requirements_not_extracted.includes('Hebrew communication'));
assert.ok(applied.requirements_not_extracted.includes('English communication'));
assert.ok(varonis.requirements_not_extracted.includes('Python'));
assert.strictEqual(netapp.general_fit_quote_verified, true);

const summary = [siemens, applied, varonis, netapp].map((result) => ({
  title: result.title,
  link_status: result.link_status,
  reason: result.personal_match_reason,
  score: result.personal_match ? result.personal_match.score : null,
  fit: result.general_early_career_fit ? result.general_early_career_fit.value : null,
  failures: result.quote_failures,
  experience: result.personal_match ? result.personal_match.components.experience : null,
  education: result.personal_match ? result.personal_match.components.education : null,
  skills: result.personal_match ? result.personal_match.components.skills : null,
  missing_required: result.personal_match ? result.personal_match.missing_required_skills : null,
  missing_preferred: result.personal_match ? result.personal_match.missing_preferred_skills : null,
  missing_unspecified: result.personal_match ? result.personal_match.missing_unspecified_skills : null,
  matched: result.personal_match ? result.personal_match.matched_skills.map((skill) => `${skill.name}:${skill.evidence_kind}`) : null,
}));
console.log(JSON.stringify(summary, null, 2));
console.log('tests passed');
