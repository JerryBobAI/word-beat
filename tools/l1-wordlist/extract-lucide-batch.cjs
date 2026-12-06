// lucide-static 批量拉取+转换: icon-map.cjs 的 L 目标 → word icons; 404 落 AI 池
const fs = require('fs'), path = require('path');
const targets = JSON.parse(fs.readFileSync(path.join(__dirname, 'lucide-targets.json'), 'utf8'));
const wordMap = require('./icon-map.cjs');
const BASE = 'https://unpkg.com/lucide-static@0.469.0/icons/';
function circleToPath(c) {
  const cx = +c.cx, cy = +c.cy, r = +c.r;
  if (c.fill === 'currentColor' && r <= 1) return 'M' + cx + ' ' + cy + 'h.01';
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}
function svgToPaths(svg) {
  const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"/g)].map(m => m[1]);
  const circles = [...svg.matchAll(/<circle([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return circleToPath(at);
  });
  return paths.concat(circles);
}
async function fetchOne(name) {
  const r = await fetch(BASE + name + '.svg');
  if (!r.ok) throw new Error(name + ' -> HTTP ' + r.status);
  return svgToPaths(await r.text());
}
(async () => {
  const miss = [], out = {};
  const CONC = 12;
  for (let i = 0; i < targets.length; i += CONC) {
    const chunk = targets.slice(i, i + CONC);
    const res = await Promise.allSettled(chunk.map(fetchOne));
    res.forEach((r, j) => {
      if (r.status === 'fulfilled') out[chunk[j]] = { icon: chunk[j], paths: r.value };
      else miss.push(chunk[j]);
    });
    process.stdout.write('.');
  }
  console.log('\nfetched:', Object.keys(out).length, '| missing:', miss.join(' ') || '(none)');
  // word -> icon 展开
  const words = {}, aiPool = [];
  for (const [w, m] of Object.entries(wordMap)) {
    if (m.L && m.L !== 'AI') {
      if (out[m.L]) words[w] = { icon: m.L, paths: out[m.L].paths };
      else aiPool.push(w);
    } else if (m.AI) aiPool.push(w);
  }
  fs.writeFileSync(path.join(__dirname, 'icons-lucide-400.json'), JSON.stringify(words, null, 1));
  fs.writeFileSync(path.join(__dirname, 'ai-pool.json'), JSON.stringify(aiPool, null, 1));
  console.log('lucide words:', Object.keys(words).length, '| AI pool:', aiPool.length);
  console.log('AI pool:', aiPool.join(' '));
})();
