// L5 icon pre-classification: lucide direct/+s hits are programmatic; the 1005 nouns
// needing judgment come from l7-icon-classify.json (L:alias / AI / SKIP, agent-produced).
// Non-noun leftovers default to SKIP (their drawable verbs already live in the lucide hits).
// Usage: node icon-map-l7.cjs  → writes l7-icon-map.json + l7-ai-pool.json
const fs = require('fs'), path = require('path');
const D = __dirname;
const words = JSON.parse(fs.readFileSync(path.join(D, '../words-l7.json'), 'utf8')).map(w => w.word);
const lucide = new Set(JSON.parse(fs.readFileSync(path.join(D, 'lucide-names.json'), 'utf8')));
const classify = JSON.parse(fs.readFileSync(path.join(D, 'l7-icon-classify.json'), 'utf8'));

const out = {}, aiPool = [], warn = [];
let nL = 0, nAI = 0, nSkip = 0;
for (const word of words) {
  if (lucide.has(word)) { out[word] = { L: word }; nL++; continue; }
  if (lucide.has(word + 's')) { out[word] = { L: word + 's' }; nL++; continue; }
  const c = classify[word];
  if (c === undefined) { out[word] = { SKIP: 1 }; nSkip++; continue; } // non-nouns (v/adj/adv/int): drawable ones already hit lucide above
  if (c.startsWith('L:')) {
    const alias = c.slice(2);
    if (!lucide.has(alias)) { warn.push(`${word}->${alias} not in lucide list`); out[word] = { SKIP: 1 }; nSkip++; }
    else { out[word] = { L: alias }; nL++; }
    continue;
  }
  if (c === 'AI') { out[word] = { AI: 1 }; nAI++; aiPool.push(word); continue; }
  out[word] = { SKIP: 1 }; nSkip++;
}
fs.writeFileSync(path.join(D, 'l7-icon-map.json'), JSON.stringify(out, null, 0));
fs.writeFileSync(path.join(D, 'l7-ai-pool.json'), JSON.stringify(aiPool, null, 0));
console.log(`total ${words.length}: L ${nL} / AI ${nAI} / SKIP ${nSkip}`);
if (warn.length) console.log('WARN (alias not in list, downgraded to SKIP):', warn.join(' | '));
console.log(`AI pool (${aiPool.length}):`, aiPool.join(' '));
