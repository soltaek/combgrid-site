// 화면 글자는 build.mjs가 언어마다 HTML에 넣는다. 여기서는 데모 그리드와 버튼만 움직인다
const { lang, grid: version, npm } = document.documentElement.dataset
const [{ CombGrid }, { PivotLevels }, { default: t }] = await Promise.all([
  import(`./grid-${version}/index.js`), import(`./grid-${version}/pivot/levels.js`), import(`./i18n/${lang}.js`),
])
const $ = (id) => document.getElementById(id)
let who = 'sales', shape = 'region', kind = 'plain'
const grids = {}

// ---------------------------------------------------------------- 예시 데이터 (늘 같은 값)
function dice(seed) {
  return (n) => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) % n }
}
const PRICES = [5200, 800, 9800, 12000, 23500, 7400, 4500, 31000]
const priceOf = (i) => Math.max(1, Math.round(PRICES[i] / t.priceUnit))
const date = (from, add) => new Date(Date.UTC(2026, 10, 20 + from + add)).toISOString().slice(0, 10)

function orders() {
  const pick = dice(11)
  return Array.from({ length: 180 }, (_, i) => {
    const n = pick(8), qty = 1 + pick(Math.ceil(420000 / PRICES[n])), day = Math.floor(i / 5), supply = qty * priceOf(n), tax = Math.round(supply * t.taxRate), base = 20 + pick(60)
    return {
      no: `SO-${1001 + i}`, day: date(day, 0), due: date(day, 3 + pick(14)), client: t.clients[pick(8)], item: t.items[n][0], kind: t.items[n][1],
      qty, price: priceOf(n), supply, tax, amount: supply + tax, trend: t.months.map(() => base + pick(50) - 20), step: Math.max(0, Math.min(3, 3 - Math.floor(i / 48) + pick(2) - 1)),
    }
  })
}
function sales() {
  const pick = dice(7), regions = Object.keys(t.shops)
  return Array.from({ length: 2000 }, () => {
    const region = regions[pick(regions.length)], n = pick(8), shops = t.shops[region]
    return { region, shop: shops[pick(shops.length)], kind: t.items[n][1], item: t.items[n][0], quarter: 1 + pick(4), amount: (1 + pick(30)) * priceOf(n) }
  })
}

