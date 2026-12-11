// word-beat 局域网预览服务器：静态伺服仓库根 + /api/wb-sync 转交 one-mac worker（同一段合并逻辑）
// 用途：手机/电脑同一 WiFi 下真机试同步码，不依赖线上部署
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import worker from '/Users/baoxiehao/Workspace/Creation/one-mac/worker.js';

const ROOT = '/Users/baoxiehao/Workspace/Creation/word-beat';
const PORT = 8160;

// 内存 KV（mock worker 的 env.NOTES；重启即清，试用场景够用）
const store = new Map();
const env = { NOTES: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } } };

const MIME = {
  '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript',
  '.css': 'text/css', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/api/wb-sync')) {
      const url = `http://${req.headers.host}${req.url}`;
      const body = await new Promise((ok) => { let b = ''; req.on('data', c => b += c); req.on('end', () => ok(b)); });
      const wreq = new Request(url, { method: req.method, headers: { 'content-type': req.headers['content-type'] || '' }, body: body || undefined });
      const wresp = await worker.fetch(wreq, env);
      const h = {};
      wresp.headers.forEach((v, k) => { h[k] = v; });
      res.writeHead(wresp.status, h);
      res.end(await wresp.text());
      return;
    }
    // 静态：仓库根伺服，防路径穿越
    let p = decodeURIComponent(new URL(`http://x${req.url}`).pathname);
    if (p === '/') p = '/index.html';
    const fp = join(ROOT, normalize(p).replace(/^(\.\.[\/\\])+/, ''));
    if (!fp.startsWith(ROOT) || !existsSync(fp) || !statSync(fp).isFile()) { res.writeHead(404); res.end('not found'); return; }
    const data = readFileSync(fp);
    // last-modified：版本行（设置→关于）从 HEAD 响应的这个头派生构建时间，缺它显示「版本 …」
    res.writeHead(200, { 'content-type': MIME[extname(fp)] || 'application/octet-stream', 'last-modified': statSync(fp).mtime.toUTCString() });
    res.end(data);
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
});
server.listen(PORT, '0.0.0.0', () => console.log(`LAN preview: http://0.0.0.0:${PORT}/ (word-beat + /api/wb-sync)`));
