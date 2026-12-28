import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { build, LANGS, loadTexts, pathOf, SITE } from '../build.mjs'

let out, texts
before(async () => { out = mkdtempSync(join(tmpdir(), 'combgrid-site-')); await build(out); texts = await loadTexts() })
after(() => rmSync(out, { recursive: true, force: true }))
const page = (code) => readFileSync(join(out, pathOf(code), 'index.html'), 'utf8')

/** 키와 값의 종류, 배열 길이. 지역과 매장 이름(shops)은 나라마다 달라도 된다 */
const shapeOf = (value, key) => (key === 'shops' ? 'shops' : Array.isArray(value) ? value.map((v) => shapeOf(v)) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, shapeOf(value[k], k)])) : typeof value)

test('언어 파일마다 빠지거나 남는 글자가 없다', () => {
  for (const code of LANGS) assert.deepEqual(shapeOf(texts[code]), shapeOf(texts.en), code)
})
test('빈 글자가 없다', () => {
  const walk = (value, path) => { if (typeof value === 'string') assert.ok(value.trim(), path); else if (value && typeof value === 'object') for (const k in value) walk(value[k], `${path}.${k}`) }
  for (const code of LANGS) walk(texts[code], code)
})
test('영어와 중국어 페이지에 한글이 섞이지 않는다', () => {
  for (const code of ['en', 'zh']) assert.deepEqual(page(code).replaceAll('한국어', '').match(/[가-힣]+/g), null, code)
})
test('제목, 언어, 대표 주소, 다른 언어 주소', () => {
  for (const code of LANGS) {
    const html = page(code)
    assert.match(html, new RegExp(`<html lang="${texts[code].htmlLang}"`))
    assert.ok(html.includes(`<title>${texts[code].title}</title>`))
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${pathOf(code)}">`))
    assert.equal(html.match(/hreflang="[^"]+" href="https/g).length, LANGS.length + 1)
    assert.ok(!html.includes('{{') && !html.includes('undefined'), code)
  }
})
test('페이지가 부르는 파일이 모두 있다', () => {
  for (const code of LANGS) for (const [, path] of page(code).matchAll(/(?:href|src)="(\/[^"#]*)"/g)) assert.ok(existsSync(join(out, path, path.endsWith('/') ? 'index.html' : '')), `${code} ${path}`)
  assert.ok(existsSync(join(out, 'assets/og.png')), 'og.png')
})
test('사이트 안의 #링크가 가리키는 자리가 있다', () => {
  const html = page('en')
  for (const [, id] of html.matchAll(/href="#(\w+)"/g)) assert.ok(html.includes(`id="${id}"`), id)
})
