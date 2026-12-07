const assert = require('assert');
const { validateLearningRequest } = require('../dashboard/server/validate-learning.cjs');

assert.deepStrictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: null }), { action: 'set_hours', hoursText: 'null' });
assert.deepStrictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: 5 }), { action: 'set_hours', hoursText: '5' });
assert.deepStrictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: 0 }), { action: 'set_hours', hoursText: '0' });
assert.strictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: 5.5 }).error, 'invalid_hours');
assert.strictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: -1 }).error, 'invalid_hours');
assert.strictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: 41 }).error, 'invalid_hours');
assert.strictEqual(validateLearningRequest({ action: 'set_hours', weekly_hours: '5' }).error, 'invalid_hours');
assert.strictEqual(validateLearningRequest({ action: 'set_progress', plan_sha256: 'abc', completed: true }).error, 'invalid_plan');
assert.strictEqual(validateLearningRequest({ action: 'set_progress', plan_sha256: 'a'.repeat(64), completed: 'yes' }).error, 'invalid_completed');
assert.strictEqual(validateLearningRequest({ action: 'drop table' }).error, 'invalid_action');
assert.strictEqual(validateLearningRequest(null).error, 'invalid_body');
assert.strictEqual(validateLearningRequest({ action: 'refresh_plan' }).action, 'refresh_plan');
assert.deepStrictEqual(validateLearningRequest({ action: 'set_report_email', destination_email: '' }), { action: 'set_report_email', emailText: 'null' });
assert.deepStrictEqual(validateLearningRequest({ action: 'set_report_email', destination_email: 'person@example.com' }), { action: 'set_report_email', emailText: 'person@example.com' });
assert.strictEqual(validateLearningRequest({ action: 'set_report_email', destination_email: 'bad' }).error, 'invalid_email');
assert.strictEqual(validateLearningRequest({ action: 'report_facts' }).action, 'report_facts');
const skillRequest = validateLearningRequest({
  action: 'set_skill',
  plan_sha256: 'a'.repeat(64),
  skill: 'TypeScript',
  status: 'in_progress',
  activity: 'practice',
  learned_he: 'טיפוסים',
  url: 'https://www.typescriptlang.org/docs/',
});
assert.strictEqual(skillRequest.action, 'set_skill');
assert.strictEqual(skillRequest.patch.status, 'in_progress');
assert.strictEqual(validateLearningRequest({ action: 'set_skill', plan_sha256: 'a'.repeat(64), skill: 'TypeScript', status: 'done' }).error, 'invalid_status');
assert.strictEqual(validateLearningRequest({ action: 'set_skill', plan_sha256: 'a'.repeat(64), skill: 'TypeScript', status: 'completed', activity: 'employment' }).error, 'invalid_activity');
assert.strictEqual(validateLearningRequest({ action: 'set_skill', plan_sha256: 'a'.repeat(64), skill: 'TypeScript', status: 'completed', url: 'http://example.com' }).error, 'invalid_url');
assert.strictEqual(validateLearningRequest({ action: 'cv_draft', skill: 'TypeScript', status: 'completed' }).error, 'not_enough');
assert.strictEqual(validateLearningRequest({ action: 'cv_draft', skill: 'TypeScript', status: 'in_progress', learned_he: 'טיפוסים' }).error, 'invalid_status');
const draftRequest = validateLearningRequest({ action: 'cv_draft', skill: 'TypeScript', status: 'completed', learned_he: 'טיפוסים בקובץ קיים' });
assert.strictEqual(draftRequest.action, 'cv_draft');
assert.strictEqual(draftRequest.patch.learned_he, 'טיפוסים בקובץ קיים');

console.log('learning input tests passed');
