const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = fs
  .readFileSync(path.join(__dirname, 'personal-match.js'), 'utf8')
  .replace(/\r?\nmodule\.exports = \{[\s\S]*?\};?\s*$/, '\n');
const workflowPath = path.join(root, 'workflows', 'job-discovery.json');
const workflow = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));

const attachCode = `${source}
let sourceJob = null;
try {
  sourceJob = $('Deduplicate Jobs').item.json;
} catch (error) {
  sourceJob = null;
}
return { json: attachOriginalJob(sourceJob, $json) };
`;
const scoreCode = `${source}
const profileItem = $('Professional Profile').first().json;
return { json: scorePersonalMatch($json, profileItem) };
`;
const profileCode = `// Personal data stays in docs/PROFILE.json, which is gitignored.
// Before Execute workflow, replace null with the full object from that file.
const profile = null;
return [{ json: { profile } }];
`;

const attach = workflow.nodes.find((node) => node.name === 'Attach Job Identity');
attach.parameters.jsCode = attachCode;

let profile = workflow.nodes.find((node) => node.name === 'Professional Profile');
if (!profile) {
  profile = {
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: profileCode },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [1568, 400],
    id: 'c4a1e6b2-7d44-4f1a-9c31-6a0e5b8d2f17',
    name: 'Professional Profile',
  };
  workflow.nodes.push(profile);
} else {
  profile.parameters.jsCode = profileCode;
}

let score = workflow.nodes.find((node) => node.name === 'Score Personal Match');
if (!score) {
  score = {
    parameters: { mode: 'runOnceForEachItem', language: 'javaScript', jsCode: scoreCode },
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [2080, 0],
    id: 'e7b90c31-2a55-4d8e-b6f4-1c9a7e4d30ab',
    name: 'Score Personal Match',
  };
  workflow.nodes.push(score);
} else {
  score.parameters.jsCode = scoreCode;
}

const triggerName = 'When clicking ‘Execute workflow’';
const fetchName = '\tFetch Jobs - JSearch';
workflow.connections[triggerName] = {
  main: [[{ node: 'Professional Profile', type: 'main', index: 0 }]],
};
workflow.connections['Professional Profile'] = {
  main: [[{ node: fetchName, type: 'main', index: 0 }]],
};
workflow.connections['Attach Job Identity'] = {
  main: [[{ node: 'Score Personal Match', type: 'main', index: 0 }]],
};
delete workflow.connections['Record Analysis Failure'];
profile.position = [224, 160];
const fetchNode = workflow.nodes.find((node) => node.name === fetchName);
if (fetchNode && fetchNode.position[0] <= 224) fetchNode.position = [448, 160];

fs.writeFileSync(workflowPath, `${JSON.stringify(workflow, null, 2)}\n`);
fs.writeFileSync(path.join(__dirname, 'score-personal-match-node.js'), scoreCode);
const saved = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
const attachSaved = saved.nodes.find((node) => node.name === 'Attach Job Identity').parameters.jsCode;
const scoreSaved = saved.nodes.find((node) => node.name === 'Score Personal Match').parameters.jsCode;
if (!attachSaved.includes('function linkAnalysis') || !scoreSaved.includes('function scorePersonalMatch')) {
  throw new Error('workflow code was not injected');
}
if (JSON.stringify(saved).includes('ak_') || JSON.stringify(saved).includes('AIza')) {
  throw new Error('secret-like value found');
}
const triggerLinks = saved.connections[triggerName].main[0].map((link) => link.node);
if (triggerLinks.length !== 1 || triggerLinks[0] !== 'Professional Profile') {
  throw new Error(`trigger outputs ${triggerLinks.join(', ')}`);
}
const profileLinks = saved.connections['Professional Profile'].main[0].map((link) => link.node);
if (profileLinks.length !== 1 || profileLinks[0] !== fetchName) {
  throw new Error(`profile outputs ${profileLinks.join(', ')}`);
}
const attachTargets = saved.connections['Attach Job Identity'].main[0].map((link) => link.node);
if (attachTargets.length !== 1 || attachTargets[0] !== 'Score Personal Match') {
  throw new Error(`Attach Job Identity outputs ${attachTargets.join(', ')}`);
}
if (saved.connections['Record Analysis Failure']) {
  throw new Error('Record Analysis Failure must stay disconnected from the score and save path');
}
console.log('workflow updated', saved.nodes.map((node) => node.name).join(' | '));
