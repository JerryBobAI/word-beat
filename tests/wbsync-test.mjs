// /api/wb-sync worker 路由单测 — 内存 KV mock，零成本零部署
import worker from '/Users/baoxiehao/Workspace/Creation/one-mac/worker.js';

const store = new Map();
const env = { NOTES: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } } };
const URL0 = 'https://onemac.fun';
let pass = 0, fail = 0;
const rec = (name, ok, info) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const j = async (r) => ({ status: r.status, body: await r.json() });

// 1. 生成码
let r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync`, { method: 'POST' }), env));
rec('POST 生成返回 6 位码（无歧义字母表）', r.status === 201 && /^[2-9A-HJKMNP-Z]{6}$/.test(r.body.code), `code=${r.body.code}`);
const CODE = r.body.code;

// 2. GET 空档案
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`), env));
rec('GET 空档案返回 {data:{}}', r.status === 200 && JSON.stringify(r.body.data) === '{}');

// 3. GET 未知码 404
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=ZZZZZZ`), env));
rec('GET 未知码 404 no-code', r.status === 404 && r.body.error === 'no-code');

// 4. PUT 设备 A 数据
const devA = {
  ach: { unlocked: { clean: 1 }, words: { cat: 1, dog: 1 }, defuseTotal: 3, games: 5, best: 120, total: 400, hist: [{ ts: 1000, sc: 120 }] },
  pet: { sc: 10, fed: 30, last: 900 },
  prog: { 0: 40, 1: 10 },
  review: { cat: { s: 2, due: '2026-12-20' }, pig: { s: 1, due: '2026-12-15' } },
  known: { apple: 1 },
};
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: devA }),
}), env));
rec('PUT 返回合并结果', r.status === 200 && r.body.ok && r.body.data.known.apple === 1);

// 5. PUT 设备 B 数据（部分重叠）→ 并集 / max / due 更早者
const devB = {
  ach: { unlocked: { combo: 1 }, words: { pig: 1, sun: 1 }, defuseTotal: 7, games: 9, best: 200, total: 300, hist: [{ ts: 2000, sc: 200 }] },
  pet: { sc: 5, fed: 90, last: 800 },
  prog: { 0: 55, 2: 3 },
  review: { cat: { s: 1, due: '2026-12-18' }, moon: { s: 3, due: '2026-12-25' } },
  known: { bear: 1 },
};
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(devB),   // 也测裸 body（无 {data} 包装）兼容
}), env));
const m = r.body.data;
rec('ach.words 并集 A∪B', m.ach.words.cat === 1 && m.ach.words.pig === 1 && m.ach.words.sun === 1, Object.keys(m.ach.words).join(','));
rec('known 并集', m.known.apple === 1 && m.known.bear === 1);
rec('计数器 max（games/defuse/total）', m.ach.games === 9 && m.ach.defuseTotal === 7 && m.ach.total === 400, `games=${m.ach.games} defuse=${m.ach.defuseTotal} total=${m.ach.total}`);
rec('best 取高（200）', m.ach.best === 200);
rec('pet.fed max（90）', m.pet.fed === 90);
rec('prog 各档 max（0:55, 1:10, 2:3）', m.prog[0] === 55 && m.prog[1] === 10 && m.prog[2] === 3);
rec('review.cat 取 due 更早（12-18 B）', m.review.cat.due === '2026-12-18');
rec('review 双方独有词保留', m.review.pig.due === '2026-12-15' && m.review.moon.due === '2026-12-25');
rec('hist 按 ts 去重合并降序', m.ach.hist.length === 2 && m.ach.hist[0].ts === 2000);

// 6. 异形 payload 被闸掉
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify([1, 2, 3]),
}), env));
rec('PUT 数组 body 400 bad-data', r.status === 400 && r.body.error === 'bad-data');

// 7. 坏码
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=OO0!`), env));
rec('坏码 400 bad-code', r.status === 400 && r.body.error === 'bad-code');

