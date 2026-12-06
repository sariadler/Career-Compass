const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const workflowPath = path.join(root, 'workflows', 'job-discovery.json');
const persistence = fs.readFileSync(path.join(__dirname, 'persistence.js'), 'utf8');
const personalMatch = fs
  .readFileSync(path.join(__dirname, 'personal-match.js'), 'utf8')
  .replace(/\r?\nmodule\.exports = \{[\s\S]*?\};?\s*$/, '\n');

function sliceUntil(name) {
  const marker = `function ${name}(`;
  const start = persistence.indexOf(marker);
  if (start < 0) throw new Error(`missing ${name}`);
  const next = persistence.indexOf('\nfunction ', start + marker.length);
  return persistence.slice(0, next).trimEnd() + '\n';
}

const jobSaveCode = `${sliceUntil('buildJobSavePayload')}
const dedupedJobs = $('Deduplicate Jobs').all().map((item) => item.json);
return [{ json: buildJobSavePayload(dedupedJobs) }];
`;
const analysisSaveCode = `${sliceUntil('buildAnalysisSavePayload')}
const scoredItems = $('Score Personal Match').all().map((item) => item.json);
const attachedItems = $('Attach Job Identity').all().map((item) => item.json);
return [{ json: buildAnalysisSavePayload({ scoredItems, attachedItems }) }];
`;
const restoreCode = `function restoreJobItems(items) {
  return (items || []).map((item, index) => ({
    json: item && item.json ? item.json : item,
    pairedItem: {
      item: index,
      sourceOverwrite: {
        previousNode: 'Deduplicate Jobs',
        previousNodeOutput: 0,
        previousNodeRun: 0,
      },
    },
  }));
}

return restoreJobItems($('Deduplicate Jobs').all());
`;
const attachCode = `${personalMatch}
let sourceJob = null;
try {
  sourceJob = $('Deduplicate Jobs').item.json;
} catch (error) {
  sourceJob = null;
}
return { json: attachOriginalJob(sourceJob, $json) };
`;

fs.writeFileSync(path.join(__dirname, 'prepare-job-save-node.js'), jobSaveCode);
fs.writeFileSync(path.join(__dirname, 'prepare-analysis-save-node.js'), analysisSaveCode);
fs.writeFileSync(path.join(__dirname, 'restore-jobs-node.js'), restoreCode);
fs.writeFileSync(path.join(__dirname, 'attach-job-identity-node.js'), attachCode);
const retired = path.join(__dirname, 'prepare-database-node.js');
if (fs.existsSync(retired)) fs.unlinkSync(retired);

function codeNode(name, id, position, jsCode, mode) {
  return {
    parameters: { mode, language: 'javaScript', jsCode },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position,
    id,
    name,
  };
}

function postgresNode(name, id, position) {
  return {
    parameters: {
      operation: 'executeQuery',
      query: 'select public.save_career_batch($1::jsonb) as result',
      options: { queryReplacement: '={{ JSON.stringify($json.payload) }}' },
    },
    type: 'n8n-nodes-base.postgres',
    typeVersion: 2.5,
    position,
    id,
    name,
  };
}

const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
const remove = new Set(['Prepare Database Payload', 'Save Career Batch']);
workflow.nodes = workflow.nodes.filter((node) => !remove.has(node.name));
for (const name of remove) delete workflow.connections[name];
delete workflow.connections['Record Analysis Failure'];
delete workflow.connections['Weekly Learning Plan'];

const nodes = [
  codeNode('Prepare Job Save', 'a7c2e91d-4b60-4e18-9f55-1d6c0a8b3e21', [1568, 180], jobSaveCode, 'runOnceForAllItems'),
  postgresNode('Save Job Batch', 'b8d3f02e-5c71-4f29-a066-2e7d1b9c4f32', [1792, 180]),
  codeNode('Restore Jobs', 'c9e4013f-6d82-403a-b177-3f8e2c0d5043', [2016, 180], restoreCode, 'runOnceForAllItems'),
  codeNode('Prepare Analysis Save', 'd0f51240-7e93-414b-c288-409f3d1e6154', [2464, 0], analysisSaveCode, 'runOnceForAllItems'),
  postgresNode('Save Analysis Batch', 'e1062351-8fa4-425c-d399-510a4e2f7265', [2688, 0]),
];
for (const node of nodes) {
  const existing = workflow.nodes.find((item) => item.name === node.name);
  if (existing) Object.assign(existing, node);
  else workflow.nodes.push(node);
}
const attach = workflow.nodes.find((node) => node.name === 'Attach Job Identity');
attach.parameters.jsCode = attachCode;
attach.parameters.mode = 'runOnceForEachItem';

function link(node) {
  return { node, type: 'main', index: 0 };
}
workflow.connections['Deduplicate Jobs'] = { main: [[link('Prepare Job Save')]] };
workflow.connections['Prepare Job Save'] = { main: [[link('Save Job Batch')]] };
workflow.connections['Save Job Batch'] = { main: [[link('Restore Jobs')]] };
workflow.connections['Restore Jobs'] = { main: [[link('Analyze Job Fit')]] };
workflow.connections['Score Personal Match'] = { main: [[link('Prepare Analysis Save')]] };
workflow.connections['Prepare Analysis Save'] = { main: [[link('Save Analysis Batch')]] };

const serialized = `${JSON.stringify(workflow, null, 2)}\n`;
if (serialized.includes('ak_') || serialized.includes('AIza') || serialized.includes('postgres://') || serialized.includes('service_role')) {
  throw new Error('secret-like value found');
}
fs.writeFileSync(workflowPath, serialized);

const saved = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
const chain = [
  ['Deduplicate Jobs', 'Prepare Job Save'],
  ['Prepare Job Save', 'Save Job Batch'],
  ['Save Job Batch', 'Restore Jobs'],
  ['Restore Jobs', 'Analyze Job Fit'],
  ['Score Personal Match', 'Prepare Analysis Save'],
  ['Prepare Analysis Save', 'Save Analysis Batch'],
];
for (const [from, to] of chain) {
  const targets = saved.connections[from].main[0].map((item) => item.node);
  if (targets.length !== 1 || targets[0] !== to) throw new Error(`${from} outputs ${targets.join(', ')}`);
}
if (saved.connections['Record Analysis Failure'] || saved.connections['Weekly Learning Plan']) {
  throw new Error('failure or weekly output is still connected');
}
if (saved.nodes.some((node) => node.name === 'Prepare Database Payload' || node.name === 'Save Career Batch')) {
  throw new Error('old single save nodes remain');
}
const score = saved.nodes.find((node) => node.name === 'Score Personal Match').parameters.jsCode;
if (!score.includes('return { json: scorePersonalMatch($json, profileItem) };')) {
  throw new Error('score node ending changed');
}
const profile = saved.nodes.find((node) => node.name === 'Professional Profile').parameters.jsCode;
if (!profile.includes('const profile = null')) throw new Error('profile node changed');
console.log('daily save wiring updated');
