// Merge all L2 batch halves into words-944.json, verifying word order and lv against
// wordlist-l2.json, and checking CJK integrity (the Write-tool half-width downgrade trap).
// Idempotent append into the game's words.json — only words not already present get added.
// Usage: node merge-batches.cjs
const fs = require('fs'), path = require('path');
const wordlist = JSON.parse(fs.readFileSync(path.join(__dirname, 'wordlist-l2.json'), 'utf8')).words;
const byWord = new Map(wordlist.map(w => [w.word, w]));
const FILES = [];
for (let i = 0; i < 19; i++) FILES.push(`batch-${i}a`, `batch-${i}b`);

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
  const exp = byWord.get(e.word);
  if (!exp) { errs.push(`[${i}] "${e.word}" not in wordlist-l2.json`); return; }
  if (e.word !== wordlist[i].word) errs.push(`[${i}] order: got "${e.word}" expected "${wordlist[i].word}"`);
  if (e.lv !== exp.lv) errs.push(`[${i}] ${e.word}: lv ${e.lv} != expected ${exp.lv}`);
  if (!/[一-鿿]/.test(e.zh || '')) errs.push(`[${i}] ${e.word}: zh has no CJK ("${e.zh}") — half-width downgrade?`);
  if ((e.zh || '').length > 6) errs.push(`[${i}] ${e.word}: zh >6 chars`);
  (e.sents || []).forEach((s, si) => {
    if (!/[一-鿿]/.test(s.zh || '')) errs.push(`[${i}] ${e.word} g${s.g}: sent zh has no CJK`);
    if (!/[。！？：，；]/.test(s.zh || '')) errs.push(`[${i}] ${e.word} g${s.g}: sent zh lacks full-width punct ("${s.zh}")`);
  });
});

if (errs.length) { console.log(`\nMERGE: ${errs.length} ERRORS\n` + errs.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(__dirname, 'words-944.json'), JSON.stringify(all, null, 1));
console.log(`\nMERGED: words-944.json — ${all.length} words, ${all.length * 3} sents, all checks green`);

// append into the game's words.json — idempotent
const game = JSON.parse(fs.readFileSync(path.join(__dirname, '../../words.json'), 'utf8'));
const have = new Set(game.map(w => w.word));
const fresh = all.filter(e => !have.has(e.word));
const dup = all.length - fresh.length;
game.push(...fresh);
fs.writeFileSync(path.join(__dirname, '../../words.json'), JSON.stringify(game, null, 1));
console.log(`words.json: ${game.length - fresh.length} -> ${game.length} (+${fresh.length}${dup ? `, ${dup} already present, skipped` : ''})`);
