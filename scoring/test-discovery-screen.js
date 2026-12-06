const assert = require('assert');
const {
  searchQuery,
  publishedAt,
  rejectReason,
  classifyRequestError,
  classifyAnalysisError,
} = require('./discovery-screen');

const now = Date.parse('2026-12-06T06:00:00.000Z');
const description = 'A'.repeat(200);

function job(overrides) {
  return {
    source: 'jsearch',
    external_id: 'job-1',
    title: 'Backend Developer',
    apply_url: 'https://example.com/jobs/1',
    description,
    posted_at: '2026-11-20T00:00:00.000Z',
    ...overrides,
  };
}

assert.strictEqual(rejectReason(job(), now), null);
assert.strictEqual(rejectReason(job({ title: 'Software Developer' }), now), null);
assert.strictEqual(rejectReason(job({ title: 'Python Developer' }), now), null);
assert.strictEqual(rejectReason(job({ posted_at: null }), now), null);
assert.strictEqual(rejectReason(job({ posted_at: '' }), now), null);
assert.strictEqual(rejectReason(job({ posted_at: 'not-a-date' }), now), null);
assert.strictEqual(publishedAt(null), null);
assert.strictEqual(publishedAt('not-a-date'), null);
assert.strictEqual(publishedAt('2026-11-20T00:00:00.000Z'), '2026-11-20T00:00:00.000Z');

assert.strictEqual(rejectReason(job({ title: 'Senior Backend Developer' }), now), 'senior_title');
assert.strictEqual(rejectReason(job({ title: 'Sr. Python Developer' }), now), 'senior_title');
assert.strictEqual(rejectReason(job({ title: 'Staff Engineer' }), now), 'senior_title');
assert.strictEqual(rejectReason(job({ title: 'Engineering Lead' }), now), 'senior_title');
assert.strictEqual(rejectReason(job({ title: 'Head of Engineering' }), now), 'senior_title');
assert.strictEqual(rejectReason(job({ title: 'Junior Backend Developer' }), now), null);

assert.strictEqual(rejectReason(job({ apply_url: '' }), now), 'missing_apply_link');
assert.strictEqual(rejectReason(job({ apply_url: 'http://example.com/jobs/1' }), now), 'missing_apply_link');
assert.strictEqual(rejectReason(job({ description: 'short' }), now), 'description_too_short');
assert.strictEqual(rejectReason(job({ external_id: '' }), now), 'missing_identity');
assert.strictEqual(rejectReason(job({ posted_at: '2026-10-01T00:00:00.000Z' }), now), 'older_than_30_days');

assert.deepStrictEqual(searchQuery(7), {
  query: 'Junior Software Developer in Israel',
  query_label: 'junior',
});
assert.strictEqual(searchQuery(1).query_label, 'backend');
assert.strictEqual(searchQuery(4).query_label, 'ai_automation');
assert.strictEqual(searchQuery(6).query_label, 'remote');
assert.strictEqual(Object.keys(searchQuery(0)).includes('query'), true);

assert.strictEqual(classifyRequestError('429 Too Many Requests'), 'rate_limit');
assert.strictEqual(classifyRequestError('503 Service Unavailable'), 'server_error');
assert.strictEqual(classifyRequestError('request timed out'), 'timeout');
assert.strictEqual(classifyRequestError('empty response'), 'empty_response');
assert.strictEqual(classifyAnalysisError('Output parser failed: not valid JSON'), 'invalid_output');
assert.strictEqual(classifyAnalysisError('model returned FAIL'), 'invalid_output');
assert.strictEqual(classifyAnalysisError('something else'), 'analysis_failed');
assert.strictEqual(searchQuery(1, ['python']).query_label, 'python');
assert.strictEqual(rejectReason(job({ location: 'Haifa' }), now, { area: 'center' }), 'outside_area');
assert.strictEqual(rejectReason(job({ location: 'Tel Aviv' }), now, { area: 'center' }), null);
assert.strictEqual(rejectReason(job({ location: 'Haifa', is_remote: true }), now, { area: 'center' }), null);
assert.strictEqual(rejectReason(job({ location: 'Haifa' }), now, { area: 'israel' }), null);

console.log('discovery screen tests passed');
