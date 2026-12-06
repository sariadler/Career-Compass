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

console.log('learning input tests passed');
