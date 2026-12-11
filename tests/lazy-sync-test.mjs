// word-beat 前端测试：voice 懒加载 + 同步码 UI 全流程（mock /api/wb-sync）+ 既有 7 用例回归
import { chromium } from 'file:///Users/baoxiehao/Workspace/Creation/cat-chores/node_modules/playwright/index.mjs';

const BASE = 'http://localhost:8137/index.html';
const results = [];
const rec = (name, pass, info) => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const killBrowser = () => { try { browser.close(); } catch {} };   // 杀父必须带子：超时/杀 node 不留孤儿 Chrome
process.on('exit', killBrowser); process.on('SIGINT', () => { killBrowser(); process.exit(130); }); process.on('SIGTERM', () => { killBrowser(); process.exit(143); });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));

// mock 同步 API：内存档案（模拟服务端合并后的返回——服务端逻辑已在 wbsync-test 18/18 验证过）
const kv = new Map();
let genN = 0;
await page.route('**/api/wb-sync**', async route => {
  const req = route.request();
  const u = new URL(req.url());
  const code = (u.searchParams.get('code') || '').toUpperCase();
  if (req.method() === 'POST') {
    const c = 'TEST' + String(++genN).padStart(2, '0');
    kv.set(c, JSON.stringify({ d: {}, at: Date.now() }));
    return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, code: c }) });
  }
  if (req.method() === 'GET') {
    const v = kv.get(code);
    if (!v) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'no-code' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: JSON.parse(v).d }) });
  }
  if (req.method() === 'PUT') {
    kv.set(code, JSON.stringify({ d: req.postDataJSON().data ?? req.postDataJSON(), at: Date.now() }));
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  }
  return route.fulfill({ status: 405, body: 'method' });
});

async function freshLoad() {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.WORDS_ALL && window.THEMES && window.ICON_PATHS && window.LVMAP', null, { timeout: 30000 });
}
const ev = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. 懒加载：boot 不拉 voice/index.json，startGame 后拉
{
  const fetched = [];
  page.on('request', rq => { if (rq.url().includes('voice/index.json')) fetched.push(rq.url()); });
  await freshLoad();
  const bootFetched = fetched.length;
  const idxBefore = await ev(() => ({ init: VOICE.init, idx: VOICE.idx === null }));
  await ev(() => { startGame(); });
  await page.waitForFunction('window.VOICE && VOICE.idx !== null', null, { timeout: 30000 }).catch(() => {});
  const idxAfter = await ev(() => ({ init: VOICE.init, hasIdx: VOICE.idx !== null, words: WORDS ? WORDS.length : -1 }));
  rec('懒加载: boot 零清单请求', bootFetched === 0, `boot 期请求=${bootFetched}`);
  rec('懒加载: startGame 后清单到位且局正常开', idxBefore.init === 0 && idxAfter.init === 1 && idxAfter.hasIdx && idxAfter.words > 0,
    `开局前 init=${idxBefore.init} 开局后 init=${idxAfter.init} idx=${idxAfter.hasIdx} 局长=${idxAfter.words}`);
}

// ---------- 2. 生成码：POST → 存码 → PUT 上行
{
  await freshLoad();
  await ev(() => { ACH.words['tiger'] = 1; saveAch(); settingsOpen = true; settingsTab = 5; setScroll = 0; });
  await ev(() => { syncAct('gen'); });
  await page.waitForFunction('window.syncBusy === false && window.syncMsg && window.syncMsg.indexOf("已生成") >= 0', null, { timeout: 8000 });
  const st = await ev(() => ({ code: syncCode, saved: JSON.parse(localStorage.getItem('wb-sync-code') || 'null'), msg: syncMsg }));   // 远端断言走 Node 侧 kv（evaluate 里看不到 Node 作用域）
  st.remoteWords = Object.keys(JSON.parse(kv.get(st.code)).d.ach.words).join(',');
  rec('生成: 码落地 + localStorage + 远端带本机词', st.code && st.saved === st.code && st.remoteWords.includes('tiger'),
    `code=${st.code} msg=${st.msg} 远端words=${st.remoteWords}`);
}

