// Auto-fix "cz pair for the target word points at the wrong English token".
// Strategy: find the cz fragment that carries the target word's zh meaning and repoint its ix
// at the target token. Matches that fail all three levels land on a manual list.
// Usage: node fix-cz-ix.cjs <batchN> [--dry]
const fs = require('fs'), path = require('path');
const N = process.argv[2], DRY = process.argv.includes('--dry');
const batch = JSON.parse(fs.readFileSync(path.join(__dirname, 'batches/batch-' + N + '.json'), 'utf8'));

const stem = w => w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.endsWith('ied') ? w.slice(0, -3) + 'y'
  : /(?:[sxz]|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w.replace(/(ing|ed)$/, '');
const isVarOf = (bare, word) => bare === word || stem(bare) === stem(word);
const tgtToks = (e, s) => s.t.trim().split(/\s+/)
  .map((tk, i) => [tk.toLowerCase().replace(/[^a-z']/g, ''), i])
  .filter(([b]) => isVarOf(b, e.word));
const FILLERS = /[的了吗每个们还]/g;

let fixed = 0, manual = [];
batch.forEach((e, wi) => e.sents.forEach((s, si) => {
  const toks = s.t.trim().split(/\s+/);
  const hits = tgtToks(e, s);
  if (!hits.length || s.cz.some(p => hits.some(([, ix]) => p[1] === ix))) return;   // healthy or no target in sentence
  const tgtIx = hits[0][1];
  // three-level fragment match: exact zh, zh minus fillers, first character
  const cands = [e.zh, e.zh.replace(FILLERS, ''), e.zh[0]].filter(Boolean);
  let pair = null, level = -1;
  for (let li = 0; li < cands.length && !pair; li++) {
    if (!cands[li].length) continue;
    pair = s.cz.find(p => p[0].includes(cands[li]));
    level = li;
  }
  if (pair) { pair[1] = tgtIx; fixed++; console.log(`b${N} [${wi}] ${e.word} g${s.g}: "${pair[0]}" ix -> ${tgtIx} (match L${level})`); }
  else manual.push(`b${N} [${wi}] ${e.word} (${e.zh}) g${s.g} | t: ${s.t} | zh: ${s.zh} | cz: ${JSON.stringify(s.cz)} | tgt ix ${tgtIx} "${toks[tgtIx]}"`);
}));

if (!DRY && fixed) fs.writeFileSync(path.join(__dirname, 'batches/batch-' + N + '.json'), JSON.stringify(batch, null, 1));
console.log(`\nBATCH ${N}: ${fixed} auto-fixed${DRY ? ' (dry)' : fixed ? ' — saved' : ''}${manual.length ? `, ${manual.length} MANUAL:\n` + manual.join('\n') : ''}`);
