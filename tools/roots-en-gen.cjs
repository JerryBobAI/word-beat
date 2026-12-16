// EN 教学层 · 词根释义英化（2026-12-16）
// 范围：tools/roots-final.json 全部 193 条词根中文释义
// 产物：tools/roots-en.json  { root: gloss }（roots-build.cjs 合并进 themes.json roots[].mEn）
// 同 gloss-en-gen 管道：claude CLI 非交互、断点续跑、校验后落盘
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const OUT = path.join(__dirname, 'roots-en.json');
const BATCH = 100;

const final = JSON.parse(fs.readFileSync(path.join(__dirname, 'roots-final.json'), 'utf8'));
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

function bad(g) {
  if (typeof g !== 'string' || !g.trim()) return 'empty';
  const s = g.trim();
  if (s.length > 40) return 'too-long';
  if (s.length < 2) return 'too-short';
  if (!/^[a-zA-Z ,.'\-;]+$/.test(s)) return 'non-ascii';
  return null;
}

const todo = Object.keys(final).filter((id) => !(id in done) || bad(done[id]));
console.log(`目标 ${Object.keys(final).length} · 已完成 ${Object.keys(done).length} · 待生成 ${todo.length}`);

let fail = 0;
for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  const lines = batch.map((id) => `${id}: ${final[id][0]}`).join('\n');
  const prompt =
    `Translate each word-root meaning below into a short English gloss. Rules:\n` +
    `- At most 5 words, using simple vocabulary a 6-year-old understands\n` +
    `- Keep the same meaning as the Chinese; separate multiple senses with ";"\n` +
    `- Output ONLY a JSON object mapping root id to gloss, nothing else\n\n` +
    `Roots (id: Chinese meaning):\n${lines}`;
  const r = spawnSync('claude', ['-p', prompt, '--model', 'claude-haiku-4-5'], {
    encoding: 'utf8',
    timeout: 180000,
  });
  const out = (r.stdout || '').trim();
  const m = out.match(/\{[\s\S]*\}/);
  if (!m) {
    console.error(`批 ${i / BATCH + 1} 无 JSON 输出，跳过（${batch.length} 条）`);
    fail += batch.length;
    continue;
  }
  let map;
  try {
    map = JSON.parse(m[0]);
  } catch {
    console.error(`批 ${i / BATCH + 1} JSON 解析失败，跳过`);
    fail += batch.length;
    continue;
  }
  let ok = 0;
  for (const id of batch) {
    const why = bad(map[id]);
    if (why) {
      console.error(`  ${id}: 失败(${why}) ${JSON.stringify(map[id])}`);
      fail++;
    } else {
      done[id] = map[id].trim();
      ok++;
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
  console.log(`批 ${i / BATCH + 1}/${Math.ceil(todo.length / BATCH)}: +${ok} · 累计 ${Object.keys(done).length}`);
}
fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
console.log(`完成。成功 ${Object.keys(done).length}/${Object.keys(final).length}，失败 ${fail}（重跑本脚本续）`);
