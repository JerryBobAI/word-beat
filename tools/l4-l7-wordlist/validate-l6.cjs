// L2 batch validator — independent re-check of agent-produced word entries.
// Usage: node validate-batch.cjs <batchN>   (reads slice-N.txt + batch-N[ab].json)
// Same checks as the L1 validator, but expected lv comes from wordlist-l4.json.
const fs = require('fs'), path = require('path');
const N = process.argv[2];
// each slice is written as two halves (a/b) to dodge the 32k output ceiling
const base = N.replace(/[ab]$/, '');
const allSlice = fs.readFileSync(path.join(__dirname, 'batches-l6/slice-' + base + '.txt'), 'utf8').trim().split('\n')
  .map(l => { const [word, lv] = l.split('|'); return { word, lv: Number(lv) }; });
const half = Math.ceil(allSlice.length / 2);
const slice = /[ab]$/.test(N) ? (N.endsWith('a') ? allSlice.slice(0, half) : allSlice.slice(half)) : allSlice;
const batch = JSON.parse(fs.readFileSync(path.join(__dirname, 'batches-l6/batch-' + N + '.json'), 'utf8'));

const errs = [];
// surface form can't distinguish "stopped"(stop+p+ed, drop 3) from "rolled"(roll+ed, drop 2) — return BOTH candidates
const stems = w => {
  const out = [w];
  if (w.endsWith('ies')) out.push(w.slice(0, -3) + 'y');
  else if (w.endsWith('ied')) out.push(w.slice(0, -3) + 'y');
  else if (/(?:[sxzo]|ch|sh)es$/.test(w)) out.push(w.slice(0, -2), w.slice(0, -2) + 'e');   // roses→ros+e, practises→practis+e
  else if (w.endsWith('s') && !w.endsWith('ss')) out.push(w.slice(0, -1), w.slice(0, -1) + 'e');   // roses→rose, practises→practise
  if (/([bcdfgklmnprstvz])\1ed$/.test(w)) out.push(w.slice(0, -3), w.slice(0, -2));
  else if (/([bcdfgklmnprstvz])\1ing$/.test(w)) out.push(w.slice(0, -4), w.slice(0, -3));
  else if (/(ing|ed)$/.test(w)) out.push(w.replace(/(ing|ed)$/, ''), w.replace(/(ing|ed)$/, '') + 'e');   // advised→advise: -ed and -ed+e both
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

if (!Array.isArray(batch)) errs.push('root: not an array');
if (batch.length !== slice.length) errs.push(`count: batch ${batch.length} vs slice ${slice.length}`);

batch.forEach((e, i) => {
  const tag = `[${i}] ${e.word || '?'}`;
  if (e.word !== slice[i].word) errs.push(`${tag}: order mismatch, slice expects ${slice[i].word}`);
  if (!e.word || !e.zh) errs.push(`${tag}: missing word/zh`);
  if (e.lv !== slice[i].lv) errs.push(`${tag}: lv ${e.lv} != expected ${slice[i].lv}`);
  if (!e.pos) errs.push(`${tag}: missing pos`);
  else if (!['n','v','adj','adv','prep','conj','pron','num','int','det'].includes(e.pos)) errs.push(`${tag}: bad pos "${e.pos}"`);
  // syllables reconstruct the word
  const joined = (e.syllables || []).join('');
  if (joined !== e.word) errs.push(`${tag}: syllables join "${joined}" != word`);
  if (e.word !== e.word.toLowerCase()) errs.push(`${tag}: word not lowercase`);
  // tones
  if (!Array.isArray(e.tones) || e.tones.length !== (e.syllables || []).length) errs.push(`${tag}: tones length ${e.tones ? e.tones.length : '?'} != syllables ${(e.syllables || []).length}`);
  else if (e.tones.some(t => t < 1 || t > 5)) errs.push(`${tag}: tones out of 1-5: ${e.tones}`);
  // sents
  if (!Array.isArray(e.sents) || e.sents.length !== 3) { errs.push(`${tag}: sents != 3`); return; }
  const gs = e.sents.map(s => s.g);
  if (JSON.stringify(gs) !== '[1,2,3]') errs.push(`${tag}: g order ${gs}`);
  const wc = e.sents.map(s => s.t.trim().split(/\s+/).length);
  if (!(wc[0] >= 4 && wc[0] <= 6)) errs.push(`${tag}: g1 ${wc[0]} words`);
  if (!(wc[1] >= 6 && wc[1] <= 9)) errs.push(`${tag}: g2 ${wc[1]} words`);
  if (!(wc[2] >= 10 && wc[2] <= 14)) errs.push(`${tag}: g3 ${wc[2]} words`);

  e.sents.forEach((s, si) => {
    // tokenize the way the game does: split on spaces, punctuation rides on the word tail ("zoo." is one token, ix 4)
    const toks = s.t.trim().split(/\s+/);
    const hit = toks.some(tk => {
      const bare = tk.toLowerCase().replace(/[^a-z]/g, '');
      return isVarOf(bare, e.word);
    });
    if (!hit) errs.push(`${tag}: g${s.g} target word not in t`);
    // cz well-formed
    if (!Array.isArray(s.cz) || !s.cz.length) { errs.push(`${tag}: g${s.g} cz empty`); return; }
    let zhPos = -1;
    s.cz.forEach(pair => {
      if (!Array.isArray(pair) || pair.length !== 2) { errs.push(`${tag}: g${s.g} cz pair malformed`); return; }
      const [frag, ix] = pair;
      if (typeof ix !== 'number' || ix < 0 || ix >= toks.length) errs.push(`${tag}: g${s.g} cz ix ${ix} out of range (0..${toks.length - 1})`);
      const at = zhPos >= 0 ? s.zh.indexOf(frag, zhPos) : s.zh.indexOf(frag);
      if (at < 0) errs.push(`${tag}: g${s.g} cz fragment "${frag}" not found in-order in zh`);
      else zhPos = at + frag.length;
    });
    // the cz pair carrying the target word: some pair must hit ANY target token (sentence may use it twice)
    const hitIxs = toks.map((tk, i) => [tk.toLowerCase().replace(/[^a-z]/g, ''), i])
      .filter(([b]) => isVarOf(b, e.word)).map(([, i]) => i);
    if (hitIxs.length && !s.cz.some(p => hitIxs.includes(p[1]))) errs.push(`${tag}: g${s.g} cz missing pair for target token ${hitIxs[0]} "${toks[hitIxs[0]]}"`);
    // full-width punctuation in zh sentence
    if (/[,.?!;:]/.test(s.zh)) errs.push(`${tag}: g${s.g} zh has half-width punct: ${s.zh}`);
    if (/[，。？！]/.test(s.t)) errs.push(`${tag}: g${s.g} t has full-width punct`);
  });
});

console.log(errs.length ? `BATCH ${N}: ${errs.length} ERRORS\n` + errs.join('\n') : `BATCH ${N}: ALL GREEN (${batch.length} words, ${batch.length * 3} sents)`);
process.exit(errs.length ? 1 : 0);
