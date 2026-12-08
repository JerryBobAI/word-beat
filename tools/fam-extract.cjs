// Extract word-family (fam) derivation pairs from words.json by suffix rules.
// Both stem and derived word must exist in the list; shape coincidences are banned.
// Two-pass output: HIGH (stem >= 5 chars, auto-keep, spot-check) and REVIEW (stem 3-4, manual judge).
// Same derived word matching multiple stems keeps only the longest stem (kills not/notation, ten/tension).
// Usage: node fam-extract.cjs            -> print both passes
//        node fam-extract.cjs --emit     -> also write tools/fam-extract.json (HIGH pass, [[stem, derived], ...])
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const set = new Set(words.map(w => w.word));
const posOf = {};
words.forEach(w => { if (w.pos) posOf[w.word] = w.pos; });

// shape coincidences / meaning drift: derived word is NOT a family of the stem
const BAN = new Set(['early', 'only', 'family', 'ally', 'reply', 'supply', 'apply', 'july']);
const SEMBAN = new Set(['hardly']);

const cvc = st => /[^aeiou][aeiou][^aeiouwxy]$/.test(st) ? st + st.slice(-1) : null;
const rules = [
  ['er',   st => st + 'er'],
  ['or',   st => st + 'or'],
  ['ist',  st => st + 'ist'],
  ['ee',   st => st + 'ee'],
  ['tion', st => st + 'tion'],
  ['ation', st => st.replace(/e$/, '') + 'ation'],
  ['ion',  st => st.replace(/e$/, '') + 'ion'],
  ['ion',  st => st.replace(/ct$/, '') + 'tion'],
  ['sion', st => st.replace(/d$/, '') + 'sion'],
  ['sion', st => st + 'sion'],
  ['ment', st => st + 'ment'],
  ['ment', st => st.replace(/e$/, '') + 'ment'],
  ['ness', st => st + 'ness'],
  ['ness', st => st.replace(/y$/, 'i') + 'ness'],
  ['ity',  st => st + 'ity'],
  ['ity',  st => st.replace(/e$/, '') + 'ity'],
  ['ity',  st => st.replace(/le$/, '') + 'ity'],
  ['ity',  st => st.replace(/y$/, 'i') + 'ty'],
  ['ance', st => st + 'ance'],
  ['ance', st => st.replace(/e$/, '') + 'ance'],
  ['ence', st => st + 'ence'],
  ['ence', st => st.replace(/e$/, '') + 'ence'],
  ['th',   st => st + 'th'],
  ['age',  st => st + 'age'],
  ['age',  st => st.replace(/e$/, '') + 'age'],
  ['age',  st => st.replace(/y$/, 'i') + 'age'],
  ['ure',  st => st + 'ure'],
  ['dom',  st => st + 'dom'],
  ['dom',  st => st.replace(/e$/, '') + 'dom'],
  ['ship', st => st + 'ship'],
  ['hood', st => st + 'hood'],
  ['al',   st => st + 'al'],
  ['al',   st => st.replace(/e$/, '') + 'al'],
  ['al',   st => st.replace(/y$/, 'i') + 'al'],
  ['ive',  st => st + 'ive'],
  ['ive',  st => st.replace(/e$/, '') + 'ive'],
  ['ous',  st => st + 'ous'],
  ['ous',  st => st.replace(/e$/, '') + 'ous'],
  ['able', st => st + 'able'],
  ['able', st => st.replace(/e$/, '') + 'able'],
  ['able', st => st.replace(/y$/, 'i') + 'able'],
  ['less', st => st + 'less'],
  ['ful',  st => st + 'ful'],
  ['ful',  st => st.replace(/y$/, 'i') + 'ful'],
  ['ish',  st => st + 'ish'],
  ['ish',  st => st.replace(/e$/, '') + 'ish'],
  ['y',    st => st + 'y'],
  ['y',    st => st.replace(/e$/, '') + 'y'],
  ['y',    cvc],
  ['ize',  st => st + 'ize'],
  ['ize',  st => st.replace(/y$/, 'i') + 'ze'],
  ['ify',  st => st.replace(/e$/, '') + 'ify'],
  ['ify',  st => st.replace(/y$/, 'i') + 'fy'],
  ['en',   st => st + 'en'],
  ['en',   st => st.replace(/e$/, '') + 'en'],
  ['ly',   st => st + 'ly'],
  ['ly',   st => st.replace(/e$/, '') + 'ly'],
  ['ly',   st => st.replace(/y$/, 'i') + 'ly'],
  ['ly',   st => st.replace(/le$/, 'ly')],
  ['ing',  st => st + 'ing'],
];

// collect candidate pairs, then dedupe: same derived word keeps the LONGEST stem
const cand = []; // [stem, derived, tag]
for (const [tag, fn] of rules) {
  for (const st of set) {
    if (!/^[a-z]+$/.test(st) || st.length < 3) continue;
    let d;
    try { d = fn(st); } catch { continue; }
    if (!d || d === st || !set.has(d) || BAN.has(d) || SEMBAN.has(d)) continue;
    cand.push([st, d, tag]);
  }
}
const best = new Map(); // derived -> {stem, tag}
for (const [st, d, tag] of cand) {
  const prev = best.get(d);
  if (!prev || st.length > prev.stem.length || (st.length === prev.stem.length && st < prev.stem)) best.set(d, { stem: st, tag });
}

// inflection-only filters: adj/adv + -er is comparative; -ly needs adj/noun stem
const high = [], review = [];
for (const [d, { stem, tag }] of best) {
  const p = posOf[stem];
  if (tag === 'er' && (p === 'adj' || p === 'adv')) continue;          // taller = comparative
  if (tag === 'ly' && p === 'v') continue;
  const row = [stem, d, tag];
  (stem.length >= 5 ? high : review).push(row);
}
high.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
review.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

const fmt = rows => {
  const byTag = {};
  rows.forEach(p => { (byTag[p[2]] = byTag[p[2]] || []).push(p[0] + '/' + p[1]); });
  return Object.keys(byTag).sort().map(t => '  -' + t + ' (' + byTag[t].length + '): ' + byTag[t].join(' ')).join('\n');
};
console.log('HIGH (stem>=5):', high.length, '\n' + fmt(high));
console.log('\nREVIEW (stem 3-4):', review.length, '\n' + fmt(review));

if (process.argv.includes('--emit')) {
  const all = high.concat(review);
  fs.writeFileSync(path.join(__dirname, 'fam-extract.json'), JSON.stringify(all.map(p => [p[0], p[1]])));
  fs.writeFileSync(path.join(__dirname, 'fam-review-list.txt'), all.map((p, i) => p[0] + '/' + p[1]).join('\n') + '\n');
  console.log('\nwritten tools/fam-extract.json (' + all.length + ' pairs) + tools/fam-review-list.txt (one per line)');
}
