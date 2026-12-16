// 数据管道端到端断言：从源头数据重算期望，与产物严格等值对比。
// 断言全部是「产物 == 源头重算」形态（不硬编码数字，扩表后自动跟随）——
// 链条上任何一步漏跑/顺序错（7884f8e 两轮实锤的静默坏）都会被这里抓住：
//   漏 build-themes → th 覆盖/悬挂引用断言挂；漏 fam-trim 二跑 → fam 不等值；
//   漏 roots-build → roots 不等值；漏 type-split → 5 大类残留；
//   漏 conf-build → conf 冲回内置 26 对，与源头重算不等值；漏 make-dump → dump 失同步。
// 用法：node tools/verify-data.cjs   （build-all.cjs 收尾自动跑；单独跑零成本秒级）
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const D = __dirname;

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes.json'), 'utf8'));
const wset = new Set(words.map(w => w.word));
let fails = 0;
const ok = m => console.log('  ✓ ' + m);
const bad = m => { console.log('  ✗ ' + m); fails++; };

// ---- 源头重算期望 ----
// conf = conf-final.json（人工）+ conf-extra.json（自动），无序对去重、两侧在词表，保出现顺序
const confExp = [];
{
  const seen = new Set();
  const manual = JSON.parse(fs.readFileSync(path.join(D, 'conf-final.json'), 'utf8'));
  const extraPath = path.join(D, 'conf-extra.json');
  const extra = fs.existsSync(extraPath) ? JSON.parse(fs.readFileSync(extraPath, 'utf8')) : [];
  for (const p of [...manual, ...extra]) {
    const key = p.slice().sort().join('|');
    if (seen.has(key) || !wset.has(p[0]) || !wset.has(p[1])) continue;
    seen.add(key); confExp.push([p[0], p[1]]);
  }
}
// fam = fam-base.json（基座）+ fam-final.json（增量）− fam-trim.json（同根裁剪）− 词表外
const famExp = [];
{
  const base = JSON.parse(fs.readFileSync(path.join(D, 'fam-base.json'), 'utf8'));
  const extra = JSON.parse(fs.readFileSync(path.join(D, 'fam-final.json'), 'utf8'));
  const trim = new Set(JSON.parse(fs.readFileSync(path.join(D, 'fam-trim.json'), 'utf8')).map(p => p.join('|')));
  const seen = new Set(); const ALL = [];
  for (const p of [...base, ...extra]) { const k = p.join('|'); if (!seen.has(k)) { seen.add(k); ALL.push(p); } }
  for (const p of ALL) if (!trim.has(p.join('|')) && wset.has(p[0]) && wset.has(p[1])) famExp.push([p[0], p[1]]);
}
// roots = roots-final.json 词表过滤、<2 成员丢弃、词数降序 + id 字典序（mEn 同 roots-build：roots-en.json 映射，缺文件缺省）
const rootsExp = [];
{
  const final = JSON.parse(fs.readFileSync(path.join(D, 'roots-final.json'), 'utf8'));
  const enMap = fs.existsSync(path.join(D, 'roots-en.json'))
    ? JSON.parse(fs.readFileSync(path.join(D, 'roots-en.json'), 'utf8')) : {};
  for (const [id, [m, ws]] of Object.entries(final)) {
    const w = ws.filter(x => wset.has(x));
    if (w.length >= 2) rootsExp.push({ id, m, mEn: enMap[id], w });
  }
  rootsExp.sort((a, b) => b.w.length - a.w.length || a.id.localeCompare(b.id));
}
// 词类 5 大类覆盖词集 = type-split slice-*.json 的词（type-split-build 的输入全景）
const sliceWords = new Set();
for (let i = 1; i <= 6; i++) {
  for (const e of JSON.parse(fs.readFileSync(path.join(D, 'type-split', 'slice-' + i + '.json'), 'utf8'))) sliceWords.add(e.word);
}

// ---- 断言 ----
console.log('verify-data：源头重算 vs 产物');
// 1) themes.json 四字段齐全（build-themes 重建时只写 groups/conf/fam，roots 靠 roots-build 补）
const keys = Object.keys(themes);
if (['groups', 'conf', 'fam', 'roots'].every(k => keys.includes(k))) ok('themes.json 四字段齐全: ' + keys.join(','));
else bad('themes.json 缺字段: ' + keys.join(','));

