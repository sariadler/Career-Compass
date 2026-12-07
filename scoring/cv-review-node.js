const prepared = $('Prepare CV Notes').first().json;
const output = $json.output || {};
const patch = prepared.patch || {};
const source = [patch.skill, patch.learned_he, patch.practiced_he, patch.project_name, patch.output_he, patch.url].filter(Boolean).join('\n');
const english = String(output.english_line || '').trim();
const hebrew = String(output.explanation_he || '').trim();
const claims = new Set(['year', 'years', 'senior', 'employed', 'employment', 'led', 'managed', 'reduced', 'increased', 'improved', 'production', 'customer', 'customers', 'revenue', 'latency', 'percent', 'mastered', 'expert']);
const extra = [];
if (output.enough !== true || !english) {
  return [{ json: { ok: false, error: 'not_enough', retry: true } }];
}
const combined = `${english}\n${hebrew}`;
for (const match of combined.matchAll(/\d+(?:\.\d+)?%?/g)) {
  if (!source.includes(match[0])) extra.push(match[0]);
}
for (const word of ['שנתיים', 'אחוז', 'אחוזים']) {
  if (combined.includes(word) && !source.includes(word)) extra.push(word);
}
for (const sentence of combined.split(/(?<=[.!?])\s+|\n/)) {
  const words = sentence.match(/[A-Za-z][A-Za-z0-9+#/_-]*/g) || [];
  words.forEach((word, index) => {
    if (source.toLowerCase().includes(word.toLowerCase())) return;
    const firstWord = index === 0 && /^[A-Z][a-z]+$/.test(word) && !claims.has(word.toLowerCase());
    const plain = /^[a-z][a-z'-]*$/.test(word) && !claims.has(word.toLowerCase());
    if (firstWord || plain) return;
    extra.push(word);
  });
}
if (extra.length) return [{ json: { ok: false, error: 'model_rejected', retry: true } }];
return [{ json: { ok: true, enough: true, model: 'gemini-3.5-flash-lite', english_line: english, explanation_he: hebrew, retry: false } }];
