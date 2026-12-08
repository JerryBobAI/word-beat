// Merge all L4 batch halves + the bench 20-word pilot into words-491.json, verifying word
// order and lv against the slice files, checking CJK integrity (Write-tool half-width trap),
// and running the full entry checks. Idempotent append into the game's words.json.
// Usage: node merge-l4.cjs
const fs = require('fs'), path = require('path');
const D = __dirname;

// stems: same as validate-l4.cjs — must stay in sync
const stems = w => {
  const out = [w];
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  else if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
  else if (/(?:[sxzo]|ch|sh)es$/.test(w)) out.push(w.slice(0, -2), w.slice(0, -2) + 'e');   // roses→ros+e, practises→practis+e
  else if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1), w.slice(0, -1) + 'e');   // roses→rose, practises→practise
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
const POS_OK = ['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'num', 'int', 'det'];

// slice words by batch id ('bench' reads bench/slice-0.txt; '0'..'9' read batches/)
const sliceOf = id => {
  const p = id === 'bench'
    ? path.join(D, 'bench/slice-0.txt')
    : path.join(D, 'batches/slice-' + id + '.txt');
  return fs.readFileSync(p, 'utf8').trim().split('\n').map(l => { const [w, lv] = l.split('|'); return { word: w, lv: +lv }; });
};

const errs = [], all = [];
const FILES = [['bench', 'a'], ['bench', 'b']];
for (let i = 0; i <= 9; i++) { FILES.push([String(i), 'a'], [String(i), 'b']); }

for (const [id, half] of FILES) {
  const name = id === 'bench' ? `batch-0${half} (bench)` : `batch-${id}${half}`;
  const p = path.join(D, id === 'bench' ? `bench/batch-0${half}.json` : `batches/batch-${id}${half}.json`);
  if (!fs.existsSync(p)) { errs.push(`MISSING ${name}`); continue; }
  let arr;
  try { arr = JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { errs.push(`${name}: JSON parse failed — ${e.message}`); continue; }
  if (!Array.isArray(arr)) { errs.push(`${name}: not an array`); continue; }

  const slice = sliceOf(id);
  const halfN = Math.ceil(slice.length / 2);
  const expect = half === 'a' ? slice.slice(0, halfN) : slice.slice(halfN);
  if (arr.length !== expect.length) errs.push(`${name}: ${arr.length} words vs slice ${expect.length}`);
  arr.forEach((e, i) => {
    const tag = `[${name}] ${e.word || '?'}`;
    if (!e.word || !e.zh) { errs.push(`${tag}: missing word/zh`); return; }
    if (expect[i] && e.word !== expect[i].word) errs.push(`${tag}: order, expects ${expect[i].word}`);
    if (e.lv !== 4) errs.push(`${tag}: lv ${e.lv}`);
    if (!POS_OK.includes(e.pos)) errs.push(`${tag}: pos "${e.pos}"`);
    if ((e.syllables || []).join('') !== e.word) errs.push(`${tag}: syllables join != word`);
    if (e.word !== e.word.toLowerCase()) errs.push(`${tag}: word not lowercase`);
    if (!Array.isArray(e.tones) || e.tones.length !== (e.syllables || []).length) errs.push(`${tag}: tones length`);
    else if (e.tones.some(t => t < 1 || t > 5)) errs.push(`${tag}: tones out of 1-5`);
    if (new Set(e.tones || []).size === 1 && (e.syllables || []).length > 1) errs.push(`${tag}: tones all same (no motif)`);
    if (!/[一-鿿]/.test(e.zh || '')) errs.push(`${tag}: zh no CJK (half-width downgrade?)`);
    if ((e.zh || '').length > 8) errs.push(`${tag}: zh >8 chars`);
    if (!Array.isArray(e.sents) || e.sents.length !== 3) { errs.push(`${tag}: sents != 3`); return; }
    if (JSON.stringify(e.sents.map(s => s.g)) !== '[1,2,3]') { errs.push(`${tag}: g order`); }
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
    all.push(e);
  });
}

if (errs.length) {
  console.log(`MERGE: ${errs.length} ERRORS (produced so far: ${all.length} words)`);
  console.log(errs.slice(0, 60).join('\n'));
  if (errs.length > 60) console.log(`... +${errs.length - 60} more`);
  process.exit(1);
}
fs.writeFileSync(path.join(D, 'words-491.json'), JSON.stringify(all, null, 1));
console.log(`MERGED: words-491.json — ${all.length} words, ${all.length * 3} sents, all checks green`);

// idempotent append into the game's words.json
const game = JSON.parse(fs.readFileSync(path.join(D, '../../words.json'), 'utf8'));
const have = new Set(game.map(w => w.word));
const fresh = all.filter(e => !have.has(e.word));
game.push(...fresh);
fs.writeFileSync(path.join(D, '../../words.json'), JSON.stringify(game, null, 1));
console.log(`words.json: ${game.length - fresh.length} -> ${game.length} (+${fresh.length}${all.length - fresh.length ? `, ${all.length - fresh.length} already present, skipped` : ''})`);
