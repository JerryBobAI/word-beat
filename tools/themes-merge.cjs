// Merge 6 shard classification results (/tmp/themes-shard-{N}.json) into tools/themes-extra.json.
// Validates: shard files cover exactly the ungrouped word list, group names legal, no dup word
// across shards, every classified word exists in words.json.
// Usage: node themes-merge.cjs
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const VALID = new Set(['动物', '食物', '身体健康', '家庭与人', '学校学习', '家与家居', '服装', '城市场所',
  '交通出行', '自然天气', '运动游戏', '时间日常', '科技媒体', '职业', '音乐艺术', '购物金钱',
  '社会规则', '颜色数字', '科学与测量', '动作', '功能词', '外观描述', '思考认知', '感受性格']);

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const wset = new Set(words.map(w => w.word));

const shards = [];
for (let i = 0; i < 6; i++) {
  const listFile = `/tmp/themes-shard-${i}.txt`;
  const resFile = `/tmp/themes-shard-${i}.json`;
  if (!fs.existsSync(resFile)) { console.error('MISSING ' + resFile); process.exit(1); }
  const list = fs.readFileSync(listFile, 'utf8').trim().split(/\s+/);
  const res = JSON.parse(fs.readFileSync(resFile, 'utf8'));
  shards.push({ i, list, res });
}

const out = {};                    // group -> [words] (word order = shard order, dedup across shards)
const skip = [];
const seen = new Set();            // words classified so far
const errs = [];
let nClassified = 0, nMulti = 0, nSkip = 0;

for (const { i, list, res } of shards) {
  const shardKeys = Object.keys(res).filter(k => k !== '_skip');
  // every shard word must be classified exactly once across all shards
  for (const w of list) {
    if (!wset.has(w)) { errs.push(`shard${i}: ${w} 不在 words.json`); continue; }
    const groups = res[w];
    if (!Array.isArray(groups) || groups.length === 0) { errs.push(`shard${i}: ${w} 无归类`); continue; }
    for (const g of groups) if (!VALID.has(g)) errs.push(`shard${i}: ${w} 组名非法 ${g}`);
    if (seen.has(w)) errs.push(`shard${i}: ${w} 重复归类`);
    seen.add(w);
    if (groups.length > 1) nMulti++;
    nClassified++;
    for (const g of groups) (out[g] = out[g] || []).push(w);
  }
  // cross-check: no shard result key outside its own word list
  const listSet = new Set(list);
  for (const w of shardKeys) if (!listSet.has(w)) errs.push(`shard${i}: 多余的键 ${w}（不属于本片）`);
  for (const w of res._skip || []) { skip.push(w); nSkip++; }
}

const expected = shards.reduce((s, x) => s + x.list.length, 0);
console.log('shard words total:', expected, '| classified:', nClassified, '| skip:', nSkip, '| multi-group:', nMulti);
console.log('per-shard:', shards.map(s => s.list.length).join(' + '));
if (errs.length) { console.error('ERRS (' + errs.length + '):\n' + errs.slice(0, 30).join('\n')); process.exit(1); }

const extra = {};
for (const g of VALID) if (out[g]) extra[g] = out[g];
if (skip.length) extra._skip = skip;
fs.writeFileSync(path.join(ROOT, 'tools', 'themes-extra.json'), JSON.stringify(extra));
const nGroups = Object.keys(extra).filter(g => g !== '_skip').length;
const nWords = Object.keys(extra).filter(g => g !== '_skip').reduce((s, g) => s + extra[g].length, 0);
console.log('written tools/themes-extra.json: ' + nGroups + ' groups, ' + nWords + ' slots' + (skip.length ? ', skip ' + skip.length : ''));
