import { chromium } from 'file:///Users/baoxiehao/Workspace/Creation/cat-chores/node_modules/playwright/index.mjs';

const BASE = 'http://localhost:8137/index.html';
const results = [];
const rec = (name, pass, info) => { results.push({ name, pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
const killBrowser = () => { try { browser.close(); } catch {} };   // 杀父必须带子：超时/杀 node 不留孤儿 Chrome
process.on('exit', killBrowser); process.on('SIGINT', () => { killBrowser(); process.exit(130); }); process.on('SIGTERM', () => { killBrowser(); process.exit(143); });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));

async function freshLoad() {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.WORDS_ALL && window.THEMES && window.ICON_PATHS && window.LVMAP', null, { timeout: 30000 });
}
const ev = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. boot 冒烟
await freshLoad();
{
  const title = await page.title();
  const errs = pageErrors.splice(0);
  rec('boot: 加载零 pageerror', errs.length === 0 && !/^ERR/.test(title), `title=${title} errors=${errs.length}`);
}

// ---------- 2. B1 跳词后刷新 resume 保留
{
  await freshLoad();
  await ev(() => { window.Math_random_seed = null; startGame(); });
  const dealt = await ev(() => ({ w0: WORDS[0].word, ix: wordIx, len: WORDS.length }));
  await ev(() => { skipWord(); });
  const afterSkip = await ev(() => ({ ix: wordIx, known: !!KNOWN[window.__skipped || ''], runWords: JSON.parse(localStorage.getItem('wb-run')).words.length }));
  // 记下被跳的词
  const skipped = await ev(() => Object.keys(KNOWN)[0] || null);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.WORDS_ALL && window.THEMES && window.ICON_PATHS', null, { timeout: 30000 });
  await ev(() => { startGame(); });
  const resumed = await ev(() => ({ ix: wordIx, resumedLen: WORDS.length }));
  const ok = resumed.ix === 1 && resumed.resumedLen === dealt.len;
  rec('B1: 跳一词+刷新后 resume 保留（ix=1 而非重发）', ok,
    `跳前 len=${dealt.len} 跳后 ix=${afterSkip.ix} 刷新重开 ix=${resumed.ix} len=${resumed.resumedLen}（期望 ix=1 len=${dealt.len}）`);
}

// ---------- 3. B2 主题组局 retune 后 conf 邻接保持
{
  await freshLoad();
  const seeded = await ev(() => {
    Math.random = (function () { let s = 42; return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })();
    settings.difficulty = 6; settings.runLen = 0; themeSel = '动物';
    // cat/pig 置 due：排序置顶保证进局，injectConf 才有施力点
    REVIEW['cat'] = { s: 1, due: '2026-01-01' };
    REVIEW['pig'] = { s: 1, due: '2026-01-01' };
    saveReview();
    startGame();
    return { len: WORDS.length, head: WORDS.slice(0, 3).map(w => w.word) };
  });
  const prePair = await ev(() => {
    const conf = THEMES.conf, names = WORDS.map(w => w.word);
    for (const [a, b] of conf) {
      const ia = names.indexOf(a), ib = names.indexOf(b);
      if (ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1) return { a, b, ia };
    }
    return null;
  });
  await ev(() => { settings.runLen = 3; retuneRun(); });   // 5 词局 → 20 词局
  const postState = await ev(() => ({ len: WORDS.length }));
  const pairPost = await ev(([a, b]) => {
    const names = WORDS.map(w => w.word);
    const ia = names.indexOf(a), ib = names.indexOf(b);
    return { ia, ib, adjacent: ia >= 0 && ib >= 0 && Math.abs(ia - ib) === 1 };
  }, [prePair ? prePair.a : '', prePair ? prePair.b : '']);
  const ok = prePair && prePair.ia >= 0 && pairPost.adjacent && postState.len === 20;
  rec('B2: 主题组局改局长后 conf 对仍同局相邻', ok,
    `预调: ${prePair ? prePair.a + '/' + prePair.b + '@' + prePair.ia : '无相邻对(异常)'} 调后: len=${postState.len} ia=${pairPost.ia} ib=${pairPost.ib}`);
}

// ---------- 4. B3 词卡册两段确认按卡绑定
{
  await freshLoad();
  await ev(() => { ACH.words['tiger'] = 1; KNOWN['apple'] = 1; saveAch(); saveKnown(); state = 'book'; bookView = -1; window.bookScroll = 0; });
  await page.waitForTimeout(120);
  // 坐标扫描：在全页网格上用 cardAt 找两张卡的点位
  const pts = await ev(() => {
    const find = (word) => {
      for (let y = 120; y < H - 140; y += 12) for (let x = W / 2 - 300; x < W / 2 + 300; x += 12) {
        const c = cardAt(x, y);
        if (c && c.word === word) return { x, y };
      }
      return null;
    };
    return { a: find('apple'), b: find('tiger') };
  });
  let outcome = null;
  if (pts.a && pts.b) {
    await page.mouse.move(pts.a.x, pts.a.y); await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(150);
    await page.mouse.move(pts.b.x, pts.b.y); await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(250);
    outcome = await ev(() => ({ state, themeSel }));
  } else {
    outcome = { state: 'coords-miss', pts };
  }
  const ok = outcome.state === 'book';   // 修复后：B 卡只布防不开局；开局=bug 复现
  rec('B3: 已会卡布防不泄漏到另一张卡（点 tiger 卡不开局）', ok,
    `点击后 state=${outcome.state} themeSel=${JSON.stringify(outcome.themeSel)}（期望 book/null）`);
}

// ---------- 5. 排序语义回归：due 词置顶
{
  await freshLoad();
  const target = await ev(() => {
    const w = WORDS_ALL.find(w => (w.lv || 1) === 1);
    REVIEW[w.word] = { s: 1, due: '2026-01-01' }; saveReview();
    return w.word;
  });
  await ev(() => { startGame(); });
  const first = await ev(() => WORDS[0].word);
  rec('排序回归: due 回炉词仍居局首', first === target, `期望 ${target} 实得 ${first}`);
}

// ---------- 6. themePool 语义回归：67 组与基准实现逐一对账
{
  const lens = await ev(() => {
    settings.difficulty = 6;   // 与基准实现同一口径（默认档是 L1，不钉住会全表失配）
    const ref = {}, L7 = 7;
    for (const g of THEMES.groups) ref[g.id] = WORDS_ALL.filter(w => w.th && w.th.indexOf(g.id) >= 0 && (w.lv || 1) <= L7).length;
    const cur = {};
    for (const g of THEMES.groups) cur[g.id] = themePool(g.id).length;
    const bad = Object.keys(ref).filter(k => ref[k] !== cur[k]);
    return { bad, total: Object.keys(ref).length };
  });
  rec('themePool 回归: 67 组计数与基准一致', lens.bad.length === 0, `不一致组: ${JSON.stringify(lens.bad)}`);
}

// ---------- 7. deck 兜底不再原地洗牌 WORDS_ALL
{
  await freshLoad();
  const before = await ev(() => WORDS_ALL.map(w => w.word).join(','));
  await ev(() => { settings.difficulty = 99; startGame(); });
  const after = await ev(() => WORDS_ALL.map(w => w.word).join(','));
  const ran = await ev(() => state === 'play' && WORDS.length > 0);
  await ev(() => { settings.difficulty = 0; });
  rec('deck 兜底: 出界档不洗乱 WORDS_ALL 且局照常开', before === after && ran,
    before === after ? '词表顺序保持 ✓' : '词表顺序被洗乱 ✗');
}

await browser.close();
const failed = results.filter(r => !r.pass);
console.log(`\n==== ${results.length - failed.length}/${results.length} 通过 ====`);
process.exit(failed.length ? 1 : 0);
