// Generate tools/fam-trim.json: fam pairs whose two words share one root —
// the root round already brings both to the table, so the fam entry is redundant.
// Re-run after roots-final.json changes. Usage: node tools/fam-trim-gen.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));
const R = require('./roots-final.json');

const wordRoot = {};
for (const [id, [, ws]] of Object.entries(R)) for (const w of ws) wordRoot[w] = id;

const trim = [], keep = [];
for (const p of themes.fam) {
  const ra = wordRoot[p[0]], rb = wordRoot[p[1]];
  (ra && ra === rb ? trim : keep).push(p);
}

fs.writeFileSync(path.join(ROOT, 'tools', 'fam-trim.json'), JSON.stringify(trim));
console.log('fam:', themes.fam.length, '→ trim', trim.length, '| keep', keep.length);
console.log('trim 样例:', trim.slice(0, 8).map(p => p.join('/')).join(' '));
const base19 = [['teach','teacher'],['drive','driver'],['farm','farmer'],['build','building'],['engine','engineer'],['direct','direction'],['invent','invention'],['measure','measurement'],['treat','treatment'],['kind','kindness'],['help','helpful'],['wonder','wonderful'],['friend','friendly'],['love','lovely'],['feel','feeling'],['climb','climbing'],['dance','dancing'],['cross','crossing'],['meet','meeting']];
const baseTrim = trim.filter(p => base19.some(b => (b[0] === p[0] && b[1] === p[1]) || (b[1] === p[0] && b[0] === p[1])));
console.log('基座 19 对中被裁:', baseTrim.map(p => p.join('/')).join(' ') || 'none');
