// Validate tools/conf-final.json against words.json and inject `conf` into themes.json.
// Usage: node conf-build.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const wset = new Set(words.map(w => w.word));
const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'conf-final.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));

const unknown = [];
const ok = [];
for (const p of conf) {
  if (!Array.isArray(p) || p.length !== 2) { unknown.push('bad pair: ' + JSON.stringify(p)); continue; }
  if (!wset.has(p[0]) || !wset.has(p[1])) { unknown.push(p.join('/') + ' 不在词表'); continue; }
  ok.push([p[0], p[1]]);
}
console.log('conf pairs:', ok.length, '| dropped:', unknown.length ? unknown.join(', ') : 'none');
if (!ok.length) process.exit(1);

themes.conf = ok;
fs.writeFileSync(path.join(ROOT, 'themes.json'), JSON.stringify(themes));
console.log('written themes.json — keys:', Object.keys(themes).join(','));
