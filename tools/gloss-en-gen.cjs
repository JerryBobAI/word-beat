// EN 教学层 · 英文释义批量生成（2026-12-16）
// 范围：lv1-3（1390 词，免费档+early 档先行），走 claude CLI 非交互（用户登录态，无需 API key）
// 产物：tools/gloss-en.json  { word: gloss }
// 断点续跑：已生成的词跳过，中断重跑即可；--retry-bad 只重试上次校验失败的词
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'gloss-en.json');
const BATCH = 80;

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'words.json'), 'utf8'));
// GLOSS_ONLY=a,b,c 环境变量：只跑指定词（试跑/补败词用），缺省全量 lv1-3
const only = process.env.GLOSS_ONLY ? new Set(process.env.GLOSS_ONLY.split(',').map((s) => s.trim())) : null;
const targets = words.filter((w) => w.lv != null && w.lv <= 3 && (!only || only.has(w.word))).map((w) => w.word);
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

// 校验：儿童友好短句的机器可断言边界（语义质量靠 prompt + 抽查）
function bad(w, g) {
  if (typeof g !== 'string' || !g.trim()) return 'empty';
  const s = g.trim();
  if (s.length > 60) return 'too-long';
  if (s.length < 4) return 'too-short';
  if (!/^[a-zA-Z0-9 ,.'\-;]+$/.test(s)) return 'non-ascii';
  // 循环释义：gloss 里出现目标词本身或其简单变形（tiger→"a tiger"）
  const stem = w.replace(/(ies|es|s|ing|ed)$/, '');
  if (new RegExp(`\\b${stem}`, 'i').test(s)) return 'circular';
  return null;
}

const todo = targets.filter((w) => !(w in done) || bad(w, done[w]));
console.log(`目标 ${targets.length} · 已完成 ${Object.keys(done).length} · 待生成 ${todo.length}`);

let fail = 0;
for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  const prompt =
    `Generate a kid-friendly one-line gloss (short definition) for each English word below. Rules:\n` +
    `- At most 8 words, using simple vocabulary a 6-year-old understands\n` +
    `- NEVER use the word itself or its variants in the gloss (no "tiger: a big tiger")\n` +
    `- Output ONLY a JSON object mapping word to gloss, nothing else\n\n` +
    `Words: ${batch.join(', ')}`;
  const r = spawnSync('claude', ['-p', prompt, '--model', 'claude-haiku-4-5'], {
    encoding: 'utf8',
    timeout: 180000,
  });
  const out = (r.stdout || '').trim();
  const m = out.match(/\{[\s\S]*\}/);
  if (!m) {
    console.error(`批 ${i / BATCH + 1} 无 JSON 输出，跳过（${batch.length} 词）`);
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
  for (const w of batch) {
    const g = map[w];
    const why = bad(w, g);
    if (why) {
      console.error(`  ${w}: 失败(${why}) ${JSON.stringify(g)}`);
      fail++;
    } else {
      done[w] = g.trim();
      ok++;
    }
  }
  fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
  console.log(`批 ${i / BATCH + 1 + 0}/${Math.ceil(todo.length / BATCH)}: +${ok} · 累计 ${Object.keys(done).length}`);
}
fs.writeFileSync(OUT, JSON.stringify(done, null, 1));
console.log(`完成。成功 ${Object.keys(done).length}/${targets.length}，失败 ${fail}（重跑本脚本续）`);
