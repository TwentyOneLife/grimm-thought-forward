// Local preview of the built site. Binds to 127.0.0.1 only (never the network) and reads files on
// every request, so a rebuild is visible immediately without restarting.
// Usage: npm run preview   then open http://127.0.0.1:4173/grimm-thought-forward/
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../../site/.vitepress/dist', import.meta.url))
// Working material that is never published: the drawing style board under /style/ (local only).
const stil = fileURLToPath(new URL('../../style', import.meta.url))
import { BASE } from '../config.mjs'
const PORT = Number(process.env.PORT || 4173)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' }

createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === '/' || path === BASE.slice(0, -1)) { res.writeHead(302, { Location: BASE }); return res.end() }
  if (path.startsWith('/style/')) {
    const f = join(stil, normalize(path.slice(7) || 'index.html').replace(/^([/\\]|\.\.)+/, ''))
    const file = [f, join(f, 'index.html')].find((x) => x.startsWith(stil) && existsSync(x) && statSync(x).isFile())
    if (!file) { res.writeHead(404); return res.end('not found') }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
    return res.end(readFileSync(file))
  }
  if (!path.startsWith(BASE)) { res.writeHead(404); return res.end('not found') }
  path = normalize(path.slice(BASE.length)).replace(/^([/\\]|\.\.)+/, '')
  const candidates = [path, `${path}.html`, join(path, 'index.html')]
  const file = candidates.map((p) => join(dist, p)).find((f) => f.startsWith(dist) && existsSync(f) && statSync(f).isFile())
  if (!file) {
    res.writeHead(404, { 'Content-Type': TYPES['.html'] })
    return res.end(existsSync(join(dist, '404.html')) ? readFileSync(join(dist, '404.html')) : 'not found')
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' })
  res.end(readFileSync(file))
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}${BASE}`))
