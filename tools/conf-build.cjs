// Validate tools/conf-final.json (人工审) + tools/conf-extra.json (自动挖掘) against words.json
// and inject `conf` into themes.json. Usage: node conf-build.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const wset = new Set(words.map(w => w.word));
const manual = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'conf-final.json'), 'utf8'));
const extraPath = path.join(ROOT, 'tools', 'conf-extra.json');
const extra = fs.existsSync(extraPath) ? JSON.parse(fs.readFileSync(extraPath, 'utf8')) : [];
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));

const unknown = [];
const seen = new Set(), ok = [];
function add(p, src) {
  if (!Array.isArray(p) || p.length !== 2) { unknown.push('bad pair(' + src + '): ' + JSON.stringify(p)); return; }
  const key = p.slice().sort().join('|');
  if (seen.has(key)) return;
  if (!wset.has(p[0]) || !wset.has(p[1])) { unknown.push(src + ' ' + p.join('/') + ' 不在词表'); return; }
  seen.add(key);
  ok.push([p[0], p[1]]);
}
manual.forEach(p => add(p, '人工'));
extra.forEach(p => add(p, '自动'));
console.log('conf pairs:', ok.length, '(人工', manual.length, '+ 自动', ok.length - manual.length, ') | dropped:', unknown.length ? unknown.join(', ') : 'none');
if (!ok.length) process.exit(1);

themes.conf = ok;
fs.writeFileSync(path.join(ROOT, 'themes.json'), JSON.stringify(themes));
console.log('written themes.json — keys:', Object.keys(themes).join(','));