// 2) 词类 5 大类不残留（7884f8e 标志物）+ slice 词 th 已换子组
const OLD5 = ['动作', '功能词', '外观描述', '思考认知', '感受性格'];
const oldLeft = themes.groups.filter(g => OLD5.includes(g.id)).map(g => g.id);
if (!oldLeft.length) ok('词类 5 大类已拆子组（groups 无残留）');
else bad('5 大类残留 groups（type-split-build 没跑？）: ' + oldLeft.join(','));
const thOldLeft = sliceWords.size && words.filter(w => sliceWords.has(w.word) && (w.th || []).some(t => OLD5.includes(t))).length;
if (!thOldLeft) ok(`slice 词 ${sliceWords.size} 个 th 全部已换子组`);
else bad(`${thOldLeft} 个 slice 词的 th 还挂着 5 大类（type-split-build 没跑？）`);

// 3) conf/fam/roots 与源头重算严格等值（含顺序——主题页按数组序渲染）
for (const [name, exp, act] of [['conf', confExp, themes.conf], ['fam', famExp, themes.fam], ['roots', rootsExp, themes.roots]]) {
  if (JSON.stringify(exp) === JSON.stringify(act)) ok(`${name}: ${act.length} == 源头重算 ${exp.length}（严格等值）`);
  else bad(`${name} 不等值: 产物 ${act.length} vs 重算 ${exp.length}（漏跑对应 build 步？用 build-all.cjs 重建）`);
}

// 4) words.json 标注完整性：全词 th 非空、th 引用都在 groups、无零词组
const gids = new Set(themes.groups.map(g => g.id));
const noTh = words.filter(w => !w.th || !w.th.length).length;
const dangling = new Set(); const used = new Set();
for (const w of words) for (const t of (w.th || [])) { if (!gids.has(t)) dangling.add(t); used.add(t); }
const empty = themes.groups.map(g => g.id).filter(id => !used.has(id));
if (!noTh) ok(`words.json ${words.length} 词全部有 th 标注`);
else bad(`${noTh} 词无 th（build-themes.py 没跑？）`);
if (!dangling.size) ok('th 组引用无悬挂');
else bad('th 悬挂组引用（th 引用了 groups 没有的组）: ' + [...dangling].join(','));
if (!empty.length) ok('groups 无零词组');
else bad('零词组（组在 themes.json 但没词挂着）: ' + empty.join(','));

// 5) words-dump.json 与 words.json 同步（make-dump 派生）
const dump = JSON.parse(fs.readFileSync(path.join(D, 'words-dump.json'), 'utf8'));
let dumpOff = 0;
if (dump.words.length === words.length) {
  for (let i = 0; i < words.length; i++) {
    const a = words[i], b = dump.words[i];
    if (b.word !== a.word || b.zh !== a.zh ||
        JSON.stringify(b.syllables) !== JSON.stringify(a.syllables) ||
        JSON.stringify(b.sents) !== JSON.stringify(a.sents.map(s => ({ t: s.t, zh: s.zh })))) { dumpOff++; break; }
  }
}
if (!dumpOff) ok(`words-dump.json ${dump.words.length} 词与 words.json 同步`);
else bad('words-dump.json 与 words.json 失同步（改词表后没跑 make-dump.cjs？）');

// 6) voice 覆盖：缺失只警告不 fail（扩词后必然缺，直到跑 genvoice-incr.cjs 本地补齐）
const idxPath = path.join(ROOT, 'voice', 'index.json');
if (fs.existsSync(idxPath)) {
  const have = new Set(Object.keys(JSON.parse(fs.readFileSync(idxPath, 'utf8')).clips));
  let miss = 0;
  const cnt = t => { if (!have.has(t)) miss++; };
  for (const t of Object.values(dump.letters)) cnt(t);
  for (const w of dump.words) {
    [w.word, w.zh, w.syllables.join(' '), ...w.syllables, ...(w.hits || [])].forEach(cnt);
    w.sents.forEach(s => { cnt(s.t); cnt(s.zh); });
  }
  if (!miss) ok('voice/index.json 全覆盖 ' + have.size + ' clips');
  else console.log('  ⚠ voice 缺 ' + miss + ' 片段（扩词后正常，跑 node tools/genvoice-incr.cjs 本地补齐）');
}

console.log(fails ? `verify-data: ✗ ${fails} 项断言未过` : 'verify-data: ✓ 全部断言通过');
process.exit(fails ? 1 : 0);
