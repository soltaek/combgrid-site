// src/ → dist/ : 언어마다 HTML 한 장. 실행: npm run build
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SITE = 'https://combgrid.com'
/** 첫 언어가 주소의 맨 위(/)를 쓴다. 나머지는 /ko/, /zh/ */
export const LANGS = ['en', 'ko', 'zh']
/** 시작하기 코드에 적는 버전: npm에 공개된 것. 데모는 npm에 아직 없는 판(vendor/)을 쓸 수 있어 따로 둔다 */
export const NPM_VERSION = '0.4.1'
const ROOT = import.meta.dirname
export const pathOf = (code) => (code === LANGS[0] ? '/' : `/${code}/`)
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const read = (...path) => readFileSync(join(ROOT, ...path), 'utf8')
export const loadTexts = async () => Object.fromEntries(await Promise.all(LANGS.map(async (code) => [code, (await import(`${pathToFileURL(join(ROOT, 'src/i18n', `${code}.js`))}?${Date.now()}`)).default])))

export async function build(out = join(ROOT, 'dist')) {
  const texts = await loadTexts(), template = read('src/template.html')
  const package_ = join(ROOT, 'node_modules/comb-grid'), { version } = JSON.parse(read('node_modules/comb-grid/package.json'))
  rmSync(out, { recursive: true, force: true })
  const assets = join(out, 'assets'), grid = join(assets, `grid-${version}`)
  mkdirSync(join(grid, 'pivot'), { recursive: true })
  for (const file of ['index.js', 'comb-grid.css', 'chunks', 'pivot/index.js', 'pivot/levels.js']) cpSync(join(package_, 'dist', file), join(grid, file), { recursive: true, filter: (path) => !path.endsWith('.d.ts') })
  cpSync(join(package_, 'LICENSE'), join(grid, 'LICENSE'))
  for (const file of ['site.js', 'site.css', 'logo.svg', 'icon.svg', 'soltaek.svg', 'og.png', 'people', 'bees', 'i18n']) if (existsSync(join(ROOT, 'src', file))) cpSync(join(ROOT, 'src', file), join(assets, file), { recursive: true })

  const alternates = [...LANGS.map((code) => `<link rel="alternate" hreflang="${texts[code].htmlLang}" href="${SITE}${pathOf(code)}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}/">`].join('\n')
  // 처음 온 사람을 브라우저 언어로 보낸다. 언어를 고른 적이 있으면 그 언어로. 검색 로봇은 저장된 언어가 없어 /를 그대로 본다
  const redirect = `<script>try{const p=${JSON.stringify(Object.fromEntries(LANGS.slice(1).map((c) => [c, pathOf(c)])))},l=localStorage.getItem('site.lang')||navigator.language.slice(0,2).toLowerCase();if(p[l])location.replace(p[l]+location.hash)}catch{}</script>`
  const preload = ['index.js', ...readdirSync(join(grid, 'chunks')).map((f) => `chunks/${f}`), 'pivot/levels.js'].map((f) => `<link rel="modulepreload" href="/assets/grid-${version}/${f}">`).join('\n')

  for (const code of LANGS) {
    const t = texts[code], url = SITE + pathOf(code)
    const head = [
      ...(code === LANGS[0] ? [redirect] : []),
      `<link rel="canonical" href="${url}">`, alternates,
      ...Object.entries({ type: 'website', site_name: 'CombGrid', url, title: t.title, description: t.description, image: `${SITE}/assets/og.png` }).map(([k, v]) => `<meta property="og:${k}" content="${escape(v)}">`),
      '<meta name="twitter:card" content="summary_large_image">', '<meta name="theme-color" content="#f7b916">', preload,
      `<link rel="modulepreload" href="/assets/i18n/${code}.js">`,
    ].join('\n')
    const made = {
      head, version, npm: NPM_VERSION, code, home: pathOf(code),
      langOptions: LANGS.map((c) => `<option value="${pathOf(c)}" lang="${c}"${c === code ? ' selected' : ''}>${texts[c].name}</option>`).join(''),
      langLinks: LANGS.map((c) => `<a href="${pathOf(c)}" hreflang="${texts[c].htmlLang}" lang="${texts[c].htmlLang}">${texts[c].name}</a>`).join(''),
    }
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (key in made) return made[key]
      if (typeof t[key] !== 'string') throw new Error(`${code}.js에 ${key}가 없다`)
      return escape(t[key])
    })
    mkdirSync(join(out, pathOf(code)), { recursive: true })
    writeFileSync(join(out, pathOf(code), 'index.html'), html)
  }
  writeFileSync(join(out, '404.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found</title><link rel="stylesheet" href="/assets/site.css"><body style="background:var(--honey);padding:12vh 6vw"><img src="/assets/bees/lost.svg" alt="" style="display:block;width:auto;height:180px;margin-bottom:28px" width="216" height="212"><h1>Page not found</h1><p style="margin-top:20px">${LANGS.map((c) => `<a href="${pathOf(c)}" lang="${c}">CombGrid ${texts[c].name}</a>`).join(' · ')}</p></body></html>\n`)
  writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${LANGS.map((c) => `<url><loc>${SITE}${pathOf(c)}</loc></url>`).join('')}</urlset>\n`)
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
  return { version, out }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log('dist', (await build()).version)
