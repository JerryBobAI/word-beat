// 数据管道单一入口：按唯一正确顺序重建全部数据产物 + 端到端断言。
// 背景（7884f8e 两轮实锤）：build-themes.py 是重建型——重跑就冲掉 roots、conf 冲回内置 26 对、
// 词类 48 子组冲回 5 大类；顺序原本只活在注释和记忆里，漏跑/倒序即静默坏。
// 本脚本把顺序固化 + 收尾 verify-data.cjs 用「源头重算 vs 产物」断言兜底。
// 用法：
//   node tools/build-all.cjs            # 全链条重建 + 断言（全本地零 API，秒级）
//   node tools/build-all.cjs --verify   # 只断言不重建（快速自检，npm test 亦含）
// 改词表/词根/标注源头（themes-extra/fam-base/fam-final/fam-trim/roots-final/conf-*/type-split）
// 后跑一次即可；扩词后补语音另跑 node tools/genvoice-incr.cjs（本地 say 合成，只补缺失）。
const { spawnSync } = require('child_process'), path = require('path');
const D = __dirname;

const STEPS = [
  ['build-themes.py', 'python3', '重建 th 标注 + groups/fam/conf（随后 roots/词类子组/conf 依次补回）'],
  ['fam-trim-gen.cjs', 'node', '全量重算同根冗余 fam-trim（源头重算，绝不读 themes.json）'],
  ['build-themes.py', 'python3', '二跑：fam 按新 trim 表过滤落盘'],
  ['roots-build.cjs', 'node', '补回 roots 表（上一步被 build-themes 冲掉）'],
  ['type-split/type-split-build.cjs', 'node', '词类 5 大类拆 48 子组（内含 coverage/超编断言）'],
  ['conf-build.cjs', 'node', 'conf 全量注入（人工 + 自动 = 322，替换内置老 26 对）'],
  ['make-dump.cjs', 'node', 'words-dump.json 从 words.json 重新派生'],
  ['verify-data.cjs', 'node', '端到端断言：源头重算 vs 产物严格等值'],
];

const verifyOnly = process.argv.includes('--verify');
const steps = verifyOnly ? STEPS.filter(s => s[0] === 'verify-data.cjs') : STEPS;
if (verifyOnly) console.log('build-all --verify：只断言不重建\n');

let failed = null;
for (const [rel, bin, why] of steps) {
  console.log(`\n──── tools/${rel} ─ ${why}`);
  const r = spawnSync(bin, [path.join(D, rel)], { stdio: 'inherit' });
  if (r.status !== 0) { failed = rel; break; }
}
if (failed) { console.error(`\n✗ build-all 中止于 ${failed}（上一步产物有问题，修源头后重跑）`); process.exit(1); }
console.log(`\n✓ build-all ${verifyOnly ? '断言' : '全链条重建 + 断言'}通过（${steps.length} 步）`);
