// Generate tools/fam-trim.json: fam pairs whose two words share one root —
// the root round already brings both to the table, so the fam entry is redundant.
// 全量重算：源 = 基座 19 对 + fam-final.json（与 build-themes.py 的 FAM 构造一致）——
// 不能读 themes.json（那里已被上轮 trim 过滤，覆盖写会把旧裁剪对放回来，实锤 2026-12-08：trim 308→6、fam 反弹 1050）
// Re-run after roots-final.json changes. Usage: node tools/fam-trim-gen.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const R = require('./roots-final.json');
const extra = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'fam-final.json'), 'utf8'));

const base19 = [['teach','teacher'],['drive','driver'],['farm','farmer'],['build','building'],['engine','engineer'],['direct','direction'],['invent','invention'],['measure','measurement'],['treat','treatment'],['kind','kindness'],['help','helpful'],['wonder','wonderful'],['friend','friendly'],['love','lovely'],['feel','feeling'],['climb','climbing'],['dance','dancing'],['cross','crossing'],['meet','meeting']];
const seen = new Set(base19.map(p => p.join('|')));
const ALL = [...base19];
for (const p of extra) { const k = p.join('|'); if (!seen.has(k)) { seen.add(k); ALL.push(p); } }

const wordRoot = {};
for (const [id, [, ws]] of Object.entries(R)) for (const w of ws) wordRoot[w] = id;

const trim = [], keep = [];
for (const p of ALL) {
  const ra = wordRoot[p[0]], rb = wordRoot[p[1]];
  (ra && ra === rb ? trim : keep).push(p);
}

fs.writeFileSync(path.join(ROOT, 'tools', 'fam-trim.json'), JSON.stringify(trim));
console.log('fam 全集:', ALL.length, '→ trim', trim.length, '| keep', keep.length);
console.log('trim 样例:', trim.slice(0, 8).map(p => p.join('/')).join(' '));
const baseTrim = trim.filter(p => base19.some(b => (b[0] === p[0] && b[1] === p[1]) || (b[1] === p[0] && b[0] === p[1])));
console.log('基座 19 对中被裁:', baseTrim.map(p => p.join('/')).join(' ') || 'none');
