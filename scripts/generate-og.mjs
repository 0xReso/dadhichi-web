// Generates crisp 1200x630 Porcelain Ink Open Graph share cards for the homepage
// and featured individual creators into public/brand/og/ (and public/brand/dadhichi-og.png).
// Run with: node scripts/generate-og.mjs [--only home]

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const { values: args } = parseArgs({
  options: { only: { type: 'string' } },
})
if (args.only && args.only !== 'home') {
  throw Error(`Unsupported --only target: ${args.only} (expected "home")`)
}

const root = resolve('public')
const outDir = resolve(root, 'brand/og')
mkdirSync(outDir, { recursive: true })

const data = JSON.parse(readFileSync(resolve(root, 'data/library.json'), 'utf8'))
const currentIds = new Set(data.prompts.filter((p) => p.status === 'current').map((p) => p.id))
const markSvg = 'data:image/svg+xml;base64,' + readFileSync(resolve(root, 'brand/dadhichi-mark-plain-light.svg')).toString('base64')
const interFont = readFileSync(resolve(root, 'fonts/inter-latin-wght-normal.woff2')).toString('base64')
const newsreaderFont = readFileSync(resolve(root, 'fonts/newsreader-latin-wght-normal.woff2')).toString('base64')
const newsreaderItalic = readFileSync(resolve(root, 'fonts/newsreader-latin-wght-italic.woff2')).toString('base64')

const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function avatarDataUrl(relPath) {
  try {
    const buf = readFileSync(resolve(root, relPath))
    const mime = relPath.endsWith('.png') ? 'image/png' : 'image/jpeg'
    return `data:${mime};base64,${buf.toString('base64')}`
  } catch {
    return ''
  }
}

function cardHtml({ eyebrow, heading, sub, metaLine, avatar }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face{font-family:Inter;src:url(data:font/woff2;base64,${interFont}) format('woff2');font-weight:100 900}
    @font-face{font-family:Newsreader;src:url(data:font/woff2;base64,${newsreaderFont}) format('woff2');font-weight:200 800}
    @font-face{font-family:Newsreader;src:url(data:font/woff2;base64,${newsreaderItalic}) format('woff2');font-style:italic;font-weight:200 800}
    *{box-sizing:border-box}
    body{margin:0;width:1200px;height:630px;background:#f6f4ee;color:#121620;font-family:Inter,-apple-system,sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:56px 64px;position:relative;overflow:hidden}
    .bar{position:absolute;top:0;left:0;right:0;height:8px;background:#b8331a}
    .top{display:flex;align-items:center;justify-content:space-between}
    .brand{display:flex;align-items:center;gap:14px;font:600 30px/1 Newsreader,Georgia,serif;letter-spacing:-.035em}
    .eyebrow{font-size:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#b8331a}
    .mid{display:flex;align-items:center;gap:42px;margin:auto 0}
    .avatar{width:156px;height:156px;border-radius:50%;object-fit:cover;border:3px solid rgba(18,22,32,.12);flex-shrink:0;background:#fff}
    h1{margin:0 0 18px;font:520 64px/1.05 Newsreader,Georgia,serif;letter-spacing:-.04em;color:#121620}
    h1 em{font-style:italic;color:#b8331a}
    p{margin:0;font-size:25px;line-height:1.45;color:#586174;max-width:780px}
    .foot{display:flex;align-items:center;justify-content:space-between;padding-top:24px;border-top:1px solid rgba(18,22,32,.14);font-size:20px;color:#586174}
    .foot strong{color:#121620;font-weight:600}
  </style></head><body>
    <div class="bar"></div>
    <div class="top">
      <div class="brand"><img src="${markSvg}" width="40" height="40" alt="">Dadhichi</div>
      <div class="eyebrow">${escape(eyebrow)}</div>
    </div>
    <div class="mid">
      ${avatar ? `<img class="avatar" src="${avatar}" alt="">` : ''}
      <div>
        <h1>${heading}</h1>
        <p>${escape(sub)}</p>
      </div>
    </div>
    <div class="foot">
      <span>${escape(metaLine)}</span>
      <strong>dadhichi.works</strong>
    </div>
  </body></html>`
}

const topCreators = data.engineers
  .filter((e) => e.tier !== 'lab')
  .map((e) => ({ ...e, count: e.promptIds.filter((id) => currentIds.has(id)).length }))
  .filter((e) => e.count > 0)
  .sort((a, b) => b.count - a.count || a.account.localeCompare(b.account))
  .slice(0, 20)

const homeCard = {
  file: 'home.png',
  eyebrow: 'AI prompt library',
  heading: 'Discover AI prompts <em>by creator.</em>',
  sub: 'See how developers, designers, researchers and founders actually use AI.',
  metaLine: 'Organized by creator · Linked to original sources · Free',
  avatar: '',
}

const cards = args.only === 'home'
  ? [homeCard]
  : [
      homeCard,
      ...topCreators.map((c) => ({
        file: `creator-${c.account}.png`,
        eyebrow: `${c.regime} · ${c.handle}`,
        heading: escape(c.name),
        sub: c.role + (c.signature ? ' — ' + c.signature : ''),
        metaLine: `${c.count} documented AI ${c.count === 1 ? 'workflow' : 'workflows'} · Attributed & linked to original sources`,
        avatar: avatarDataUrl(c.avatar),
      })),
    ]

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  for (const card of cards) {
    await page.setContent(cardHtml(card), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const outPath = resolve(outDir, card.file)
    await page.screenshot({ path: outPath, type: 'png' })
    if (card.file === 'home.png') {
      copyFileSync(outPath, resolve(root, 'brand/dadhichi-og.png'))
    }
  }
  await page.close()
  console.log(`Generated ${cards.length} OG PNG card${cards.length === 1 ? '' : 's'} in public/brand/og/`)
} finally {
  await browser.close()
}
