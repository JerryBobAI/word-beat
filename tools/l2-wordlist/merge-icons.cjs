// Merge the L2 944-word expansion's icon path data into the game's icons.json.
// Existing entries win (L1 icons stay untouched); lucide beats AI on overlap.
// Also verifies every one of the 944 words resolves (path icon, SKIP or NUM badge).
const fs = require('fs'), path = require('path');
const D = __dirname;
const cur = JSON.parse(fs.readFileSync(path.join(D, '../../icons.json'), 'utf8'));
const lucide = JSON.parse(fs.readFileSync(path.join(D, 'icons-lucide-l2.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(D, 'l2-icon-map.json'), 'utf8'));
const ai = {};
const AI_FILES = ['ai-icons-food.json', 'ai-icons-home.json', 'ai-icons-bio.json', 'ai-icons-verbs1.json', 'ai-icons-verbs2.json', 'ai-icons-adj.json'];
const missingFiles = AI_FILES.filter(f => !fs.existsSync(path.join(D, f)));
if (missingFiles.length) { console.log('MISSING AI FILES: ' + missingFiles.join(', ')); process.exit(1); }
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
  cur[w] = { paths: e.paths };
  addedA++;
}
fs.writeFileSync(path.join(D, '../../icons.json'), JSON.stringify(cur, null, 1));
console.log(`icons.json: ${Object.keys(cur).length - addedL - addedA} -> ${Object.keys(cur).length} words (+${addedL} lucide, +${addedA} ai${skipped.length ? `, skipped existing: ${skipped.join(', ')}` : ''})`);

// sanity: every map entry must resolve — L needs path data present, AI needs a file entry, SKIP/NUM are badges
const miss = [];
for (const [w, m] of Object.entries(map)) {
  if (m.L && !cur[w]) miss.push(`${w} (L:${m.L} no data)`);
  else if (m.AI && !cur[w]) miss.push(`${w} (AI no entry)`);
}
console.log(miss.length ? 'MISSING:\n' + miss.join('\n') : `all ${Object.keys(map).length} words resolve (path icon or badge)`);