// ---------- 3. 导入：远端已有他机数据 → 本机合并生效（并集）→ 换绑
{
  await freshLoad();
  // 预置远端码 IMP01 带 5 个词 + 高分
  kv.set('ABD234', JSON.stringify({ d: { ach: { unlocked: {}, words: { cat: 1, dog: 1, pig: 1, sun: 1, moon: 1 }, defuseTotal: 9, games: 12, best: 300, total: 900, hist: [] }, pet: { sc: 0, fed: 0, last: 0 }, prog: {}, review: {}, known: { bear: 1 } }, at: Date.now() }));
  await ev(() => { ACH.words['tiger'] = 1; ACH.best = 120; saveAch(); settingsOpen = true; settingsTab = 5; setScroll = 0; });
  await page.evaluate(c => { window.__promptVal = c; window.prompt = () => window.__promptVal; }, 'abd234');   // 小写输入，验服务端式归一
  await ev(() => { syncAct('pull'); });
  await page.waitForFunction('window.syncBusy === false && window.syncMsg && window.syncMsg.indexOf("已收进") >= 0', null, { timeout: 8000 });
  const st = await ev(() => ({
    code: syncCode, localWords: Object.keys(ACH.words).sort().join(','), known: Object.keys(KNOWN).join(','),
    best: ACH.best, saved: JSON.parse(localStorage.getItem('wb-sync-code') || 'null'),
    msg: syncMsg,
  }));
  st.remoteHasTiger = Object.keys(JSON.parse(kv.get('ABD234')).d.ach.words).includes('tiger');   // Node 侧读 mock KV
  rec('导入: 本机并集生效（tiger+远端5词）', st.localWords === 'cat,dog,moon,pig,sun,tiger', `本机=${st.localWords}`);
  rec('导入: known 并集（bear）', st.known === 'bear', `known=${st.known}`);
  rec('导入: best 取高（300）', st.best === 300, `best=${st.best}`);
  rec('导入: 本机换绑到导入码 + 远端收到本机词', st.code === 'ABD234' && st.saved === 'ABD234' && st.remoteHasTiger,
    `码=${st.code} 远端含tiger=${st.remoteHasTiger}`);
}

// ---------- 4. 生成（有码再点）：本机新进度上行远端
{
  await freshLoad();
  kv.set('UPT234', JSON.stringify({ d: {}, at: Date.now() }));
  await ev(() => { syncCode = 'UPT234'; saveSyncCode(); ACH.words['newword'] = 1; saveAch(); settingsOpen = true; settingsTab = 5; setScroll = 0; });
  await ev(() => { syncAct('gen'); });
  await page.waitForFunction('window.syncBusy === false && window.syncMsg && window.syncMsg.indexOf("已发出") >= 0', null, { timeout: 8000 });
  const remote = JSON.parse(kv.get('UPT234')).d.ach.words;   // Node 侧读 mock KV
  rec('生成(再点): 本机新词到达远端', remote && remote.newword === 1, `远端words=${Object.keys(remote || {}).join(',')}`);
}

// ---------- 4b. 设置随码同步：远端 set.at 更新 → 输入后本机设置跟随
{
  await freshLoad();
  const REMOTE_AT = Date.now() - 60000;   // 毫秒级真实量级（小数字曾掩盖 int32 截断 bug）
  kv.set('SET678', JSON.stringify({ d: { ach: { unlocked: {}, words: {}, defuseTotal: 0, games: 0, best: 0, total: 0, hist: [] }, pet: { sc: 0, fed: 0, last: 0 }, prog: {}, review: {}, known: {}, set: { v: { difficulty: 3, bgm: 0, tick: 0 }, at: REMOTE_AT } }, at: Date.now() }));
  await ev(() => { settings.difficulty = 0; settings.bgm = 1; settingsAt = 0; });   // 模拟「从没动过设置」——不调 saveSet（它会把 at 刷成 now）
  await page.evaluate(() => { window.prompt = () => 'SET678'; });
  await ev(() => { syncAct('pull'); });
  await page.waitForFunction('window.syncBusy === false && window.syncMsg && window.syncMsg.indexOf("已收进") >= 0', null, { timeout: 8000 });
  const st = await ev(() => ({ diff: settings.difficulty, bgm: settings.bgm, grade: GRADE, caps: settings.keycaps, sat: settingsAt }));
  rec('设置同步: 输入后难度/音效跟随远端（L4）', st.diff === 3 && st.bgm === 0 && st.grade === 4 && st.caps === 1,
    `难度=${st.diff} bgm=${st.bgm} GRADE=${st.grade} keycaps=${st.caps}`);
  rec('设置同步: apply 带远端 at（收进不冒充作者）', st.sat === REMOTE_AT, `settingsAt=${st.sat} 期望=${REMOTE_AT}`);
}

// ---------- 4c. 「生成」icon 坐标命中（drawSyncIcon 左侧热区）
{
  await freshLoad();
  await ev(() => { ACH.words['iconhit'] = 1; saveAch(); settingsOpen = true; settingsTab = 5; setScroll = 0; });
  const hit = await ev(() => {
    const rows = tabRows(), b = panelBox();
    const i = rows.findIndex(r => r.key === 'syncCode');
    if (i < 0) return null;
    const ry = setRowCy(b, b.m, i);
    return { x: b.x + b.w - 74, y: ry };    // 生成 icon（左）中心，与绘制点同源
  });
  await page.evaluate(() => { window.onbeforeunload = null; window.__dialogSeen = 0; window.prompt = () => null; });   // prompt mock 防 headless 自动 dismiss 干扰
  await page.mouse.click(hit.x, hit.y);
  await page.waitForFunction('window.syncBusy === false && window.syncCode', null, { timeout: 8000 });
  const st = await ev(() => ({ code: syncCode, words: Object.keys(ACH.words).includes('iconhit') }));
  rec('icon 命中: 点「生成」建码并上行', !!st.code && st.words, `code=${st.code}`);
}

