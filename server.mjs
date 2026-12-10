import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname);
const port = Number(process.env.PORT || 5500);
const host = process.env.HOST || '127.0.0.1';
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const socketAsset = '/node_modules/socket.io-client/dist/socket.io.esm.min.js';

function isPublic(path) {
  return path === '/index.html' || path === socketAsset ||
    /^\/pages\/[\w/-]+\.html$/.test(path) ||
    /^\/css\/[\w/-]+\.css$/.test(path) ||
    /^\/js\/[\w/.-]+\.js$/.test(path) && !path.split('/').some(part => part.startsWith('.'));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/')) {
      pathname += 'index.html';
    }
    const file = resolve(root, `.${pathname}`);
    if (!['GET', 'HEAD'].includes(req.method) || !isPublic(pathname) || !file.startsWith(root + sep)) {
      throw new Error('Not found');
    }
    const contents = await readFile(file);
    res.writeHead(200, {
      'Content-Type': `${types[extname(file)]}; charset=utf-8`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'same-origin'
    });
    res.end(req.method === 'HEAD' ? undefined : contents);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
  }
}).listen(port, host, () => console.log(`Helpdesk AJ Frontend: http://localhost:${port}`));