// 8. hist 超 20 截断
const manyHist = Array.from({ length: 30 }, (_, i) => ({ ts: 100000 + i, sc: i }));
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: { ...devB, ach: { ...devB.ach, hist: manyHist } } }),
}), env));
rec('hist 30 条入库截 20', r.body.data.ach.hist.length === 20);

// 8b. set 合并：at 大者赢；平手跟随远端；坏 set 被闸
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: { v: { difficulty: 2 }, at: 500 } } }),   // 云端现在 set.at=500
}), env));
rec('set 合并：本机 at 更大赢', r.body.data.set.at === 500 && r.body.data.set.v.difficulty === 2);
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: { v: { difficulty: 0 }, at: 100 } } }),   // 来一个 at 更小的
}), env));
rec('set 合并：云端 at 大者保持（500）', r.body.data.set.at === 500 && r.body.data.set.v.difficulty === 2);
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: { v: { difficulty: 4 }, at: 500 } } }),   // 平手
}), env));
rec('set 合并：平手跟随远端（difficulty=4）', r.body.data.set.v.difficulty === 4);
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: 'oops' } }),   // 异形 set
}), env));
rec('set 异形被闸为 null/保留原值不炸', r.status === 200);

// 8d. set.at 毫秒级完整性：绝不能被 int32 截断（实锤：|0 使 2026-12-17 前后翻负、后写者赢整个反转）
const NOW = Date.now();
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: { v: { difficulty: 5 }, at: NOW } } }),
}), env));
rec('set.at 毫秒时间戳原样保存（不截断）', r.body.data.set.at === NOW, `at=${r.body.data.set.at} 期望=${NOW}`);
const NOW2 = NOW + 60000;
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
  method: 'PUT', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ data: { ...devB, set: { v: { difficulty: 6 }, at: NOW2 } } }),
}), env));
rec('set 毫秒 at 更大者赢', r.body.data.set.v.difficulty === 6 && r.body.data.set.at === NOW2, `difficulty=${r.body.data.set.v.difficulty}`);

// 8c. 读闸：GET per-IP 每日 100（独立额度，与写闸互不占）；404 固定延迟掐时序探测
{
  const ipHdr = { 'cf-connecting-ip': '9.9.9.9' };   // 独立 IP：不污染前面用例的默认 IP 额度
  const t0 = Date.now();
  r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=ZZZZZZ`, { headers: ipHdr }), env));
  rec('404 no-code 带固定延迟（>=45ms）', r.status === 404 && Date.now() - t0 >= 45, `${Date.now() - t0}ms`);
  let got429read = false, okN = 0;
  for (let i = 0; i < 101; i++) {
    const rr = await worker.fetch(new Request(`${URL0}/api/wb-sync?code=ZZZZZZ`, { headers: ipHdr }), env);   // 未知码=探测路径，404 计数
    if (rr.status === 429) { got429read = true; break; }
    okN++;
  }
  rec('GET 探测每日 100 次后读闸 429', got429read && okN === 99, `通过 ${okN} 次后触发（延迟用例已耗 1 次额度）`);
  r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, { headers: ipHdr }), env));
  rec('读闸满后合法读仍 200（命中不计数）', r.status === 200);
  r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
    method: 'PUT', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.9' },
    body: JSON.stringify({ data: devA }),
  }), env));
  rec('读闸满不影响写闸（额度独立）', r.status === 200);
}

// 9. 限流：连续 PUT 到 30 次后 429（前面已写若干次，直接数剩余）
let got429 = false;
for (let i = 0; i < 30; i++) {
  const rr = await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`, {
    method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data: devA }),
  }), env);
  if (rr.status === 429) { got429 = true; break; }
}
rec('per-IP 每日写限流触发 429', got429);

// 10. GET 不受写限流影响
r = await j(await worker.fetch(new Request(`${URL0}/api/wb-sync?code=${CODE}`), env));
rec('GET 不占写限流额度仍 200', r.status === 200);

console.log(`\n==== ${pass}/${pass + fail} 通过 ====`);
process.exit(fail ? 1 : 0);
