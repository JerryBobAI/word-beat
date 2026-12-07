// Fix polyline-era empty-path icons: 21 words whose lucide SVGs use <polyline>/<line>/<polygon>/<rect>
// slipped through the path+circle-only converter. Re-fetch with the full converter, patch icons.json in place.
// Usage: node fix-polyline.cjs
const fs = require('fs'), path = require('path');
const D = __dirname;
const names = new Set(JSON.parse(fs.readFileSync(path.join(D, 'lucide-names.json'), 'utf8')));

// word -> lucide icon（L4 map + L1/L2 map 复原 + 4 个 L1 直映射补全）
const FIX = {
  increase: 'trending-up', monitor: 'monitor', rise: 'trending-up', develop: 'trending-up',
  court: 'landmark', album: 'album', card: 'credit-card', screen: 'monitor', channel: 'tv',
  type: 'type', mean: 'equal', dare: 'swords', lose: 'trending-down', compete: 'swords',
  spell: 'type', equal: 'equal', reduce: 'minimize-2', attack: 'swords', square: 'square',
  computer: 'computer', tv: 'tv', museum: 'landmark', start: 'play',
  bank: 'landmark', television: 'tv', movie: 'film', pool: 'waves',
};

// full converter: path + circle + polyline + line + polygon + rect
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
  const targets = Object.entries(FIX).filter(([w, ic]) => names.has(ic));
  const bad = Object.entries(FIX).filter(([w, ic]) => !names.has(ic)).map(([w, ic]) => w + '→' + ic);
  if (bad.length) console.log('NOT IN lucide NAMES (skipped):', bad.join(' '));
  const out = {}, miss = [];
  const CONC = 8;
  for (let i = 0; i < targets.length; i += CONC) {
    const chunk = targets.slice(i, i + CONC);
    const res = await Promise.allSettled(chunk.map(([, ic]) => fetchOne(ic)));
    res.forEach((r, j) => {
      const [w, ic] = chunk[j];
      if (r.status === 'fulfilled' && r.value.length) out[w] = { icon: ic, paths: r.value };
      else miss.push(w + '→' + ic + (r.status === 'fulfilled' ? ' (仍空)' : ' ' + r.reason.message));
    });
  }
  console.log('fetched:', Object.keys(out).length, '| problems:', miss.join(' | ') || '(none)');
  for (const [w, ic] of Object.entries(FIX)) {
    if (!out[w]) continue;
    // empty-patch 直修: 空词条覆盖, 非空不动（L4 merge 时 monitor/increase 已占位为空数组）
    const game = JSON.parse(fs.readFileSync(path.join(D, '../../../icons.json'), 'utf8'));
    if (!game[w] || !game[w].paths.length) game[w] = { paths: out[w].paths };
    fs.writeFileSync(path.join(D, '../../../icons.json'), JSON.stringify(game, null, 1));
  }
  console.log('icons.json patched:', Object.keys(out).join(' '));
})();
