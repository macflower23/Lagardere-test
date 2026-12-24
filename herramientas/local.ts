// Sirve la app compilada (dist) y la API contra el emulador. Con «--vite», en desarrollo.
import './entorno-local.ts';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import api from '../src/servidor/api.ts';

const TIPO: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
/** Las mismas cabeceras de seguridad que en el sitio. En local se deja hablar, además, con el emulador. */
const CABECERAS = Object.fromEntries((await readFile('publico/_headers', 'utf8')).split(/^\/\*$/m)[1]!.split(/^\S/m)[0]!.trim().split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()]; }));
CABECERAS['content-security-policy'] = CABECERAS['content-security-policy']!.replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099 ws://127.0.0.1:*");
delete CABECERAS['strict-transport-security'];
const puerto = Number(process.env.PUERTO ?? 5173);

async function aLaApi(q: IncomingMessage, s: ServerResponse) {
  const conCuerpo = q.method !== 'GET' && q.method !== 'HEAD';
  const r = await api(new Request(`http://127.0.0.1:${puerto}${q.url}`, { method: q.method!, headers: q.headers as Record<string, string>, ...(conCuerpo && { body: Readable.toWeb(q) as ReadableStream, duplex: 'half' }) }));
  s.writeHead(r.status, Object.fromEntries(r.headers));
  s.end(Buffer.from(await r.arrayBuffer()));
}
const vite = process.argv.includes('--vite') ? await (await import('vite')).createServer({ server: { middlewareMode: true }, appType: 'spa' }) : null;
createServer(async (q, s) => {
  try {
    if (q.url!.startsWith('/api/')) return await aLaApi(q, s);
    if (vite) return vite.middlewares(q, s);
    const p = normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname)), f = join('dist', p === '/' ? 'index.html' : p);
    const b = await readFile(f).catch(() => null);
    if (!b) { s.writeHead(404); return void s.end('No está'); }
    s.writeHead(200, { ...CABECERAS, 'content-type': TIPO[extname(f)] ?? 'application/octet-stream', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    s.end(b);
  } catch (e) { console.error(e); s.writeHead(500); s.end(); }
}).listen(puerto, '127.0.0.1', () => console.log(`Listo en http://127.0.0.1:${puerto}`));
