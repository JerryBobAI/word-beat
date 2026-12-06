// Merge all L1 batches into words-400.json, verifying word order against wordlist-400.json
// and checking CJK integrity (the Write-tool half-width downgrade trap).
// Usage: node merge-batches.cjs
const fs = require('fs'), path = require('path');
const wordlist = JSON.parse(fs.readFileSync(path.join(__dirname, 'wordlist-400.json'), 'utf8')).words.map(w => w.word);
const FILES = ['batch-0', 'batch-1', 'batch-2', 'batch-3a', 'batch-3b', 'batch-4', 'batch-5', 'batch-6', 'batch-7'];

const errs = [], all = [];
for (const f of FILES) {
  const p = path.join(__dirname, 'batches', f + '.json');
  if (!fs.existsSync(p)) { errs.push(`MISSING ${f}.json`); continue; }
  let arr;
  try { arr = JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { errs.push(`${f}: JSON parse failed — ${e.message}`); continue; }
  if (!Array.isArray(arr)) { errs.push(`${f}: not an array`); continue; }
  all.push(...arr);
  console.log(`${f}: ${arr.length} words`);
}

if (all.length !== wordlist.length) errs.push(`total ${all.length} != wordlist ${wordlist.length}`);
all.forEach((e, i) => {
  if (e.word !== wordlist[i]) errs.push(`[${i}] order: got "${e.word}" expected "${wordlist[i]}"`);
  if (!/[一-鿿]/.test(e.zh || '')) errs.push(`[${i}] ${e.word}: zh has no CJK ("${e.zh}") — half-width downgrade?`);
  if ((e.zh || '').length > 6) errs.push(`[${i}] ${e.word}: zh >6 chars`);
  (e.sents || []).forEach((s, si) => {
    if (!/[一-鿿]/.test(s.zh || '')) errs.push(`[${i}] ${e.word} g${s.g}: sent zh has no CJK`);
    if (!/[。！？：，；]/.test(s.zh || '')) errs.push(`[${i}] ${e.word} g${s.g}: sent zh lacks full-width punct ("${s.zh}")`);
  });
});

if (errs.length) { console.log(`\nMERGE: ${errs.length} ERRORS\n` + errs.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(__dirname, 'words-400.json'), JSON.stringify(all, null, 1));
console.log(`\nMERGED: words-400.json — ${all.length} words, ${all.length * 3} sents, all checks green`);

// append into the game's words.json — idempotent: only words not already present get added
const game = JSON.parse(fs.readFileSync(path.join(__dirname, '../../words.json'), 'utf8'));
const have = new Set(game.map(w => w.word));
const fresh = all.filter(e => !have.has(e.word));
const dup = all.length - fresh.length;
game.push(...fresh);
fs.writeFileSync(path.join(__dirname, '../../words.json'), JSON.stringify(game, null, 1));
console.log(`words.json: ${game.length - fresh.length} -> ${game.length} (+${fresh.length}${dup ? `, ${dup} already present, skipped` : ''})`);
