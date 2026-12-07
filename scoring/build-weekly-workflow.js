const fs = require('fs');
const path = require('path');

const weeklySource = fs
  .readFileSync(path.join(__dirname, 'weekly-plan.js'), 'utf8')
  .replace(/\r?\nmodule\.exports = \{[\s\S]*?\};?\s*$/, '\n');
const persistence = fs.readFileSync(path.join(__dirname, 'persistence.js'), 'utf8');
const shaStart = persistence.indexOf('function stable(');
const shaEnd = persistence.indexOf('function jobKey(');
const saveStart = persistence.indexOf('function buildWeeklySavePayload(');
const saveEnd = persistence.indexOf('function jobRecord(');
if (shaStart < 0 || shaEnd < 0 || saveStart < 0 || saveEnd < 0) throw new Error('weekly save helpers were not found');
const nodeCode = `const crypto = require('crypto');\n\n${persistence.slice(shaStart, shaEnd)}${persistence.slice(saveStart, saveEnd)}${weeklySource}
const rolesItem = $('Target Roles').first().json;
const targetRoles = rolesItem.target_roles;
if (!Array.isArray(targetRoles) || targetRoles.length === 0) {
  return [];
}
let packet = $('Read Week Matches').first().json.result || $('Read Week Matches').first().json;
if (typeof packet === 'string') packet = JSON.parse(packet);
const jobs = [...(packet.jobs || [])].sort((left, right) => {
  const source = String(left.source || '').localeCompare(String(right.source || ''));
  if (source !== 0) return source;
  return String(left.external_id || '').localeCompare(String(right.external_id || ''));
});
let weeklyHours = null;
let completedSkills = [];
try {
  let context = $('Read Learning Context').first().json.result || $('Read Learning Context').first().json;
  if (typeof context === 'string') context = JSON.parse(context);
  if (context && Object.prototype.hasOwnProperty.call(context, 'weekly_hours')) weeklyHours = context.weekly_hours;
  if (context && Array.isArray(context.completed_skills)) completedSkills = context.completed_skills;
} catch (error) {
  weeklyHours = null;
  completedSkills = [];
}
const plan = buildWeeklyPlan(jobs, { targetRoles, weeklyHours, completedSkills });
const saved = buildWeeklySavePayload(plan);
return [{ json: { plan, payload: saved.payload, status: 'ready' } }];
`;

const workflow = {
  name: 'Career Compass | Weekly Learning',
  nodes: [
    {
      parameters: {},
      type: 'n8n-nodes-base.manualTrigger',
      typeVersion: 1,
      position: [0, 160],
      id: 'f1a0b001-6c21-4a10-9d11-0a1b2c3d4e01',
      name: 'When clicking ‘Execute workflow’',
    },
    {
      parameters: {
        mode: 'runOnceForAllItems',
        language: 'javaScript',
        jsCode: `// Paste target_roles from docs/PROFILE.json before Execute workflow.
// The list stays out of this file.
const target_roles = null;
return [{ json: { target_roles } }];
`,
      },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [240, 160],
      id: 'f1a0b002-6c21-4a10-9d11-0a1b2c3d4e02',
      name: 'Target Roles',
    },
    {
      parameters: { inputSource: 'passthrough' },
      type: 'n8n-nodes-base.executeWorkflowTrigger',
      typeVersion: 1.1,
      position: [0, 360],
      id: 'f1a0b006-6c21-4a10-9d11-0a1b2c3d4e06',
      name: 'Called From Preferences',
    },
    {
      parameters: {
        operation: 'executeQuery',
        query: "select public.week_match_rows(now() - interval '7 days') as result",
        options: {},
      },
      type: 'n8n-nodes-base.postgres',
      typeVersion: 2.5,
      position: [480, 160],
      id: 'f1a0b003-6c21-4a10-9d11-0a1b2c3d4e03',
      name: 'Read Week Matches',
    },
    {
      parameters: {
        operation: 'executeQuery',
        query: "select jsonb_build_object('weekly_hours', (select weekly_hours from public.learning_preferences where id = 1), 'completed_skills', coalesce((select jsonb_agg(distinct skill) from (select lower(btrim(p.plan #>> '{practice_task,skills,0}')) as skill from public.learning_progress pr join public.learning_plans p on p.id = pr.plan_id where pr.completed_at is not null union select lower(btrim(entry.value->>'skill')) as skill from public.learning_progress pr cross join lateral jsonb_each(coalesce(pr.skill_log, '{}'::jsonb)) entry where entry.value->>'status' = 'completed') done where coalesce(skill, '') <> ''), '[]'::jsonb)) as result",
        options: {},
      },
      type: 'n8n-nodes-base.postgres',
      typeVersion: 2.5,
      position: [720, 160],
      id: 'f1a0b007-6c21-4a10-9d11-0a1b2c3d4e07',
      name: 'Read Learning Context',
    },
    {
      parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: nodeCode },
      type: 'n8n-nodes-base.code',
      typeVersion: 2,
      position: [960, 160],
      id: 'f1a0b004-6c21-4a10-9d11-0a1b2c3d4e04',
      name: 'Build Weekly Plan',
    },
    {
      parameters: {
        operation: 'executeQuery',
        query: 'select public.save_career_batch($1::jsonb) as result',
        options: { queryReplacement: '={{ JSON.stringify($json.payload) }}' },
      },
      type: 'n8n-nodes-base.postgres',
      typeVersion: 2.5,
      position: [1200, 160],
      id: 'f1a0b005-6c21-4a10-9d11-0a1b2c3d4e05',
      name: 'Save Weekly Plan',
    },
  ],
  connections: {
    'When clicking ‘Execute workflow’': { main: [[{ node: 'Target Roles', type: 'main', index: 0 }]] },
    'Called From Preferences': { main: [[{ node: 'Target Roles', type: 'main', index: 0 }]] },
    'Target Roles': { main: [[{ node: 'Read Week Matches', type: 'main', index: 0 }]] },
    'Read Week Matches': { main: [[{ node: 'Read Learning Context', type: 'main', index: 0 }]] },
    'Read Learning Context': { main: [[{ node: 'Build Weekly Plan', type: 'main', index: 0 }]] },
    'Build Weekly Plan': { main: [[{ node: 'Save Weekly Plan', type: 'main', index: 0 }]] },
  },
  active: false,
  settings: { executionOrder: 'v1', binaryMode: 'separate' },
  pinData: {},
};

const serialized = `${JSON.stringify(workflow, null, 2)}\n`;
if (serialized.includes('ak_') || serialized.includes('AIza') || serialized.includes('postgres://') || serialized.includes('service_role') || ((p) => { if (!fs.existsSync(p)) return false; const i = (JSON.parse(fs.readFileSync(p, 'utf8')).education || {}).institution; return Boolean(i) && serialized.includes(i); })(path.join(__dirname, '..', 'docs', 'PROFILE.json'))) {
  throw new Error('secret or profile text found');
}
const workflowPath = path.join(__dirname, '..', 'workflows', 'weekly-learning.json');
fs.writeFileSync(workflowPath, serialized);
fs.writeFileSync(path.join(__dirname, 'weekly-workflow-node.js'), nodeCode);
console.log('weekly workflow written');
