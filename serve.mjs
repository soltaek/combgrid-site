// 만들면서 보기: npm run dev → http://localhost:8110 (이 PC에서만 열린다). 페이지를 열 때마다 다시 빌드한다
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { build } from './build.mjs'
const ROOT = join(import.meta.dirname, 'dist')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' }
const send = (res, status, file, body) => res.writeHead(status, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
await build()
let building = Promise.resolve()
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    if (path.endsWith('/') && !process.argv.includes('--no-build')) await (building = building.catch(() => {}).then(() => build()))
    const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path))
    if (!file.startsWith(ROOT + sep)) throw new Error('밖의 경로')
    send(res, 200, file, await readFile(file))
  } catch (error) { if (error.code !== 'ENOENT') console.error(error.message); send(res, 404, '404.html', await readFile(join(ROOT, '404.html')).catch(() => '404')) }
}).listen(8110, '127.0.0.1', () => console.log('http://localhost:8110'))
