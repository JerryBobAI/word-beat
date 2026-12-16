// EN 教学层 · 把 tools/gloss-en.json 的英文释义合并进 words.json（gEn 字段）（2026-12-16）
// 只对词表内匹配的词注入；未生成的词保持无 gEn（前端 glossOf 回退 zh）
// Usage: node gloss-merge.cjs
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const gloss = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'gloss-en.json'), 'utf8'));

const wset = new Map(words.map((w) => [w.word, w]));
let hit = 0;
const missed = [];
for (const [word, g] of Object.entries(gloss)) {
  const w = wset.get(word);
  if (!w) { missed.push(word); continue; }
  if (w.gEn !== g) { w.gEn = g; hit++; }
}

const withEn = words.filter((w) => w.gEn).length;
fs.writeFileSync(path.join(ROOT, 'words.json'), JSON.stringify(words));
console.log(`合并 ${hit} 条 · 词表内带 gEn 总数 ${withEn}/${words.length}${missed.length ? ' · 词表外(丢弃): ' + missed.join(',') : ''}`);
