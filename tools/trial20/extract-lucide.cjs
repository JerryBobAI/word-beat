// lucide-static SVG -> ICON_PATHS-style arrays (paths[]; circle -> arc path, fill dot -> h.01 point)
const fs = require('fs'), path = require('path');
const SRC = '/tmp/wb-lucide';
const MAP = { water:'droplet', fire:'flame', wind:'wind', mountain:'mountain-snow', river:'waves', grass:'sprout',
  door:'door-open', bed:'bed-double', key:'key-round', cup:'cup-soda', box:'box', gift:'gift', hat:'hard-hat',
  bike:'bike', plane:'plane', phone:'phone', look:'eye' };
function circleToPath(c) {
  const cx = +c.cx, cy = +c.cy, r = +c.r;
  if (c.fill === 'currentColor' && r <= 1) return 'M' + cx + ' ' + cy + 'h.01';   // dot
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}
const out = {};
for (const [word, icon] of Object.entries(MAP)) {
  const svg = fs.readFileSync(path.join(SRC, icon + '.svg'), 'utf8');
  const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"/g)].map(m => m[1]);
  const circles = [...svg.matchAll(/<circle([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return circleToPath(at);
  });
  out[word] = { icon, paths: paths.concat(circles) };
}
fs.writeFileSync(path.join(__dirname, 'icons-lucide.json'), JSON.stringify(out, null, 1));
console.log('words:', Object.keys(out).length, 'paths total:', Object.values(out).reduce((s, w) => s + w.paths.length, 0));
