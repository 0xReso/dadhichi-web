import { OPEN_SOURCE } from '../src/open-source.ts'
import { HOME_COPY } from '../src/home-copy.ts'
import { revisions, routeCases } from './route-cases.mjs'
import { isTheoPost } from './theo.mjs'
// Check the crawlable pages of the filtered artifact as a static host serves them.
// node scripts/pages-check.mjs [dist]. Set SCREENSHOT_DIR to keep pictures, REPORT to save the counts.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { everywhere, searchLibrary } from '../src/search.ts'

const dist = resolve(process.argv[2] || 'dist')
const shots = process.env.SCREENSHOT_DIR
if (shots) mkdirSync(shots, { recursive: true })
const data = JSON.parse(readFileSync(dist + '/data/library.json', 'utf8'))
assert.equal(data.meta.publicRelease, true, 'Build the filtered catalog first')
const prompts = data.prompts.filter(p => p.status === 'current')
const people = new Map(data.engineers.map(p => [p.account, p]))
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const send = (file, code = 200) => {
    const body = readFileSync(file)
    res.writeHead(code, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(body)
  }
  try {
    const file = resolve(dist, '.' + path.replace(/\/$/, '/index.html'))
    if (!file.startsWith(dist + '/')) throw Error()
    send(file)
  } catch {
    try { send(dist + '/404.html', 404) } catch { res.writeHead(404).end() }
  }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}/`

// Collect every failure, so a run on an older build reports how far it is from the target.
const failures = {}
let checks = 0
const note = (rule, where, ok) => {
  checks++
  failures[rule] ??= []
  if (!ok) failures[rule].push(where)
}
const caution = p => p.export?.caution ? `> **Caution, added by Dadhichi:** ${p.export.caution.text}\n\n` : ''
const markdown = /\]\(|`|\*\*/

// Search by task in the catalog visitors get.
// First scores, recorded on 25 December 2026. They only stop it getting worse. Both sets have
// been read since, so a claim that search improved needs a new unseen set.
for (const file of ['search-public', 'search-public-held-out']) {
  const { floor, queries, offTopic } = JSON.parse(readFileSync(new URL(`./fixtures/${file}.json`, import.meta.url)))
  const find = q => everywhere(searchLibrary(data, q)).map(hit => hit.doc.id)
  const found = queries.filter(([q, ids]) => find(q).slice(0, 3).some(id => ids.includes(id))).length
  console.log(`${file} · ${found}/${queries.length} top-three hits`)
  note('public search keeps its recorded score', `${file} ${found} of ${queries.length}`, found >= floor)
  note('unrelated searches return nothing', file, offTopic.every(q => !find(q).length))
}