// ---------------------------------------------------------------- 주문 목록: 같은 데이터, 세 사람의 설정
const STATE_COLORS = ['#8a919c', '#e08a00', '#2f6fdb', '#1a7443']
const stateCell = ({ row }) => Object.assign(document.createElement('span'), { className: 'state', textContent: t.states[row.step], style: `--c:${STATE_COLORS[row.step]}` })
const COLUMNS = () => {
  const c = t.col, money = (key, more) => ({ key, title: c[key], editor: 'money', width: 118, sortable: true, filter: true, ...more })
  return {
    no: { key: 'no', title: c.no, width: 104, align: 'center', card: 'meta' },
    day: { key: 'day', title: c.day, width: 112, align: 'center', card: 'meta' },
    due: { key: 'due', title: c.due, width: 112, align: 'center', card: 'meta' },
    client: { key: 'client', title: c.client, width: 150, card: 'lead' },
    item: { key: 'item', title: c.item, width: 160, card: 'title' },
    kind: { key: 'kind', title: c.kind, width: 110, align: 'center' },
    qty: { key: 'qty', title: c.qty, width: 84, editor: 'number', summary: 'sum' },
    price: money('price'), supply: money('supply', { summary: 'sum' }), tax: money('tax', { summary: 'sum' }), amount: money('amount', { width: 140, summary: 'sum' }),
    trend: { key: 'trend', title: c.trend, type: 'spark', width: 128, spark: { labels: t.months }, sortable: false, filter: false, card: 'hidden' },
    state: { key: 'state', title: c.state, width: 110, value: (row) => t.states[row.step], render: stateCell },
  }
}
const PEOPLE = {
  sales: { show: ['client', 'item', 'amount', 'trend', 'state', 'due'], more: { client: { mergeSame: true }, amount: { bar: true } }, options: { defaultSort: [{ key: 'client', direction: 'ASC' }, { key: 'amount', direction: 'DESC' }], defaultAppearance: { theme: 'warm', gridLines: 'rows', rowHeight: 40 } } },
  books: { show: ['no', 'day', 'client', 'item', 'qty', 'price', 'supply', 'tax', 'amount'], options: { rowNumbers: true, defaultFreeze: 1, defaultAppearance: { theme: 'gray', fontSize: 13, rowHeight: 26, gridLines: 'all' } } },
  store: { show: ['due', 'state', 'item', 'qty', 'client', 'no'], options: { defaultSort: [{ key: 'due', direction: 'ASC' }], defaultAppearance: { theme: 'navy', fontSize: 18, rowHeight: 48 } } },
}
function drawOrders() {
  grids.orders?.destroy()
  const person = PEOPLE[who], all = COLUMNS()
  const columns = [...person.show, ...Object.keys(all).filter((k) => !person.show.includes(k))]
    .map((key) => ({ sortable: true, filter: true, visible: person.show.includes(key), ...all[key], ...person.more?.[key] }))
  grids.orders = new CombGrid($('orders'), {
    rowKey: 'no', rows: orders(), columns, sortMode: 'client', height: 430, settingsId: `site.orders.${who}`,
    toolbar: ['filter', 'columns', 'excel', 'settings'], search: true, columnSelect: true, cardView: 600, localePicker: false, ...person.options,
  })
  $('who').textContent = t.people[who][1]
}

// ---------------------------------------------------------------- 엑셀 붙여넣기
const sheetRows = () => {
  const c = t.col, line = (i, qty, due) => [t.items[i][0], t.clients[i], String(qty), String(priceOf(i)), due]
  return [[c.item, c.client, c.qty, c.price, c.due], line(3, 12, '2027-01-08'), line(0, 40, '2027-01-11'), line(4, t.badQty, '2027-01-12'), line(6, 30, '2027-01-14')]
}
const tsv = () => sheetRows().map((r) => r.join('\t')).join('\n')
function drawEntry(note = t.entryNote) {
  grids.entry?.destroy()
  const c = t.col
  let made = 0
  grids.entry = new CombGrid($('entry'), {
    rowKey: 'id', settings: false, trackChanges: true, cardView: 480, localePicker: false, createRow: () => ({ id: `n${++made}` }),
    rows: [1, 7].map((i) => ({ id: `r${i}`, item: t.items[i][0], client: t.clients[i], qty: 5 * i, price: priceOf(i), due: '2027-01-05' })),
    columns: [
      { key: 'client', title: c.client, width: 130, editable: true, card: 'lead' },
      { key: 'item', title: c.item, width: 150, editable: true, required: true, card: 'title' },
      { key: 'due', title: c.due, width: 116, editable: true, editor: 'date' },
      { key: 'price', title: c.price, width: 96, editable: true, editor: 'money' },
      { key: 'qty', title: c.qty, width: 84, editable: true, editor: 'number' },
      { key: 'total', title: c.amount, width: 116, editor: 'money', value: (r) => (Number(r.qty) * Number(r.price)) || null },
    ],
    onPaste: () => setTimeout(() => { $('result').textContent = t.pasted(grids.entry.getChanges().added.length, grids.entry.getErrors().length) }),
  })
  $('result').textContent = note
  $('sheet').innerHTML = ''
  const table = $('sheet')
  sheetRows().forEach((cells, i) => {
    const tr = table.insertRow()
    tr.append(Object.assign(document.createElement('th'), { textContent: i + 1 }))
    cells.forEach((text, k) => { const td = tr.insertCell(); td.textContent = text; td.className = i ? (k > 1 && k < 4 ? 'n' : '') : 'h' })
  })
}

