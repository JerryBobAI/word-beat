// Merge the L5 icon expansion (L6 expansion, words.json 3863->5397 gap) into the game's icons.json.
// Existing entries win; lucide beats AI on overlap. NUM/COLOR words stay out of
// icons.json on purpose (L5 has none anyway — game badge tables cover them).
// AI files are globbed (ai-icons-l6-*.json) so batch count can grow freely.
// Usage: node merge-icons-l6.cjs
const fs = require('fs'), path = require('path');
const D = __dirname;
const cur = JSON.parse(fs.readFileSync(path.join(D, '../../../icons.json'), 'utf8'));
const lucide = JSON.parse(fs.readFileSync(path.join(D, 'icons-lucide-l6.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(D, 'l6-icon-map.json'), 'utf8'));
const ai = {};
const AI_FILES = fs.readdirSync(D).filter(f => /^ai-icons-l6-\d+\.json$/.test(f)).sort();
if (!AI_FILES.length) { console.log('NO AI FILES (ai-icons-l6-*.json) — run the AI batches first'); process.exit(1); }
AI_FILES.forEach(f => Object.assign(ai, JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))));

let addedL = 0, addedA = 0;
const skipped = [];
// lucide first so it wins overlaps
for (const [w, e] of Object.entries(lucide)) {
  if (cur[w]) { skipped.push(w); continue; }
  cur[w] = { paths: e.paths };
  addedL++;
}
for (const [w, e] of Object.entries(ai)) {
  if (cur[w]) { skipped.push(w); continue; }
  if (!e.paths || !e.paths.length) { console.log('EMPTY PATHS (skipped):', w); continue; }
  cur[w] = { paths: e.paths };
  addedA++;
}
fs.writeFileSync(path.join(D, '../../../icons.json'), JSON.stringify(cur, null, 1));
console.log(`icons.json: ${Object.keys(cur).length - addedL - addedA} -> ${Object.keys(cur).length} words (+${addedL} lucide, +${addedA} ai${skipped.length ? `, skipped existing: ${skipped.join(', ')}` : ''})`);

// sanity: every map entry must resolve — L needs path data present, AI needs a file entry, SKIP is a badge
const miss = [];
for (const [w, m] of Object.entries(map)) {
  if (m.L && !cur[w]) miss.push(`${w} (L:${m.L} no data)`);
  else if (m.AI && !cur[w]) miss.push(`${w} (AI no entry)`);
}
console.log(miss.length ? 'MISSING:\n' + miss.join('\n') : `all ${Object.keys(map).length} words resolve (path icon or badge)`);
process.exit(miss.length ? 1 : 0);