const browser = await chromium.launch({ channel: 'chrome' })
// Home is prerendered, so its markup is there before the app. The loading message leaves when the app takes over.
const appReady = page => page.locator('#boot').waitFor({ state: 'detached' })
try {
  // 1. Every page, read with the browser's own HTML parser.
  const parser = await browser.newPage()
  const paths = ['creators', 'playbooks', 'prompts', 'collections', 'guides', 'about'].flatMap(dir =>
    readdirSync(resolve(dist, dir), { recursive: true }).filter(f => f.endsWith('index.html')).map(f => dir + '/' + f))
  const files = paths.map(path => [path, readFileSync(resolve(dist, path), 'utf8')])
  const parsed = new Map(await parser.evaluate(list => list.map(([path, html]) => {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const main = doc.querySelector('main').cloneNode(true)
    main.querySelectorAll('pre, code').forEach(el => el.remove())
    return [path, {
      codeBlocks: doc.querySelectorAll('.workflow-body pre').length,
      text: main.textContent,
      prompt: (doc.querySelector('pre[data-raw-prompt]') || doc.querySelector('pre'))?.textContent,
      button: !!doc.querySelector('button[data-copy]'),
      prefix: doc.querySelector('button[data-copy]')?.dataset.prefix ?? '',
      description: doc.querySelector('meta[name=description]').content,
      schema: JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent),
      links: Array.from(main.querySelectorAll('a'), a => a.getAttribute('href')),
    }]
  }), files))
  const homeTitle = await parser.evaluate(html => new DOMParser().parseFromString(html, 'text/html').title,
    readFileSync(resolve(dist, 'index.html'), 'utf8'))
  await parser.close()
  note('Jane Street preserves both skill map blocks', 'janestreet-socratic-tutor',
    parsed.get('prompts/janestreet-socratic-tutor/index.html')?.codeBlocks === 2)
  for (const [path, page] of parsed) {
    note('notes have no raw Markdown', path, !markdown.test(page.text))
    note('descriptions have no raw Markdown', path, !markdown.test(page.description))
    note('descriptions end cleanly within 160 characters', path,
      page.description.length <= 160 && /[.!?…]["”')]?$/.test(page.description) && !/\s…$/.test(page.description))
  }
  note('descriptions are distinct', 'duplicates', new Set(Array.from(parsed.values(), p => p.description)).size === parsed.size)
  for (const p of prompts) {
    const page = parsed.get(`prompts/${p.id}/index.html`)
    const person = people.get(p.account)
    const work = page.schema.mainEntity
    note('page text matches the catalog', p.id, page.prompt === p.prompt)
    note('prompt has a copy control', p.id, page.button && page.prefix === caution(p))
    note('author, source and license are named', p.id, page.text.includes('By ' + p.author) &&
      page.links.includes(p.source) && page.text.includes(isTheoPost(p) ? 'License not specified' : p.provenance.licence.name))
    note('structured data credits the author', p.id, work?.author?.name === p.author && work.isBasedOn === p.source &&
      work.author['@type'] === (person.tier === 'lab' ? 'Organization' : 'Person') && (isTheoPost(p) ? !('license' in work) : /^https:/.test(work.license)))
  }

  // Compare what is served before JavaScript with the loaded Home.
  const readIntro = root => root.evaluate(el =>
    ['h1', 'p', '.intro-links a', '.intro-meta'].map(q => el.querySelector(q).textContent.trim()))
  const staticHome = await browser.newPage({ javaScriptEnabled: false })
  await staticHome.goto(base)
  const intro = await readIntro(staticHome.locator('.intro'))
  assert.deepEqual(intro, [HOME_COPY.heading.plain + ' ' + HOME_COPY.heading.italic, HOME_COPY.intro,
    HOME_COPY.buttonLabel, HOME_COPY.smallLine(prompts.length, people.size)])
  assert.deepEqual(await staticHome.locator('.intro-links a').evaluateAll(list => list.map(a => a.getAttribute('href'))),
    [HOME_COPY.staticHref])
  await staticHome.close()

  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ reducedMotion, viewport: { width: 1366, height: 844 } })
    page.setDefaultTimeout(5000)
    await page.goto(base)
    await appReady(page)
    const links = await page.evaluate(() => ({
      internal: Array.from(document.links).filter(a => a.origin === location.origin).map(a => a.href),
      hashes: Array.from(document.querySelectorAll('a[href*="#/"]'), a => a.getAttribute('href')),
    }))
    console.log('Homepage', reducedMotion, links.hashes.length, 'hash links of', links.internal.length, 'internal')
    note('only Brand Kit needs a hash link on Home', reducedMotion,
      links.hashes.length <= 1 && links.hashes.every(hash => hash === '#/brand'))
    for (const href of new Set(links.internal)) {
      const { pathname, search, hash } = new URL(href)
      if (hash === '#/brand') continue
      note('clean homepage links resolve in dist', href, !search && !hash && pathname.endsWith('/') &&
        existsSync(resolve(dist, '.' + decodeURIComponent(pathname), 'index.html')))
    }
    await page.close()
  }

  const nav = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1366, height: 844 } })
  nav.setDefaultTimeout(5000)
  await nav.goto(base)
  await appReady(nav)
  await nav.evaluate(() => { window.sameDocument = true })
  const creators = nav.locator('.header nav').getByText('Creators', { exact: true })
  const spotlight = nav.locator('.spotlight a').first()
  const account = (await spotlight.getAttribute('href')).split('/').at(-2)
  const checkView = async (hash, selector) => {
    await nav.waitForURL(base + hash)
    await nav.locator(selector).waitFor()
    assert.ok(await nav.evaluate(() => window.sameDocument), 'reloaded at ' + hash)
  }
  for (const [link, hash, selector] of [
    [creators, '#/library?view=creators', '.studio .creator-banner'],
    [nav.locator('.intro-links a'), HOME_COPY.appHref, '.studio .collection'],
    [spotlight, '#/library?creator=' + account, '.studio .creator-banner'],
    [nav.locator('.pick-title'), '#/library?id=' + HOME_COPY.picks[0].id, '.studio .reader'],
  ]) {
    await link.click()
    await checkView(hash, selector)
    await nav.goBack()
    await checkView('', '.intro .source-link')
    await nav.goForward()
    await checkView(hash, selector)
    await nav.goBack()
    await checkView('', '.intro .source-link')
    note('plain clicks and history stay in the app', hash, nav.url() === base)
  }
  const openPublicPage = async (link, options, path) => {
    const [tab] = await Promise.all([nav.context().waitForEvent('page', { timeout: 5000 }), link.click(options)])
    await tab.waitForURL(base + path, { timeout: 5000 })
    await tab.locator('main h1').first().waitFor({ timeout: 5000 })
    await tab.close()
  }
  for (const options of [{ modifiers: ['ControlOrMeta'] }, { button: 'middle' }, { modifiers: ['Shift'] }]) {
    await openPublicPage(creators, options, 'creators/')
    await checkView('', '.intro .source-link')
    note('modified clicks use the public page', JSON.stringify(options), nav.url() === base)
  }
  await creators.press('Enter')
  await checkView('#/library?view=creators', '.studio .creator-banner')
  await nav.goto('about:blank')
  await nav.goto(base + '#/library?creator=theo')
  assert.equal(await nav.locator('.collection h1').innerText(), people.get('theo').name)
  await nav.locator('.collection-rows button').first().click()
  const author = nav.locator('.zen .author')
  await openPublicPage(author, { modifiers: ['ControlOrMeta'] }, 'creators/theo/')
  await author.click()
  await nav.locator('.zen').waitFor({ state: 'detached' })
  note('Zen author returns to the original creator address', 'theo', nav.url() === base + '#/library?creator=theo')
  await nav.close()

  for (const kind of ['network', 'http', 'damaged']) {
    const page = await browser.newPage()
    page.setDefaultTimeout(5000)
    await page.route('**/data/library.json', route => {
      if (kind === 'network') return route.abort()
      if (kind === 'http') return route.fulfill({ status: 503 })
      return route.fulfill({ contentType: 'application/json', body: '{"meta":' })
    }, { times: 1 })
    await page.goto(base)
    await page.locator('.boot-status [data-problem="' + kind + '"] [role=alert] h2').waitFor()
    assert.equal(await page.locator('h1').count(), 1)
    assert.equal(await page.locator('.intro h1').textContent(), intro[0])
    await page.locator('.spotlight a[href^="./creators/"]').first().waitFor()
    await page.getByRole('button', { name: 'Try again' }).click()
    await appReady(page)
    note('failed downloads preserve Home and retry restores the app', kind, await page.locator('.intro .source-link').isVisible())
    await page.close()
  }

  // The app adopts the prerendered Home: the same elements, in the same place, with no entrance replayed.
  const takeovers = [390, 1440].flatMap(width => ['no-preference', 'reduce'].flatMap(motion => ['light', 'dark'].map(theme => [width, motion, theme])))
  await Promise.all(takeovers.map(async ([width, reducedMotion, theme]) => {
    const where = `${width} ${reducedMotion} ${theme}`
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion })
    await context.addInitScript(mode => {
      localStorage.setItem('dadhichi.mode', mode)
      localStorage.setItem('dadhichi.stack.v7', JSON.stringify({ ids: ['anthropic-frontend-design'], custom: {}, target: 'CLAUDE.md' }))
    }, theme)
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const problems = []
    page.on('pageerror', e => problems.push(e.message))
    page.on('console', m => m.type() === 'error' && /hydrat|did not match/i.test(m.text()) && problems.push(m.text()))
    // Ad blockers stop the analytics script the host adds. That is not a problem with the page.
    await page.route('https://blocked.test/**', route => route.abort())
    let release
    const held = new Promise(done => { release = done })
    await page.route('**/data/library.json', async route => { await held; await route.continue() })
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => new Promise(done => document.head.append(Object.assign(document.createElement('script'),
      { type: 'module', src: 'https://blocked.test/beacon.js', onerror: () => setTimeout(done) }))))
    note('blocked third-party scripts show no error', where, !(await page.locator('.problem').count()))
    const measure = () => page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations === 1).map(a => a.finished))
      window.parts ??= ['.logo', '.search-trigger', '.header .vr', '.intro .source-link', '.intro h1', '.intro-links a', '.intro-meta',
        '.pick', '.pick-title', '.launch', '.destinations', '.creators', '.spotlight a', '.origin', '.shelves footer'].map(q => [q, document.querySelector(q)])
      return parts.map(([q, el]) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [q, el === document.querySelector(q), ...[x + (el.closest('.creator-run')?.parentElement.scrollLeft ?? 0), y + scrollY, width, height].map(Math.round)].join(' ')
      })
    })
    const before = await measure()
    await page.evaluate(() => { window.replays = 0; document.addEventListener('animationstart', () => replays++, true); scrollTo(0, 120) })
    release()
    await appReady(page)
    await page.waitForTimeout(150)
    const after = await measure()
    note('the app keeps every prerendered element in place', `${where}: ${after.find((part, i) => part !== before[i])}`,
      after.every(part => part.split(' ').includes('true')) && after.join() === before.join())
    note('the app replays no entrance and keeps the scroll position', where, await page.evaluate(() => !replays && scrollY === 120))
    note('the prerendered Home hydrates without errors', `${where}: ${problems[0]}`, !problems.length)
    await context.close()
  }))

  const app = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1366, height: 844 } })
  app.setDefaultTimeout(5000)
  const button = name => app.getByRole('button', { name, exact: true })
  const studio = app.locator('.header [aria-label="Stack Studio"]')
  await app.goto(base)
  await appReady(app)
  assert.equal(await studio.count(), 0)
  await app.goto(base + '#/library?id=anthropic-frontend-design')
  await app.locator('.reader .actions').waitFor()
  assert.equal(await button('Customize').count(), 0)
  assert.equal(await button('Changes').count(), 0)
  await button('Stack').click()
  await studio.click()
  await button('Remove').click()
  await studio.waitFor({ state: 'detached' })
  await app.keyboard.press('Escape')
  await app.locator('dialog').waitFor({ state: 'detached' })
  note('Stack Studio follows stack membership', 'add and remove', await studio.count() === 0)

  await app.goto(base + 'creators/theo/')
  await app.locator('nav[aria-label="Main"]').getByText('Search', { exact: true }).click()
  await app.locator('dialog.palette input').waitFor()
  note('Search opens from a nested public page', 'theo', app.url() === base + '#/library')
  await app.goBack()
  await app.waitForURL(base + 'creators/theo/')
  note('Back leaves a redirected page in one step', 'search', app.url() === base + 'creators/theo/')

  for (const [from, target, notice] of routeCases) {
    await app.goto('about:blank')
    await app.goto(base + from)
    await app.locator('.studio, .pages.brand').waitFor()
    await app.waitForURL(base + target)
    note('legacy links reach the expected address', from, app.url() === base + target)
    if (notice) note('retired links explain the move', from, await app.locator('.toast').innerText() === notice)
    if (from === '#/search') await app.locator('dialog.palette input').waitFor()
    if (target.includes('not-in-this-library')) {
      await app.locator('.studio > .missing').waitFor()
      note('unknown legacy IDs never substitute a prompt', from, !(await app.locator('.reader, .collection').count()))
    }
    if (target.startsWith('#/library?view=') && target.includes('&id=')) {
      const id = target.split('&id=')[1]
      const title = data.playbooks.find(b => b.id === id)?.problem ?? data.students.tracks.find(t => t.id === id)?.name
      note('redirect opens the named collection', from, (await app.locator('.collection h1').innerText()) === title)
    }
    if (target === '#/brand') {
      const text = await app.locator('main.brand').innerText()
      note('Brand Kit lists the interface and reader fonts', target, text.includes('Manrope') && text.includes('Geist'))
    }
  }
  for (const id of revisions) {
    await app.goto(base + '#/library?id=' + id)
    await app.locator('.reader .actions').waitFor()
    note('reader hides Changes tab', id, await button('Changes').count() === 0)
  }
  await app.close()
  console.log(`Checked ${routeCases.length} addresses in Chrome`)

  // Test both routes from the creator page through to the actual clipboard.
  const theo = people.get('theo')
  const entries = theo.promptIds.map(id => prompts.find(p => p.id === id))
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'] })
    page.setDefaultTimeout(5000)
    // Creator rows open Zen, which has separate, user-controlled typography.
    await page.goto(base + '#/library?id=anthropic-frontend-design')
    const typography = await page.locator('.reader:not(.focus-paper) .prose').evaluate(async el => {
      await document.fonts.ready
      const style = getComputedStyle(el)
      return [style.fontFamily.split(',')[0], style.fontSize, style.lineHeight, document.fonts.check('16px Geist')]
    })
    assert.deepEqual(typography, ['Geist', '16px', '28px', true])
    for (const [index, p] of entries.entries()) {
      await page.goto(base + 'creators/theo/')
      await page.getByRole('link', { name: p.title }).click()
      assert.equal(new URL(page.url()).pathname, '/prompts/' + p.id + '/')
      await page.getByRole('button', { name: 'Copy Prompt', exact: true }).click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), p.prompt)
      await page.goto(base + '#/library?creator=theo')
      const row = page.locator('.collection-rows button').nth(index)
      await row.waitFor()
      if (shots && !index) await page.screenshot({ path: `${shots}/theo-${width}.png` })
      assert.equal(await row.locator('b').innerText(), p.title)
      await row.click()
      const copy = page.getByRole('button', { name: 'Copy original prompt', exact: true })
      const primary = page.locator('.prompt-actions').getByRole('button', { name: 'Copy Prompt', exact: true })
      await primary.waitFor()
      const box = await primary.boundingBox()
      assert.ok(box.height >= 44 && box.y >= 0 && box.y + box.height <= 844 && box.x + box.width <= width)
      assert.equal(await primary.innerText(), 'Copy Prompt')
      if (shots && index === 3) await page.screenshot({ path: `${shots}/reader-${width}.png` })
      await page.evaluate(() => navigator.clipboard.writeText(''))
      await primary.click()
      await primary.getByText('Copied', { exact: true }).waitFor()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), p.prompt)
      await page.evaluate(() => navigator.clipboard.writeText(''))
      await copy.click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), p.prompt)
      assert.equal(await page.locator('.reader h1').first().innerText(), p.title)
    }
    for (const p of [prompts[0], prompts.find(entry => entry.export?.caution)]) {
      await page.goto('about:blank')
      await page.goto(base + '#/library?id=' + p.id)
      const actions = page.locator('.reader .prompt-actions')
      const label = caution(p) ? 'Copy with caution' : 'Copy Prompt'
      const button = actions.getByRole('button', { name: label, exact: true })
      await button.click()
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), caution(p) + p.prompt)
      await actions.getByRole('button', { name: 'Use prompt' }).click()
      assert.ok(await page.locator('.reader-handoff').evaluate(el => el === document.activeElement))
    }
    await page.close()
    console.log('Theo · all ten static and in-app clipboard checks passed at ' + width)
  }
  const wiki = data.playbooks.find(b => b.id === 'obsidian-ai-agents')
  const vault = await browser.newPage({ reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] })
  vault.setDefaultTimeout(5000)
  for (const surface of ['public', 'app']) {
    if (surface === 'public') await vault.goto(base + 'playbooks/' + wiki.id + '/')
    else {
      await vault.goto(base + '#/search')
      const palette = vault.locator('dialog.palette input')
      await palette.fill('Obsidian')
      await palette.press('Enter')
      await vault.waitForURL(base + '#/library?view=playbooks&id=' + wiki.id)
    }
    const kit = vault.locator('.vault-kit')
    await kit.waitFor()
    const [download] = await Promise.all([vault.waitForEvent('download'), kit.locator('a[download]').click()])
    note('both playbook downloads match the built vault', surface, download.suggestedFilename() === wiki.id + '.zip' &&
      readFileSync(await download.path()).equals(readFileSync(resolve(dist, 'kits/' + wiki.id + '.zip'))))
    for (const [index, resource] of wiki.kit.resources.entries()) {
      const row = kit.locator('details').nth(index)
      await row.locator('summary').click()
      await vault.evaluate(() => navigator.clipboard.writeText(''))
      await row.getByRole('button', { name: 'Copy instructions' }).click()
      await row.getByText(/Copied/).first().waitFor()
      note('each kit control copies only its own instructions', surface + ' ' + resource.name,
        await vault.evaluate(() => navigator.clipboard.readText()) === resource.prompt)
    }
  }
  await vault.close()
  // 2. What a visitor sees and can do, at phone and desktop widths in both themes.
  const longest = prompts.reduce((a, b) => (a.prompt.length > b.prompt.length ? a : b))
  const linked = prompts.find(p => p.note?.includes(']('))
  const cautioned = prompts.find(p => p.export?.caution)
  const samples = [...new Set([prompts[0], longest, linked, cautioned])]
  const views = [320, 390, 1366].flatMap(width => ['light', 'dark'].map(theme => [width, theme]))
  // Chrome shares the clipboard across contexts. Keep each copy and read together.
  let clipboard = Promise.resolve()
  await Promise.all(views.map(async ([width, theme]) => {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'] })
    await context.addInitScript(mode => localStorage.setItem('dadhichi.mode', mode), theme)
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const problems = []
    page.on('pageerror', e => problems.push(e.message))
    page.on('response', r => { if (r.status() >= 400) problems.push(r.url()) })
    await page.goto(base)
    await appReady(page)
    await page.evaluate(() => document.fonts.ready)
    const screen = async name => {
      const where = `${name}-${width}-${theme}`
      const overflow = await page.evaluate(async () => {
        await document.fonts.ready
        const panes = document.querySelectorAll('html, .header, .collection, .reading-scroll, .paper, .actions, .fill')
        return [...panes].filter(el => el.scrollWidth > el.clientWidth).map(el => el.className || el.tagName)
      })
      note('app pages fit without horizontal overflow', where + ' ' + overflow.join(', '), !overflow.length)
      if (shots) {
        // Motion moves the selected tab indicator with a spring outside CSS animations.
        await page.waitForFunction(() => [...document.querySelectorAll('.slider')].every(el =>
          !el.checkVisibility() || getComputedStyle(el).transform === 'none'))
        await page.screenshot({ path: `${shots}/${where}.png`, animations: 'disabled' })
      }
    }
    assert.deepEqual(await readIntro(page.locator('.intro')), intro)
    assert.deepEqual(await page.locator('.intro-links a').evaluateAll(list => list.map(a => a.getAttribute('href'))),
      [HOME_COPY.staticHref])
    assert.deepEqual(await page.locator('nav[aria-label="Main"] a').allTextContents(), ['Playbooks', 'Creators', 'Library'])
    await page.locator('.search-trigger').waitFor()
    const footer = await page.locator('footer a').evaluateAll(links => links.map(a => a.href))
    note('Home footer includes public directories', `${width} ${theme}`,
      ['collections/', 'guides/', 'about/'].every(path => footer.includes(base + path)))
    await screen('home')
    note('rendered app has no curator credit', `${width} ${theme}`, !/curated\s+by/i.test(await page.locator('.app').innerText()))
    for (const selector of ['.intro .source-link', 'footer .footer-source']) {
      const where = `${selector} ${width} ${theme}`
      const link = page.locator(selector)
      const box = await link.boundingBox()
      note('homepage source links identify the public repository', where,
        await link.getAttribute('href') === 'https://github.com/0xReso/dadhichi-web' &&
        (await link.innerText()).trim() === OPEN_SOURCE.label &&
        await link.getAttribute('title') === OPEN_SOURCE.linkTitle &&
        (await link.getAttribute('aria-label') || '').includes(OPEN_SOURCE.linkTitle))
      note('source links fit and have touch targets', where,
        box && box.x >= 0 && box.x + box.width <= width && box.height >= 44 &&
        await link.evaluate(el => el.scrollWidth <= el.clientWidth))
      const logo = link.locator('.mark-github:visible')
      note('GitHub mark matches the theme', where, await logo.count() === 1 &&
        await logo.evaluate((img, mode) => img.naturalWidth > 0 && img.classList.contains('on-' + mode), theme))
    }
    const hero = await page.locator('.intro h1').evaluate(el => {
      const { left, right, top } = el.getBoundingClientRect()
      // Descenders may extend below a tight line box. Check the actual space before the next paragraph.
      const fitsHeight = el.scrollHeight <= el.clientHeight || (getComputedStyle(el).overflowY === 'visible' &&
        top + el.scrollHeight <= el.nextElementSibling.getBoundingClientRect().top)
      return { left, right, fits: el.scrollWidth <= el.clientWidth && fitsHeight }
    })
    const button = await page.locator('.intro-links a').boundingBox()
    note('homepage heading fits and the button is in view', `${width} ${theme}`,
      hero.fits && hero.left >= 0 && hero.right <= width && button.y >= 0 && button.y + button.height <= 844)
    if (shots) {
      for (const area of ['contribute', 'shelves footer']) {
        await page.locator('.' + area).screenshot({ path: `${shots}/${area.split(' ').at(-1)}-${width}-${theme}.png`, animations: 'disabled' })
      }
    }
    const sourceLinks = await page.locator('.contribute a').evaluateAll(list => list.map(a => a.href))
    note('application licensing and contribution guide are public', `${width} ${theme}`,
      sourceLinks[0] === 'https://github.com/0xReso/dadhichi-web/blob/main/LICENSE' &&
      sourceLinks[1] === 'https://github.com/0xReso/dadhichi-web/blob/main/CONTRIBUTING.md')
    await page.goto(base + '#/library?view=playbooks&id=grading-reliability')
    await page.locator('.playbook-stack').scrollIntoViewIfNeeded()
    await screen('playbook')
    await page.goto(base + '#/library?view=playbooks&id=' + wiki.id)
    const firstResource = page.locator('.vault-kit summary').first()
    await firstResource.click()
    await screen('obsidian')
    await page.locator('.vault-kit details[open] pre').scrollIntoViewIfNeeded()
    await screen('obsidian-instructions')
    await page.goto(base + '#/library?view=students&id=first-pr')
    await page.locator('.track-principles').waitFor()
    assert.equal(await page.locator('.collection-rows button').count(), 4)
    await screen('students')
    await page.goto(base + '#/library?id=doylegarvan-support-ticket')
    await page.getByRole('button', { name: 'Customize', exact: true }).click()
    const fields = page.locator('.fill textarea')
    await fields.first().waitFor()
    note('Customize starts with empty fields', `${width} ${theme}`,
      await fields.evaluateAll(list => list.length > 0 && list.every(el => el.value === '')))
    await screen('customize')
    const targets = [...samples.map(p => ['prompts/' + p.id + '/', p]), ['creators/'], ['playbooks/'], ['playbooks/' + wiki.id + '/'],
      ['collections/'], ['collections/principal-engineering/'], ['guides/'], ['guides/how-creators-use-ai/'], ['about/'],
      ['creators/' + samples[0].account + '/'], ['playbooks/' + data.playbooks[0].id + '/']]
    for (const [path, p] of targets) {
      const where = `${path} ${width} ${theme}`
      await page.goto(base + path)
      const look = await page.evaluate(async () => {
        await document.fonts.ready
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        const rgb = color => {
          canvas.clearRect(0, 0, 1, 1)
          canvas.fillStyle = color
          canvas.fillRect(0, 0, 1, 1)
          return [...canvas.getImageData(0, 0, 1, 1).data]
        }
        const light = c => c.slice(0, 3).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
        const background = el => {
          for (; el; el = el.parentElement) {
            const c = rgb(getComputedStyle(el).backgroundColor)
            if (c[3] === 255) return c
          }
          return [255, 255, 255]
        }
        let contrast = 21
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        while (walk.nextNode()) {
          const el = walk.currentNode.parentElement
          if (!walk.currentNode.data.trim() || !el.checkVisibility() || el.closest('script,style')) continue
          const [a, b] = [light(rgb(getComputedStyle(el).color)), light(background(el))].sort((x, y) => y - x)
          contrast = Math.min(contrast, (a + 0.05) / (b + 0.05))
        }
        const face = q => {
          const el = Array.from(document.querySelectorAll(q)).find(node => node.checkVisibility())
          return el ? getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '') : null
        }
        return {
          contrast, dark: light(background(document.body)) < 0.2,
          faces: [face('h1'), face('main p, main li'), face('pre')],
          loaded: Array.from(document.fonts).filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, '')),
          overflow: document.documentElement.scrollWidth - innerWidth,
        }
      })
      note('no horizontal overflow', where, look.overflow <= 0)
      note('text contrast is at least 4.5', where, look.contrast >= 4.5)
      note('page follows the chosen theme', where, look.dark === (theme === 'dark'))
      note('page uses the site typefaces', where, look.faces[0] === 'Manrope' && look.faces[1] === 'Manrope' &&
        [null, 'JetBrains Mono'].includes(look.faces[2]) && look.faces.every(f => !f || look.loaded.includes(f)))
      if (shots) await page.screenshot({ path: `${shots}/${path.replaceAll('/', '-')}${width}-${theme}.png` })
      if (!p) continue
      const button = page.locator('button[data-copy]')
      const box = await button.count() ? await button.boundingBox() : null
      note('copy control is in the first screen and at least 44px tall', where, !!box && box.height >= 44 && box.y + box.height <= 844)
      if (!box) {
        note('copy gives the exact text', where, false)
        note('blocked clipboard leaves the text selected', where, false)
        continue
      }
      clipboard = clipboard.then(async () => {
        await page.bringToFront()
        await page.evaluate(() => navigator.clipboard.writeText(''))
        await button.press('Enter')
        await page.locator('[role=status]:not(:empty)').waitFor()
        note('copy gives the exact text', where, await page.evaluate(() => navigator.clipboard.readText()) === caution(p) + p.prompt)
      })
      await clipboard
      await page.reload()
      await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(Error('blocked')) })
      await button.click()
      await page.locator('[role=status]:not(:empty)').waitFor()
      note('blocked clipboard leaves the text selected', where,
        (await page.evaluate(() => getSelection().toString())).trim().slice(-40) === p.prompt.trim().slice(-40))
    }
    note('no page errors or failed requests', `${width} ${theme}: ${problems[0]}`, !problems.length)
    await context.close()
  }))

  // 3. Without JavaScript the prompt and its source stay readable and no dead button shows.
  const plain = await browser.newPage({ javaScriptEnabled: false })
  await plain.goto(base + 'prompts/' + samples[0].id + '/')
  note('page works without JavaScript', samples[0].id, await plain.locator('.workflow-body').isVisible() &&
    !(await plain.locator('button').count() && await plain.locator('button').isVisible()))

  // 4. Links to entries that are not here. They must never open someone else's work instead.
  const absent = 'not-in-this-library'
  const dead = [['library?id=' + absent, 'library'], ['library?creator=' + absent, 'library'],
    ['library?view=playbooks&id=' + absent, 'library'], ['library?view=creators&id=' + absent, 'library'],
    ['trending?id=' + absent, 'trending']].map(([route, section]) => ['#/' + route, section])
  dead.push(['#p-' + absent, 'library'])
  const book = data.playbooks[0], item = data.trending.items[0], [mine, shared] = prompts
  await Promise.all([390, 1366].map(async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(5000)
    const open = async url => {
      await page.goto('about:blank')
      await page.goto(base + url)
      await page.locator('.header').waitFor()
      await page.locator('.studio, .desk, .pages').first().waitFor()
      await page.waitForTimeout(150)
    }
    const attempt = async (rule, where, check) => {
      try { note(rule, where, await check()) } catch (error) { note(rule, where + ' (' + error.message.split('\n')[0] + ')', false) }
    }
    for (const [url, section] of dead) {
      const where = url + ' ' + width
      await open(url)
      const pane = page.locator('.studio > .missing')
      await attempt('missing entry says so and shows nobody else’s work', where, async () =>
        await pane.isVisible() && !(await page.locator('.reader, .collection').count()) &&
        !(await page.locator('.index-row[aria-current=true]').count()) &&
        /isn’t in the library/.test(await pane.innerText()) && !(await page.locator('body').innerText()).includes(absent))
      await attempt('missing entry has a clear tab title', where, async () => /^Not found · /.test(await page.title()))
      await attempt('search and browsing recover by keyboard', where, async () => {
        await pane.getByRole('button', { name: 'Search the library' }).press('Enter')
        await page.locator('dialog.palette input').waitFor()
        await page.keyboard.press('Escape')
        await page.locator('dialog.palette').waitFor({ state: 'detached' })
        await pane.getByRole('button', { name: 'Browse all' }).press('Enter')
        await pane.waitFor({ state: 'detached' })
        await page.locator('.index-row').first().waitFor()
        return new URL(page.url()).hash.startsWith('#/' + section)
      })
      if (shots && url === dead[1][0]) {
        await open(url)
        await page.screenshot({ path: `${shots}/missing-creator-${width}.png` })
      }
    }
    await attempt('entries open in their own section', 'trending item in library ' + width, async () => {
      await open('#/library?id=' + encodeURIComponent(item.id))
      return new URL(page.url()).hash.startsWith('#/trending?id=') && (await page.locator('.reader h1').first().innerText()) === item.title
    })
    await attempt('entries open in their own section', 'link from another vault ' + width, async () => {
      await open('#/')
      await page.evaluate(id => localStorage.setItem('dadhichi.vault', JSON.stringify([id])), mine.id)
      await open('#/library?view=saved&id=' + shared.id)
      return (await page.locator('.reader h1').first().innerText()) === shared.title
    })
    for (const [url, title] of [['#/library?view=playbooks&id=' + book.id, book.problem], ['#/library?id=' + shared.id, shared.title],
      ['#/library?creator=' + shared.account, people.get(shared.account).name]]) {
      await attempt('tab titles name the open entry', url + ' ' + width, async () => {
        await open(url)
        return await page.title() === title + ' · Dadhichi'
      })
    }
    await attempt('unknown section opens Home with its title', '#/nope ' + width, async () => {
      await open('#/nope')
      return await page.title() === homeTitle
    })
    for (const path of ['nope', 'prompts/' + absent + '/', 'creators/a/b/c/']) {
      await attempt('missing page address shows the site’s own 404', path + ' ' + width, async () => {
        const response = await page.goto(base + path)
        const links = await page.locator('main a').evaluateAll(list => list.map(a => a.href))
        if (shots && path !== 'nope') await page.screenshot({ path: `${shots}/404-${width}.png` })
        return response.status() === 404 && links.length >= 3 && await page.locator('meta[name=robots][content^=noindex]').count() === 1 &&
          (await Promise.all(links.map(url => page.request.get(url)))).every(r => r.ok()) &&
          await page.evaluate(() => document.fonts.ready.then(() => getComputedStyle(document.querySelector('h1')).fontFamily.startsWith('Manrope') &&
            Array.from(document.images).every(img => !img.checkVisibility() || img.naturalWidth > 0)))
      })
    }
    await attempt('prompt index lists every prompt with its author', String(width), async () => {
      const response = await page.goto(base + 'prompts/')
      const rows = await page.locator('main ul.list li').allInnerTexts()
      if (shots) await page.screenshot({ path: `${shots}/prompts-${width}.png` })
      return response.status() === 200 && rows.length === prompts.length &&
        prompts.every(p => rows.some(row => row.includes(p.title) && row.includes(p.author))) &&
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    })
    await page.close()
  }))
} finally {
  await browser.close()
  server.close()
}
note('sitemap leaves out the 404 page', 'sitemap.xml', !readFileSync(dist + '/sitemap.xml', 'utf8').includes('404'))
const report = Object.entries(failures).map(([rule, list]) => `${list.length ? 'FAIL' : 'pass'}  ${rule}${list.length ? ` · ${list.length} · ${list.slice(0, 3).join(' | ')}` : ''}`).join('\n')
console.log(report)
if (process.env.REPORT) writeFileSync(process.env.REPORT, report + '\n')
assert(Object.values(failures).every(list => !list.length), 'Crawlable pages need work')
console.log(`Crawlable pages passed · ${checks} checks across ${Object.keys(failures).length} rules · ${prompts.length} prompts, ${data.engineers.length} creators, ${data.playbooks.length} playbooks`)
