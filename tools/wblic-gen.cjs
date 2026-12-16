// Family License 发码（2026-12-16）
// 生成 n 个兑换码写生产 KV（NOTES binding，wblic: 前缀）——激活走 /api/wblic（one-mac worker.js）
// 也可以走 worker 管理口（?admin=gen + X-WL-Key），本脚本是绕开 HTTP 的直写通道。
// 用法：node tools/wblic-gen.cjs [n]   （默认 10，上限 200）
// 注意：wrangler kv 命令默认打本地模拟库，必须 --remote 写真桶（2026-12-16 实锤纪律）
const { execFileSync } = require('child_process');

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // 与同步码同表——家长手抄不出错
const n = Math.min(200, Math.max(1, parseInt(process.argv[2] || '10', 10) || 10));

let ok = 0;
for (let i = 0; i < n; i++) {
  let core = '';
  for (let c = 0; c < 10; c++) core += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  const key = `wblic:WB${core}`;
  const val = JSON.stringify({ plan: 'family', used: null, sync: null, at: Date.now() });
  // execFileSync 参数数组：无 shell 参与，码值引号安全
  execFileSync('npx', ['wrangler', 'kv', 'key', 'put', key, val, '--binding=NOTES', '--remote'], {
    cwd: '/Users/baoxiehao/Workspace/Creation/one-mac',
    stdio: 'pipe',
  });
  console.log(`WB-${core.slice(0, 5)}-${core.slice(5)}`);
  ok++;
}
console.log(`完成：${ok} 个码已写生产 KV（NOTES wblic: 前缀）。发放时逐条寄给买家即可。`);
