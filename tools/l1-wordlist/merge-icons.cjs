// Merge the 400-word expansion's icon path data into the game's icons.json.
// Existing entries win (old 251-word icons stay untouched); lucide beats AI on overlap (way).
const fs = require('fs'), path = require('path');
const D = __dirname;
const cur = JSON.parse(fs.readFileSync(path.join(D, '../../icons.json'), 'utf8'));
const lucide = JSON.parse(fs.readFileSync(path.join(D, 'icons-lucide-400.json'), 'utf8'));
const ai = {};
['ai-icons-food.json', 'ai-icons-people.json', 'ai-icons-things.json'].forEach(f => {
  Object.assign(ai, JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')));
});

let addedL = 0, addedA = 0, skipped = [];
// lucide first so it wins overlaps; strip the helper "icon" field — game reads paths only
for (const [w, e] of Object.entries(lucide)) {
  if (cur[w]) { skipped.push(w); continue; }
  cur[w] = { paths: e.paths };
  addedL++;
}
for (const [w, e] of Object.entries(ai)) {
  if (cur[w]) { skipped.push(w); continue; }
  cur[w] = e;
  addedA++;
}
fs.writeFileSync(path.join(D, '../../icons.json'), JSON.stringify(cur, null, 1));
console.log(`icons.json: ${Object.keys(cur).length} words (+${addedL} lucide, +${addedA} ai, skipped: ${skipped.join(', ')})`);

// sanity: every 400-list word that needs a path icon must now resolve
const map = fs.readFileSync(path.join(D, 'icon-map.cjs'), 'utf8');
const wl = JSON.parse(fs.readFileSync(path.join(D, 'wordlist-400.json'), 'utf8'));
const words400 = (wl.words || wl).map(x => x.word || x);
const missing = [];
for (const w of words400) {
  if (cur[w]) continue;
  const m = map.match(new RegExp(`(?:^|[\\s,])${w}:\\{(?:L|AI|SKIP|NUM)`));
  if (!m) missing.push(w + ' (no icon-map entry)');
  else if (!/{SKIP|NUM/.test(m[0])) missing.push(w + ' (map says L/AI but no path data)');
}
console.log(missing.length ? 'MISSING PATH DATA:\n' + missing.join('\n') : 'all 400 words resolve (path icon or badge)');
