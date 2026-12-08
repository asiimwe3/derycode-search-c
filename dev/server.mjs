// Local dev server: serves public/ and runs the real Vercel handlers.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const searchHandler = (await import('../api/search.js')).default;
const scrapeHandler = (await import('../api/scrape.js')).default;

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

function fakeRes(res) {
  let status = 200;
  const out = {
    setHeader: (k, v) => res.setHeader(k, v),
    status: (c) => { status = c; return out; },
    json: (o) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o)); return out; },
    end: (b) => { res.writeHead(status); res.end(b); return out; }
  };
  return out;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const query = Object.fromEntries(url.searchParams.entries());

  if (url.pathname === '/api/search') return searchHandler({ query, url: req.url, method: req.method }, fakeRes(res));
  if (url.pathname === '/api/scrape') return scrapeHandler({ query, url: req.url, method: req.method }, fakeRes(res));
  if (url.pathname === '/api/ai') { res.writeHead(200, {'Content-Type':'application/json'}); return res.end(JSON.stringify({answer:'',sources:[],results:[]})); }
  if (url.pathname.startsWith('/api/')) { res.writeHead(200, {'Content-Type':'application/json'}); return res.end(JSON.stringify({ads:[],results:[],images:[],videos:[],articles:[]})); }

  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  if (file.startsWith('/dev/')) file = file;
  const target = file.startsWith('/dev/') ? path.join(root, file) : path.join(root, 'public', file);
  if (!fs.existsSync(target)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(target)] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
});

server.listen(8787, () => console.log('dev server on http://localhost:8787'));
