// Merge the 100-word placeholder-sentence patches into words.json: per word, replace
// the entry's sents with the patched 3-sentence ladder. Everything else stays untouched.
// Usage: node patch-merge.cjs
const fs = require('fs'), path = require('path');
const D = __dirname;

const stems = w => {
  const out = [w];
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  else if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
  else if (/(?:[sxzo]|ch|sh)es$/.test(w)) out.push(w.slice(0, -2));
  else if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1));
  if (/([bcdfgklmnprstvz])\1ed$/.test(w)) out.push(w.slice(0, -3), w.slice(0, -2));
  else if (/([bcdfgklmnprstvz])\1ing$/.test(w)) out.push(w.slice(0, -4), w.slice(0, -3));
  else if (/(ing|ed)$/.test(w)) out.push(w.replace(/(ing|ed)$/, ''), w.replace(/(ing|ed)$/, '') + 'e');
// comparative/superlative back-forms: happier→happy, bigger→big, colder→cold
  if (/ier$/.test(w)) out.push(w.slice(0, -3) + 'y');
  if (/iest$/.test(w)) out.push(w.slice(0, -4) + 'y');
  if (/([bcdfgklmnprstvz])\1er$/.test(w)) out.push(w.slice(0, -3));
  else if (/er$/.test(w)) out.push(w.slice(0, -2), w.slice(0, -2) + 'e');
  if (/([bcdfgklmnprstvz])\1est$/.test(w)) out.push(w.slice(0, -4));
  else if (/est$/.test(w)) out.push(w.slice(0, -3), w.slice(0, -3) + 'e');
  return out;
};
const isVarOf = (bare, word) => bare === word || stems(bare).includes(word);

const errs = [], patches = [];
for (const f of ['patch-0a', 'patch-0b', 'patch-1a', 'patch-1b']) {
  const p = path.join(D, 'patch', f + '.json');
  if (!fs.existsSync(p)) { errs.push(`MISSING ${f}.json`); continue; }
  let arr;
  try { arr = JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { errs.push(`${f}: parse failed — ${e.message}`); continue; }
  if (!Array.isArray(arr)) { errs.push(`${f}: not an array`); continue; }
  arr.forEach((e, i) => {
    const tag = `[${f}] ${e.word || '?'}`;
    if (!e.word) { errs.push(`${tag}: no word`); return; }
    if (!Array.isArray(e.sents) || e.sents.length !== 3) { errs.push(`${tag}: sents != 3`); return; }
    if (JSON.stringify(e.sents.map(s => s.g)) !== '[1,2,3]') errs.push(`${tag}: g order ${e.sents.map(s => s.g)}`);
    const wc = e.sents.map(s => s.t.trim().split(/\s+/).length);
    if (!(wc[0] >= 4 && wc[0] <= 6)) errs.push(`${tag}: g1 ${wc[0]}w`);
    if (!(wc[1] >= 6 && wc[1] <= 9)) errs.push(`${tag}: g2 ${wc[1]}w`);
    if (!(wc[2] >= 10 && wc[2] <= 14)) errs.push(`${tag}: g3 ${wc[2]}w`);
    e.sents.forEach((s, si) => {
      if (!/[一-鿿]/.test(s.zh || '')) errs.push(`${tag} g${s.g}: zh no CJK`);
      if (!/[。！？：，；]/.test(s.zh || '')) errs.push(`${tag} g${s.g}: zh lacks full-width punct`);
      if (/[,.?!;:]/.test(s.zh || '')) errs.push(`${tag} g${s.g}: zh half-width punct`);
      if (/[，。？！]/.test(s.t || '')) errs.push(`${tag} g${s.g}: t full-width punct`);
      const toks = s.t.trim().split(/\s+/);
      const hitIxs = toks.map((tk, i2) => [tk.toLowerCase().replace(/[^a-z]/g, ''), i2])
        .filter(([b]) => isVarOf(b, e.word)).map(([, i2]) => i2);
      if (!hitIxs.length) errs.push(`${tag} g${s.g}: target word not in t`);
      if (hitIxs.length && !s.cz.some(p2 => hitIxs.includes(p2[1]))) errs.push(`${tag} g${s.g}: cz missing target pair`);
      let zhPos = -1;
      (s.cz || []).forEach(p2 => {
        if (!Array.isArray(p2) || p2.length !== 2) { errs.push(`${tag} g${s.g}: cz malformed`); return; }
        const [frag, ix] = p2;
        if (typeof ix !== 'number' || ix < 0 || ix >= toks.length) errs.push(`${tag} g${s.g}: ix ${ix} range`);
        const at = zhPos >= 0 ? s.zh.indexOf(frag, zhPos) : s.zh.indexOf(frag);
        if (at < 0) errs.push(`${tag} g${s.g}: cz "${frag}" out of order`);
        else zhPos = at + frag.length;
      });
    });
    patches.push(e);
  });
}

if (errs.length) {
  console.log(`PATCH: ${errs.length} ERRORS (collected ${patches.length} words)`);
  console.log(errs.slice(0, 60).join('\n'));
  if (errs.length > 60) console.log(`... +${errs.length - 60} more`);
  process.exit(1);
}
console.log(`PATCH: all checks green — ${patches.length} words`);

// apply: replace sents per word in words.json (game copy and the local merge output if present)
const gameP = path.join(D, '../../words.json');
const game = JSON.parse(fs.readFileSync(gameP, 'utf8'));
const byWord = new Map(patches.map(e => [e.word, e]));
let applied = 0;
const missing = [];
for (const w of game) {
  const p = byWord.get(w.word);
  if (p) { w.sents = p.sents; applied++; }
}
for (const [w] of byWord) if (!game.some(g => g.word === w)) missing.push(w);
if (missing.length) { console.log('NOT IN words.json: ' + missing.join(', ')); process.exit(1); }
fs.writeFileSync(gameP, JSON.stringify(game, null, 1));
console.log(`words.json: ${applied} entries got the 3-sentence ladder`);
