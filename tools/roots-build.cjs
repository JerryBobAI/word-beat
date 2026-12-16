// Validate tools/roots-final.json against words.json and inject `roots` into themes.json.
// Every word must exist in the vocabulary; roots with <2 members are dropped with a warning.
// Usage: node roots-build.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const wset = new Set(words.map(w => w.word));
const final = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'roots-final.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));
// EN 教学层：词根释义英文映射（tools/roots-en.json，roots-en-gen.cjs 生成）——缺文件时 mEn 缺省，前端回退中文
const enMap = fs.existsSync(path.join(__dirname, 'roots-en.json'))
  ? JSON.parse(fs.readFileSync(path.join(__dirname, 'roots-en.json'), 'utf8')) : {};

const roots = [];
const unknown = [];
const dropped = [];
for (const [id, [m, ws]] of Object.entries(final)) {
  const ok = ws.filter(w => wset.has(w));
  for (const w of ws) if (!wset.has(w)) unknown.push(id + '/' + w);
  if (ok.length < 2) { dropped.push(id + '(' + ok.length + ')'); continue; }
  roots.push({ id, m, mEn: enMap[id], w: ok });
}
roots.sort((a, b) => b.w.length - a.w.length || a.id.localeCompare(b.id));

const nWords = roots.reduce((s, r) => s + r.w.length, 0);
console.log('roots kept:', roots.length, '| slots:', nWords,
  '| dropped(<3):', dropped.join(', ') || 'none',
  '| unknown words:', unknown.length);
if (unknown.length) console.log('UNKNOWN:\n' + unknown.join('\n'));
if (roots.length) {
  console.log('top:', roots.slice(0, 8).map(r => r.id + ':' + r.w.length).join(' '));
  console.log('tail:', roots.slice(-5).map(r => r.id + ':' + r.w.length).join(' '));
}

themes.roots = roots;
fs.writeFileSync(path.join(ROOT, 'themes.json'), JSON.stringify(themes));
console.log('written themes.json — keys:', Object.keys(themes).join(','));
