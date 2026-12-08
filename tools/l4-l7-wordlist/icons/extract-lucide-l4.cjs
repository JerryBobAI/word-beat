// lucide-static 批量拉取+转换: l4-icon-map.json 的 L 目标 → icons-lucide-l4.json
// L2 extract-lucide.cjs 同款逻辑；目标名单从 l4-icon-map.json 读。
const fs = require('fs'), path = require('path');
const D = __dirname;
const map = JSON.parse(fs.readFileSync(path.join(D, 'l4-icon-map.json'), 'utf8'));
const targets = [...new Set(Object.values(map).filter(m => m.L).map(m => m.L))];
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
  const words = {};
  let aiFall = 0;
  for (const [w, m] of Object.entries(map)) {
    if (m.L && out[m.L]) words[w] = { icon: m.L, paths: out[m.L].paths };
    else if (m.L) { map[w] = { AI: 1 }; aiFall++; }
  }
  fs.writeFileSync(path.join(D, 'icons-lucide-l4.json'), JSON.stringify(words, null, 1));
  fs.writeFileSync(path.join(D, 'l4-icon-map.json'), JSON.stringify(map, null, 0));
  const aiPool = Object.entries(map).filter(([, m]) => m.AI).map(([w]) => w);
  fs.writeFileSync(path.join(D, 'l4-ai-pool.json'), JSON.stringify(aiPool, null, 0));
  console.log('lucide words:', Object.keys(words).length, '| AI pool:', aiPool.length, `(lucide miss -> AI: ${aiFall})`);
})();
