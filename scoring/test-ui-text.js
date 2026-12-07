const assert = require('assert');
const fs = require('fs');
const path = require('path');

function filesUnder(dir, found = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) filesUnder(full, found);
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) found.push(full);
  }
  return found;
}

function outsideStrings(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/`(?:\\[\s\S]|[^`])*`/g, '""')
    .replace(/'(?:\\.|[^'\n])*'/g, '""')
    .replace(/"(?:\\.|[^"\n])*"/g, '""');
}

const root = path.join(__dirname, '..', 'dashboard', 'src');
const leaks = [];
for (const file of filesUnder(root)) {
  const visible = outsideStrings(fs.readFileSync(file, 'utf8'));
  if (/\\u05[0-9a-fA-F]{2}/.test(visible)) leaks.push(path.relative(root, file));
}

assert.deepStrictEqual(leaks, []);

const decoded = '\u05D0\u05D1';
assert.strictEqual(decoded, 'אב');
assert.strictEqual(decoded.includes('\\u'), false);

const alreadyHebrew = 'נבחר כי הוא חסר';
assert.strictEqual(alreadyHebrew, 'נבחר כי הוא חסר');
assert.strictEqual(/\\u05/.test(alreadyHebrew), false);

const plan = fs.readFileSync(path.join(root, 'components', 'plan', 'plan-screen.jsx'), 'utf8');
assert.strictEqual(plan.includes('נבחר כי הוא חסר'), true);
assert.strictEqual(plan.includes('הוא בסדר הלמידה שנשמר.'), true);