// ---------- 5. 取消导入：无文案残留、无请求副作用
{
  await freshLoad();
  await ev(() => { settingsOpen = true; settingsTab = 5; setScroll = 0; });
  await page.evaluate(() => { window.prompt = () => null; });
  await ev(() => { syncAct('pull'); });
  const st = await ev(() => ({ busy: syncBusy, msg: syncMsg }));
  rec('取消导入: busy 复位无残留', st.busy === false && st.msg === null, `busy=${st.busy} msg=${st.msg}`);
}

// ---------- 6. 首页朗读路径兜底：say() 触发懒加载
{
  await freshLoad();
  await ev(() => { window.__viFetch = 0; const of = window.fetch; window.fetch = function (u) { if (String(u).includes('voice/index.json')) window.__viFetch++; return of.apply(this, arguments); }; });
  await ev(() => { VOICE.init = 0; VOICE.idx = null; say('ok'); });   // say 兜底应重触发懒加载
  await page.waitForTimeout(400);
  const st = await ev(() => ({ init: VOICE.init, n: window.__viFetch }));
  rec('say() 兜底触发懒加载', st.init === 1 && st.n >= 1, `init=${st.init} 请求=${st.n}`);
}

// ---------- 7-13. 既有 7 用例回归 ----------
{ // boot 冒烟
  await freshLoad();
  const errs = pageErrors.splice(0);
  rec('回归 boot: 零 pageerror', errs.length === 0, errs.join('; ').slice(0, 100));
}
{ // B1 跳词刷新 resume
  await freshLoad();
  await ev(() => { startGame(); });
  const dealt = await ev(() => ({ len: WORDS.length }));
  await ev(() => { skipWord(); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.WORDS_ALL && window.THEMES && window.ICON_PATHS', null, { timeout: 30000 });
  await ev(() => { startGame(); });
  const resumed = await ev(() => ({ ix: wordIx, len: WORDS.length }));
  rec('回归 B1: 跳一词刷新后 resume ix=1', resumed.ix === 1 && resumed.len === dealt.len, `ix=${resumed.ix} len=${resumed.len}/${dealt.len}`);
}
{ // B2 主题局 retune conf 邻接
  await freshLoad();
  const prePair = await ev(() => {
    Math.random = (function () { let s = 42; return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })();
    settings.difficulty = 6; settings.runLen = 0; themeSel = '动物';
    REVIEW['cat'] = { s: 1, due: '2026-01-01' }; REVIEW['pig'] = { s: 1, due: '2026-01-01' }; saveReview();
    startGame();
    const conf = THEMES.conf, names = WORDS.map(w => w.word);
    for (const [a, b] of conf) { const ia = names.indexOf(a), ib = names.indexOf(b); if (ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1) return { a, b }; }
    return null;
  });
  await ev(() => { settings.runLen = 3; retuneRun(); });
  const post = await ev(([a, b]) => {
    const names = WORDS.map(w => w.word);
    const ia = names.indexOf(a), ib = names.indexOf(b);
    return { len: WORDS.length, adj: ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1 };
  }, [prePair ? prePair.a : '', prePair ? prePair.b : '']);
  rec('回归 B2: retune 后 conf 对仍相邻', !!prePair && post.adj && post.len === 20, `len=${post.len} adj=${post.adj}`);
}
{ // 排序回归 due 词置顶
  await freshLoad();
  const target = await ev(() => {
    const w = WORDS_ALL.find(w => (w.lv || 1) === 1);
    REVIEW[w.word] = { s: 1, due: '2026-01-01' }; saveReview();
    return w.word;
  });
  await ev(() => { startGame(); });
  const first = await ev(() => WORDS[0].word);
  rec('回归排序: due 词居局首', first === target, `${first} vs ${target}`);
}
{ // themePool 对账
  const bad = await ev(() => {
    settings.difficulty = 6;
    const ref = {};
    for (const g of THEMES.groups) ref[g.id] = WORDS_ALL.filter(w => w.th && w.th.indexOf(g.id) >= 0 && (w.lv || 1) <= 7).length;
    const out = [];
    for (const g of THEMES.groups) if (themePool(g.id).length !== ref[g.id]) out.push(g.id);
    return out;
  });
  rec('回归 themePool: 67 组对账一致', bad.length === 0, bad.join(','));
}
{ // deck 兜底不洗乱全表
  await freshLoad();
  const before = await ev(() => WORDS_ALL.map(w => w.word).join(','));
  await ev(() => { settings.difficulty = 99; startGame(); });
  const after = await ev(() => WORDS_ALL.map(w => w.word).join(','));
  const ran = await ev(() => state === 'play' && WORDS.length > 0);
  rec('回归 deck 兜底: 不洗乱全表且局照开', before === after && ran);
}

await browser.close();
const failed = results.filter(r => !r.pass);
console.log(`\n==== ${results.length - failed.length}/${results.length} 通过 ====`);
process.exit(failed.length ? 1 : 0);