// ---------------------------------------------------------------- 피벗
function drawPivot() {
  grids.levels?.destroy(); grids.totals?.destroy()
  const c = t.col, field = (key) => ({ key, title: c[key] })
  grids.totals = new CombGrid($('totals'), { rowKey: 'key', rows: [], columns: [], sortMode: 'client', settings: false, maxHeight: 600, localePicker: false, toolbar: ['expand', 'excel'] })
  grids.levels = new PivotLevels($('levels'), {
    grid: grids.totals, rows: sales(),
    pivot: {
      rows: shape === 'item' ? [field('kind'), field('item')] : [field('region'), field('shop')],
      columns: [{ key: 'quarter', title: c.quarter, text: (v) => t.quarter(v) }],
      values: [{ key: 'amount', title: c.amount, width: 124, ...(shape === 'share' ? { percent: 'total' } : {}) }],
    },
  })
  grids.levels.showLevel(1)
}

// ---------------------------------------------------------------- 휴대폰
function drawCards() {
  grids.cards?.destroy()
  const all = COLUMNS()
  grids.cards = new CombGrid($('cards'), {
    rowKey: 'no', rows: orders().slice(0, 24), sortMode: 'client', settings: false, cardView: 600, localePicker: false, search: true, floatingHeader: false, floatingScrollbar: false,
    columns: ['item', 'client', 'state', 'amount', 'qty', 'due', 'no', 'day'].map((key) => ({ sortable: true, ...all[key], summary: undefined })),
  })
}

// ---------------------------------------------------------------- 시작하기
const CDN = `https://cdn.jsdelivr.net/npm/comb-grid@${npm}/dist`
const CODE = {
  // 그대로 .html로 저장하면 열리는 예시
  plain: `<!DOCTYPE html>
<html lang="${document.documentElement.lang}">
<meta charset="utf-8">
<link rel="stylesheet" href="${CDN}/comb-grid.css">
<script src="${CDN}/comb-grid.iife.min.js"><\/script>

<div id="orders"></div>

<script>
  const grid = new CombGrid(document.querySelector('#orders'), {
    rowKey: 'id',
    columns: [
      { key: 'client', title: 'Customer', sortable: true },
      { key: 'amount', title: 'Amount', editor: 'money', summary: 'sum' },
    ],
    rows: [
      { id: 1, client: 'Blue Harbor', amount: 1200 },
      { id: 2, client: 'Cedar Books', amount: 850 },
    ],
    sortMode: 'client',
    toolbar: ['columns', 'settings'],
    settingsId: 'my-app.orders',
  })
<\/script>`,
  npm: `import { CombGrid } from 'comb-grid'
import 'comb-grid/comb-grid.css'

const grid = new CombGrid(document.querySelector('#orders'), {
  rowKey: 'id',
  columns: [
    { key: 'client', title: 'Customer', sortable: true },
    { key: 'amount', title: 'Amount', editor: 'money', summary: 'sum' },
  ],
  rows: orders,
  sortMode: 'client',
  toolbar: ['columns', 'settings'],
  settingsId: 'my-app.orders',
})`,
  react: `import { CombGrid } from 'comb-grid/react'
import 'comb-grid/comb-grid.css'

const columns = [
  { key: 'client', title: 'Customer', sortable: true },
  { key: 'amount', title: 'Amount', editor: 'money', summary: 'sum' },
]

export function Orders({ rows }) {
  return <CombGrid rowKey="id" columns={columns} rows={rows} sortMode="client"
    toolbar={['columns', 'settings']} settingsId="my-app.orders" />
}`,
  vue: `<script setup>
import { CombGrid } from 'comb-grid/vue'
import 'comb-grid/comb-grid.css'
defineProps(['rows'])
const columns = [
  { key: 'client', title: 'Customer', sortable: true },
  { key: 'amount', title: 'Amount', editor: 'money', summary: 'sum' },
]
<\/script>

<template>
  <CombGrid row-key="id" :columns="columns" :rows="rows" sort-mode="client"
    :toolbar="['columns', 'settings']" settings-id="my-app.orders" />
</template>`,
}

