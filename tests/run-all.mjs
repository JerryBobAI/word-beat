// 测试总入口：npm test — 起 8137 静态服务 → 依次跑 worker 单测 + 前端两套 → 收尾
import { spawn, spawnSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..');

// Playwright 借用 cat-chores 的 node_modules（本机无全局装包；ESM import 不认 NODE_PATH，脚本内是绝对路径 import）
// 若机器路径不同，改各测试文件头部的 import 行即可
const server = spawn('python3', ['-m', 'http.server', '8137'], { cwd: REPO, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
process.on('SIGINT', () => { kill(); process.exit(130); });
process.on('SIGTERM', () => { kill(); process.exit(143); });

// 等端口就绪（最多 5s）
let up = false;
for (let i = 0; i < 25 && !up; i++) {
  await new Promise(r => setTimeout(r, 200));
  const probe = spawnSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '1', 'http://localhost:8137/index.html'], { encoding: 'utf8' });
  up = probe.stdout.trim() === '200';
}
if (!up) { console.error('8137 起服务失败'); process.exit(1); }

// 末位是数据管道断言（tools/verify-data.cjs，绝对路径直接跑）：源头重算 vs 产物严格等值，
// 词库数据静默坏（7884f8e 实锤类）在这里现形
const suites = ['wbsync-test.mjs', 'fix-test.mjs', 'lazy-sync-test.mjs', 'cz-order-test.mjs', join(REPO, 'tools', 'verify-data.cjs')];
let failed = 0;
for (const s of suites) {
  console.log(`\n──── ${basename(s)} ────`);
  const r = spawnSync('node', [resolve(HERE, s)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
console.log(failed ? `\n✗ ${failed} 套件未通过` : '\n✓ 全部套件通过');
process.exit(failed ? 1 : 0);
