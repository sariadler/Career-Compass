const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = fs
  .readFileSync(path.join(__dirname, 'weekly-plan.js'), 'utf8')
  .replace(/\r?\nmodule\.exports = \{[\s\S]*?\};?\s*$/, '\n');
const nodeCode = `${source}
const items = $input.all().map((item) => item.json);
return [{ json: buildWeeklyPlan(items) }];
`;
fs.writeFileSync(path.join(__dirname, 'weekly-plan-node.js'), nodeCode);

const workflowPath = path.join(root, 'workflows', 'job-discovery.json');
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
let node = workflow.nodes.find((item) => item.name === 'Weekly Learning Plan');
if (!node) {
  node = {
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: nodeCode },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [2320, 0],
    id: 'b8e4d1aa-6c32-4f90-9a17-5d2c8e7b41f0',
    name: 'Weekly Learning Plan',
  };
  workflow.nodes.push(node);
} else {
  node.parameters.jsCode = nodeCode;
  node.parameters.mode = 'runOnceForAllItems';
}
workflow.connections['Score Personal Match'] = {
  main: [[{ node: 'Weekly Learning Plan', type: 'main', index: 0 }]],
};
fs.writeFileSync(workflowPath, `${JSON.stringify(workflow, null, 2)}\n`);
const saved = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
const savedNode = saved.nodes.find((item) => item.name === 'Weekly Learning Plan');
if (!savedNode.parameters.jsCode.includes('function buildWeeklyPlan')) throw new Error('weekly code missing');
if (saved.connections['Score Personal Match'].main[0][0].node !== 'Weekly Learning Plan') throw new Error('score is not connected');
console.log('weekly node connected');