// ---------------------------------------------------------------- 버튼
function tabs(id, items, now, press) {
  $(id).replaceChildren(...items.map(([key, text]) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: () => { for (const b of $(id).children) b.ariaPressed = String(b === button); press(key) } })
    button.dataset.key = key
    button.ariaPressed = String(key === now)
    return button
  }))
}
async function copy(text, label) {
  try { await navigator.clipboard.writeText(text) } catch { return false }
  if (label) { label.textContent = t.copied; setTimeout(() => { label.textContent = t.copy }, 1500) }
  return true
}
const showCode = () => { $('code').textContent = CODE[kind] }

CombGrid.setLocale(lang)
tabs('people', Object.entries(t.people).map(([k, v]) => [k, v[0]]), who, (k) => { who = k; drawOrders() })
for (const button of $('people').children) button.prepend(Object.assign(new Image(46, 46), { src: `/assets/people/${button.dataset.key}.svg`, alt: '' }))
tabs('shapes', Object.entries(t.shapes), shape, (k) => { shape = k; drawPivot() })
tabs('kinds', [['plain', t.plain], ['npm', 'npm'], ['react', 'React'], ['vue', 'Vue 3']], kind, (k) => { kind = k; showCode() })
drawOrders(); drawEntry(); drawPivot(); drawCards(); showCode()

// 고른 언어를 기억한다: 첫 화면(/)이 다음부터 그 언어로 연다 (build.mjs의 redirect)
const keepLang = (code) => { try { localStorage.setItem('site.lang', code) } catch { /* 저장이 막힌 브라우저 */ } }
$('lang').onchange = (e) => { keepLang(e.target.selectedOptions[0].lang); location.href = e.target.value + location.hash }
for (const link of document.querySelectorAll('footer a[hreflang]')) link.onclick = () => keepLang(link.lang.slice(0, 2))
$('reset').onclick = () => grids.orders.resetSettings()
$('npm').onclick = () => copy('npm install comb-grid', $('npm').querySelector('span'))
$('codeCopy').onclick = () => copy(CODE[kind], $('codeCopy').querySelector('span'))
$('take').onclick = async () => { if (await copy(tsv())) $('result').textContent = t.taken }
$('put').onclick = () => { drawEntry(); grids.entry.focusCell({ rowKey: grids.entry.addRow(), colKey: 'client' }); grids.entry.pasteText(tsv()) }
$('undo').onclick = () => { if (grids.entry.undo()) $('result').textContent = t.entryNote }

// 벌집 그림: 꿀이 찬 칸, 덮인 칸, 빈 칸
{
  const R = 62, W = R * Math.sqrt(3), pick = dice(5), hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}` }).join(' ')
  let cells = ''
  for (let row = 0; row < 8; row++) for (let col = 0; col < 10; col++) {
    const x = col * W + (row % 2) * (W / 2), y = row * R * 1.5 - 10
    if (x < 330 + row * 42 + pick(110)) continue
    const type = ['full', 'full', 'cap', 'empty'][pick(4)]
    cells += `<polygon points="${hex(x, y, R - 3)}" fill="#c97a00"/><polygon points="${hex(x, y, R - 10)}" fill="url(#${type})"/>`
    if (type === 'full') cells += `<ellipse cx="${x - 16}" cy="${y - 20}" rx="13" ry="6" fill="#fff" opacity=".55" transform="rotate(-32 ${x - 16} ${y - 20})"/>`
  }
  const fill = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
  $('comb').innerHTML = `<defs>${fill('full', '#ffc93a', '#e88f00')}${fill('cap', '#ffe9ad', '#f6cb62')}${fill('empty', '#8a4f00', '#b86c00')}</defs>${cells}`
}
window.ready = true
