// hero 标题 zh 行逐词色回归：czUnits 拼装必须逐字还原 curSent.zh（2026-12-12 用户实锤：
// 句子整句翻译是对的，标题位置按 cz 数组序拼出来语序错乱/缺词——cz 片段本就是整句的精确子串，
// 渲染层按片段在 zh 里的真实位置排版即可既对又保逐词色；平铺失败（重叠片段）整句退灰行）
// 依赖：Playwright + 8137（run-all 起服务）
import { chromium } from 'file:///Users/baoxiehao/Workspace/Creation/cat-chores/node_modules/playwright/index.mjs';

const BASE = 'http://localhost:8137/index.html';
const rec = (n, p, i) => console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${i ? '  — ' + i : ''}`);
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const killBrowser = () => { try { browser.close(); } catch {} };   // 杀父必须带子：超时/杀 node 不留孤儿 Chrome
process.on('exit', killBrowser); process.on('SIGINT', () => { killBrowser(); process.exit(130); }); process.on('SIGTERM', () => { killBrowser(); process.exit(143); });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.WORDS_ALL && window.THEMES', null, { timeout: 30000 });

// 全量走查：每个带 cz 的句子经 buildChart 后，标题行必须逐字等于整句翻译
const audit = await page.evaluate(() => {
  WORDS = Object.values(WORDS_ALL).slice(0, 3); wordIx = 0;   // seedRain 读 WORDS[wordIx]——塞最小 deck 供裸调用
  let total = 0, mismatch = 0, fallback = 0, noZh = 0, colourable = 0;
  const bad = [];
  for (const key in WORDS_ALL) {
    const e = WORDS_ALL[key];
    for (const s of (e.sents || [])) {
      if (!s.cz || !s.cz.length) continue;
      total++;
      if (!s.zh) { noZh++; continue; }
      curSent = s;
      const ws = sentenceWords(s.t);
      const tones = ws.map((_, k) => (k + 1) % PENTA.length);
      buildChart(ws, 'sentence', tones);
      if (!czUnits.length) { fallback++; continue; }   // 空平铺失败 → 退 drawZhWrapped 灰行（画的就是整句，天然对）
      const got = czUnits.map(u => u.txt).join('');
      if (got !== s.zh) { mismatch++; if (bad.length < 5) bad.push({ word: e.word, en: s.t, want: s.zh, got: got }); }
      if (czUnits.some(u => u.wi >= 0)) colourable++;
    }
  }
  return { total, mismatch, fallback, noZh, colourable, bad };
});
console.log(`共 ${audit.total} 句 · 逐字还原失败 ${audit.mismatch} · 退灰行 ${audit.fallback} · 无 zh ${audit.noZh} · 仍有逐词色 ${audit.colourable}`);
rec('标题行逐字等于整句翻译', audit.mismatch === 0, JSON.stringify(audit.bad));
rec('退灰行率 ≤1.5%（逐词色不能悄悄蒸发）', audit.fallback / audit.total <= 0.015, `${((100 * audit.fallback) / audit.total).toFixed(2)}%`);

// 抽查实锤句：hamburger 的乱序案例（修复前拼出「他叠了芝士在汉堡胚上」）
const spot = await page.evaluate(() => {
  for (const key in WORDS_ALL) {
    const e = WORDS_ALL[key];
    if (e.word !== 'hamburger') continue;
    const s = e.sents.find(x => /stacked cheese/.test(x.t));
    if (!s) return null;
    curSent = s;
    const ws = sentenceWords(s.t);
    buildChart(ws, 'sentence', ws.map((_, k) => (k + 1) % PENTA.length));
    return { want: s.zh, got: czUnits.map(u => u.txt).join('') };
  }
  return null;
});
rec('抽查 hamburger 语序', !!spot && spot.got === spot.want, spot ? `want=${spot.want} got=${spot.got}` : '句子没找到');

// 回归护栏：echo 跟读的 chunk zh 仍走 cz 数据（本修复只动标题拼装，不动数据消费）
const echo = await page.evaluate(() => {
  for (const key in WORDS_ALL) {
    const e = WORDS_ALL[key];
    const s = (e.sents || []).find(x => x.cz && x.cz.length >= 2);
    if (!s) continue;
    return { c0: czChunkTxt(s.cz, 0), c1: czChunkTxt(s.cz, 1), full: s.zh };
  }
  return null;
});
rec('echo chunk zh 不受影响', !!echo && echo.c0 !== null, echo ? `c0=${echo.c0} c1=${echo.c1}` : '没找到样例');

const errs = pageErrors.splice(0);
rec('全程零 pageerror', errs.length === 0, errs.slice(0, 3).join(' | '));

const failed = [audit.mismatch === 0, audit.fallback / audit.total <= 0.015, !!spot && spot.got === spot.want, !!echo && echo.c0 !== null, errs.length === 0].filter(x => !x).length;
console.log(failed === 0 ? '\n全部通过' : `\n${failed} 项失败`);
process.exit(failed === 0 ? 0 : 1);
