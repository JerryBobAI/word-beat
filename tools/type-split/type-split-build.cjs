// Merge tools/type-split/assign-*.json into words.json + themes.json:
// the five coarse type groups (动作/思考认知/感受性格/外观描述/功能词) are
// replaced by 34 ≤100-word subgroups. Words keep every other theme id.
// Usage: node type-split-build.cjs [--dry]
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const DRY = process.argv.includes('--dry');

const ICONS = { '动作': 'run', '功能词': 'letter', '外观描述': 'eye', '思考认知': 'brain', '感受性格': 'happy' };
const OLD = Object.keys(ICONS);
const SUBS_OF = {};   // 子组 id → 所属老组（继承 icon + 校验）
for (const [sub, old] of Object.entries({
  // 动作 11
  '移动出行': '动作', '手部操作': '动作', '沟通表达': '动作', '日常家务': '动作', '身体反应': '动作',
  '社交行为': '动作', '建造修理': '动作', '冲突破坏': '动作', '感知觉': '动作', '消费交易': '动作', '抽象行为': '动作',
  // 思考认知 6
  '记忆注意': '思考认知', '判断评价': '思考认知', '想象创造': '思考认知', '学习理解': '思考认知', '观点态度': '思考认知', '探究解决': '思考认知',
  // 感受性格 5
  '快乐积极': '感受性格', '难过消极': '感受性格', '惊恐惊讶': '感受性格', '情绪状态': '感受性格', '性格特质': '感受性格',
  // 外观描述 6
  '大小长短': '外观描述', '形状质感': '外观描述', '明暗色彩': '外观描述', '好坏评价': '外观描述', '人的外观': '外观描述', '新旧程度': '外观描述',
  // 功能词 6
  '代词': '功能词', '介词方位': '功能词', '连词疑问': '功能词', '情态助动': '功能词', '程度方式副词': '功能词', '感叹交际': '功能词',
  // 第二轮细分 11（SPEC2，超编组分拣产物）
  '变化过程': '动作', '致使因果': '动作', '程度副词': '功能词', '时间频率副词': '功能词', '能力才智': '感受性格',
  '比较选择': '思考认知', '信任怀疑': '思考认知', '材质触感': '外观描述', '空间名词': '功能词', '正面评价': '外观描述', '负面评价': '外观描述',
  // 第三轮终裁 3（SPEC3）
  '概念抽象': '思考认知', '性格负面': '感受性格', '发声喊叫': '动作',
})) SUBS_OF[sub] = old;

// 1) merge every assign batch
const assign = {};
const conflicts = [];
for (const f of fs.readdirSync(__dirname).filter(f => /^assign-\d-\d\.json$/.test(f)).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
  for (const [w, sub] of Object.entries(m)) {
    if (assign[w] && assign[w] !== sub) conflicts.push(w + ': ' + assign[w] + ' vs ' + sub + ' (' + f + ')');
    assign[w] = sub;
  }
}
if (conflicts.length) { console.log('CONFLICTS:\n' + conflicts.join('\n')); process.exit(1); }

// 1b) round-2/3 override batches take precedence (SPEC2/SPEC3 redistribution) —
// 后轮是前轮之上的再挪动，同词冲突时文件序靠后的赢（三轮修二轮的落点），不算错误
const overrides = {};
let moved2 = 0, superseded = 0;
for (const f of fs.readdirSync(__dirname).filter(f => /^override-\d\.json$/.test(f)).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
  for (const [w, sub] of Object.entries(m)) {
    if (!assign[w] && !overrides[w]) { console.log('OVERRIDE for unknown word: ' + w); process.exit(1); }
    if (overrides[w]) superseded++;
    overrides[w] = sub;
    moved2++;
  }
}
Object.assign(assign, overrides);
console.log('overrides:', moved2, '词（其中后轮改判', superseded, '词）');

// 1c) 待定词兜底（2026-12-08 人工裁定，泛指词就近归家族组）
assign['thing'] = '代词';      // something/anything/nothing 家族词根
assign['part'] = '介词方位';   // side/front/position 空间关系家族
assign['f'] = '感叹交际';      // 单字母发声位（同 mm/oh）

// 2) coverage against the slices
const expected = {};
for (let i = 1; i <= 6; i++) {
  const slice = JSON.parse(fs.readFileSync(path.join(__dirname, 'slice-' + i + '.json'), 'utf8'));
  for (const e of slice) expected[e.word] = true;
}
const missing = Object.keys(expected).filter(w => !assign[w]);
const extra = Object.keys(assign).filter(w => !expected[w]);
const pending = Object.keys(assign).filter(w => assign[w] === '待定');
console.log('expected:', Object.keys(expected).length, '| assigned:', Object.keys(assign).length,
  '| missing:', missing.length ? missing.join(' ') : 'none',
  '| extra:', extra.length ? extra.join(' ') : 'none',
  '| 待定:', pending.length ? pending.join(' ') : 'none');
if (missing.length) process.exit(1);

// 3) subgroup sizes
const sizes = {};
for (const w of Object.keys(assign)) {
  const sub = assign[w];
  if (sub !== '待定' && !SUBS_OF[sub]) { console.log('UNKNOWN subgroup: ' + sub + ' ← ' + w); process.exit(1); }
  sizes[sub] = (sizes[sub] || 0) + 1;
}
console.log('\n子组词数:');
for (const sub of Object.keys(SUBS_OF)) console.log('  ' + sub + ': ' + (sizes[sub] || 0) + (sizes[sub] > 100 ? '  ← 超100!' : ''));
const over = Object.keys(SUBS_OF).filter(s => (sizes[s] || 0) > 100);
if (over.length) { console.log('超 100 的组: ' + over.join(', ')); process.exit(1); }

if (DRY) { console.log('\n[dry] 未写文件'); process.exit(0); }

// 4) words.json: swap the old group id for its subgroup on every hit word
const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
let swapped = 0;
for (const w of words) {
  if (!w.th) continue;
  const hit = OLD.filter(g => w.th.indexOf(g) >= 0);
  if (!hit.length) continue;
  const sub = assign[w.word];
  if (!sub || sub === '待定') continue;   // 待定词保留老组标签，人工兜底后再跑
  w.th = w.th.filter(t => OLD.indexOf(t) < 0);
  if (w.th.indexOf(sub) < 0) w.th.push(sub);
  swapped++;
}

// 5) themes.json: drop the five old groups, add 34 subgroups (SPEC order)
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));
themes.groups = themes.groups.filter(g => OLD.indexOf(g.id) < 0);
for (const sub of Object.keys(SUBS_OF)) {
  if (!themes.groups.find(g => g.id === sub)) themes.groups.push({ id: sub, kind: 'type', icon: ICONS[SUBS_OF[sub]] });
}

fs.writeFileSync(path.join(ROOT, 'words.json'), JSON.stringify(words));
fs.writeFileSync(path.join(ROOT, 'themes.json'), JSON.stringify(themes));
console.log('\nswapped:', swapped, '词 | groups:', themes.groups.length, '| written.');
