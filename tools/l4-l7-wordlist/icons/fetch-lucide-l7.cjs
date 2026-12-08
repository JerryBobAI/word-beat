// Fetch lucide SVGs for every {L: name} entry in l7-icon-map.json and convert to
// path arrays using the full converter (path+circle+polyline+line+polygon+rect —
// the authoritative version from fix-polyline.cjs, covers icons the path+circle-only
// converter silently dropped). Output: icons-lucide-l7.json {word: {icon, paths}}.
// Usage: node fetch-lucide-l7.cjs
const fs = require('fs'), path = require('path');
const D = __dirname;
const map = JSON.parse(fs.readFileSync(path.join(D, 'l7-icon-map.json'), 'utf8'));

// full converter
function circleToPath(c) {
  const cx = +c.cx, cy = +c.cy, r = +c.r;
  if (c.fill === 'currentColor' && r <= 1) return 'M' + cx + ' ' + cy + 'h.01';
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}
function pointsToPath(pts, close) {
  const seq = pts.trim().split(/\s+/).map(Number);
  let d = 'M' + seq[0] + ' ' + seq[1];
  for (let i = 2; i < seq.length; i += 2) d += 'L' + seq[i] + ' ' + (seq[i + 1] ?? seq[i - 1]);
  return close ? d + 'Z' : d;
}
function rectToPath(r) {
  const x = +r.x || 0, y = +r.y || 0, w = +r.width, h = +r.height;
  const rx = Math.min(+(r.rx || 0), w / 2), ry = Math.min(+(r.ry || rx), h / 2);
  if (!rx && !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  const ex = w - 2 * rx, ey = h - 2 * ry;
  return `M${x + rx} ${y}h${ex}` + (ry ? `a${rx} ${ry} 0 0 1 ${rx} ${ry}` : `h${rx}v${ry}`) +
    `v${ey}` + (rx ? `a${rx} ${ry} 0 0 1 ${-rx} ${ry}` : `h${-rx}v${ry}`) +
    `h${-ex}` + (rx ? `a${rx} ${ry} 0 0 1 ${-rx} ${-ry}` : '') +
    `v${-ey}` + (rx ? `a${rx} ${ry} 0 0 1 ${rx} ${-ry}` : '') + (ry ? '' : 'Z');
}
function svgToPaths(svg) {
  const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"/g)].map(m => m[1]);
  const circles = [...svg.matchAll(/<circle([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return circleToPath(at);
  });
  const polylines = [...svg.matchAll(/<polyline([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return pointsToPath(at.points, false);
  });
  const polygons = [...svg.matchAll(/<polygon([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return pointsToPath(at.points, true);
  });
  const lines = [...svg.matchAll(/<line([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return `M${at.x1} ${at.y1}L${at.x2} ${at.y2}`;
  });
  const rects = [...svg.matchAll(/<rect([^>]*)>/g)].map(m => {
    const at = {}; m[1].replace(/(\w[-\w]*)="([^"]*)"/g, (_, k, v) => (at[k] = v, ''));
    return rectToPath(at);
  });
  return paths.concat(circles, polylines, polygons, lines, rects);
}
async function fetchOne(name) {
  const r = await fetch('https://unpkg.com/lucide-static@0.469.0/icons/' + name + '.svg');
  if (!r.ok) throw new Error(name + ' -> HTTP ' + r.status);
  return svgToPaths(await r.text());
}

(async () => {
  // dedupe by icon name: several words may alias the same lucide icon
  const byIcon = {};
  for (const [w, m] of Object.entries(map)) {
    if (!m.L) continue;
    (byIcon[m.L] = byIcon[m.L] || []).push(w);
  }
  const names = Object.keys(byIcon);
  console.log('unique lucide icons to fetch:', names.length);
  const out = {}, miss = [];
  const CONC = 8;
  for (let i = 0; i < names.length; i += CONC) {
    const chunk = names.slice(i, i + CONC);
    const res = await Promise.allSettled(chunk.map(fetchOne));
    res.forEach((r, j) => {
      const name = chunk[j];
      if (r.status === 'fulfilled' && r.value.length) byIcon[name].forEach(w => { out[w] = { icon: name, paths: r.value }; });
      else miss.push(byIcon[name].join('/') + '->' + name + (r.status === 'fulfilled' ? ' (empty paths)' : ' ' + r.reason.message));
    });
  }
  console.log('fetched:', Object.keys(out).length, 'words | problems:', miss.join(' | ') || '(none)');
  fs.writeFileSync(path.join(D, 'icons-lucide-l7.json'), JSON.stringify(out, null, 0));
})();
