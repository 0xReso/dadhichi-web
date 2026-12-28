import { isTheoPost } from './theo.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { HOME_COPY } from '../src/home-copy.ts'
import { discovery, homeStaticHtml, validateGuideQuotes } from './discovery.mjs'
import { GUIDES } from './editorial.mjs'
import { hasRetiredId, siteCopy } from './catalog-checks.mjs'
import { simplifyCatalog } from './simplify-catalog.mjs'
import { searchLibrary, everywhere, libraryDocs } from '../src/search.ts'

const catalog = JSON.parse(readFileSync('public/data/library.json'))
test('catalog is public and includes credited prompts', () => {
  assert.equal(catalog.meta.publicRelease, true)
  assert.ok(catalog.prompts.length)
  for (const p of catalog.prompts.filter(p => p.status === 'current')) {
    assert.ok(p.author && p.prompt && p.source.startsWith('https://'), p.id)
    const url = p.provenance.licence.url
    assert.ok(isTheoPost(p) || url.startsWith('https://') || (/^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(url) && existsSync('public/' + url)), p.id)
  }
})
test('license notices match their content hashes and evidence is gone', () => {
  assert(!existsSync('public/data/evidence'))
  assert(!existsSync('src/evidence.json'))
  const folder = 'public/data/notices'
  const files = readdirSync(folder)
  assert.ok(files.length)
  for (const f of files) assert.equal(f, createHash('sha256').update(readFileSync(folder + '/' + f)).digest('hex') + '.txt')
})
test('reader can find code review prompts', () => {
  assert.ok(everywhere(searchLibrary(catalog, 'code review')).length)
})

test('Theo has ten distinct, verbatim prompts in the reader', () => {
  const creator = catalog.engineers.find(c => c.account === 'theo')
  const entries = creator.promptIds.map(id => catalog.prompts.find(p => p.id === id))
  assert.equal(entries.length, 10)
  assert.equal(new Set(entries.map(p => p.source)).size, 10)
  assert.ok(entries.every(p => p.status === 'current' && isTheoPost(p)))
  assert.match(entries[3].note, /@tobi/)
  assert.equal(isTheoPost({ ...entries[0], prompt: 'changed' }), false)
  assert.ok(everywhere(searchLibrary(catalog, 'Theo')).some(hit => hit.doc.id === 'theo'))
})

test('Jane Street Socratic Tutor is credited, MIT licensed, and searchable', () => {
  const creator = catalog.engineers.find(c => c.account === 'janestreet')
  assert.equal(creator?.name, 'Jane Street')
  assert.deepEqual(creator.promptIds, ['janestreet-socratic-tutor'])
  const matches = catalog.prompts.filter(p => p.id === 'janestreet-socratic-tutor')
  assert.equal(matches.length, 1)
  const entry = matches[0]
  assert.equal(entry.author, 'Jane Street')
  assert.equal(entry.title, 'Socratic tutor')
  assert.equal(entry.status, 'current')
  assert.match(entry.source, /^https:\/\/github\.com\/janestreet\/agent_skills\/blob\/[0-9a-f]{40}\/socratic-tutor\/SKILL\.md$/)
  assert.equal(entry.provenance.licence.name, 'MIT')
  assert.equal(entry.provenance.licence.url, 'licenses/janestreet.txt')
  assert.ok(existsSync('public/' + entry.provenance.licence.url))
  assert.ok(everywhere(searchLibrary(catalog, 'Jane Street Socratic Tutor')).some(hit => hit.doc.id === 'janestreet-socratic-tutor'))
})

test('Quant prompts and skills are credited, pinned, licensed, and searchable', () => {
  const profileTitles = {
    ml4t: 'Machine Learning for Algorithmic Trading, by Stefan Jansen',
    hkuds: 'Vibe-Trading',
    microsoft: 'RD-Agent',
    ai4finance: 'FinRobot',
  }
  const expected = [
    ['numerai-research', 'numerai', 'Numerai', 'MIT', 'licenses/numerai.txt'],
    ['numerai-experiment-design', 'numerai', 'Numerai', 'MIT', 'licenses/numerai.txt'],
    ['ml4t-lookahead-bias', 'ml4t', 'ML for Trading', 'Apache 2.0', 'licenses/ml4t.txt'],
    ['ml4t-deflated-sharpe', 'ml4t', 'ML for Trading', 'Apache 2.0', 'licenses/ml4t.txt'],
    ['alpaca-trading-api-backtesting', 'alpacahq', 'Alpaca', 'Apache 2.0', 'licenses/alpacahq.txt'],
    ['hkuds-research-discipline', 'hkuds', 'Data Intelligence Lab @ HKU', 'MIT', 'licenses/hkuds.txt'],
    ['tradermonty-trading-strategy-auditor', 'tradermonty', 'TraderMonty', 'MIT', 'licenses/tradermonty.txt'],
    ['microsoft-factor-hypothesis-specification', 'microsoft', 'Microsoft', 'MIT', 'licenses/microsoft.txt'],
    ['ai4finance-investment-committee-judge', 'ai4finance', 'AI4Finance Foundation', 'Apache 2.0', 'licenses/ai4finance.txt'],
    ['tauricresearch-bull-researcher', 'tauricresearch', 'Tauric Research', 'Apache 2.0', 'licenses/tauricresearch.txt'],
    ['quantconnect-algorithm-code-quality', 'quantconnect', 'QuantConnect', 'Apache 2.0', 'licenses/quantconnect.txt'],
  ]
  for (const [id, account, author, licenceName, licenceUrl] of expected) {
    const creator = catalog.engineers.find(c => c.account === account)
    assert.ok(creator, 'Missing creator ' + account)
    assert.ok(creator.promptIds.includes(id), account + ' missing prompt ' + id)
    assert.ok(existsSync('public/' + creator.avatar), 'Missing avatar for ' + account)
    assert.ok(existsSync('public/' + creator.avatar.replace('assets/avatars/', 'assets/backup/avatars/')), 'Missing backup avatar for ' + account)
    const matches = catalog.prompts.filter(p => p.id === id)
    assert.equal(matches.length, 1, 'Expected single entry for ' + id)
    const entry = matches[0]
    assert.equal(entry.author, author)
    assert.equal(creator.name, author)
    if (profileTitles[account]) assert.equal(creator.title, profileTitles[account])
    if (account === 'alpacahq') assert.ok(entry.source.includes('/blob/7a2769e169a2369dc7b36f6016d9018c612f7925/'))
    assert.equal(entry.status, 'current')
    assert.match(entry.source, /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[0-9a-f]{40}\//)
    assert.equal(entry.provenance.licence.name, licenceName)
    assert.equal(entry.provenance.licence.url, licenceUrl)
    assert.ok(existsSync('public/' + licenceUrl), 'Missing bundled license ' + licenceUrl)
    assert.ok(everywhere(searchLibrary(catalog, entry.title)).some(hit => hit.doc.id === id), 'Search failed for ' + id)
  }
})

test('catalog is the repeatable simplified release', () => {
  const raw = readFileSync('public/data/library.json', 'utf8')
  assert(!hasRetiredId(raw))
  assert(simplifyCatalog(JSON.parse(raw)) === raw)
  for (const key of ['arena', 'tree', 'activityLog', 'originals', 'diffs']) assert(!(key in catalog))
  assert.doesNotMatch(JSON.stringify(catalog.meta), /\btested\b/i)
})

test('app copy is free of testing claims and retired IDs stay confined to redirects', () => {
  for (const file of ['index.html', ...readdirSync('src', { recursive: true }).map(f => 'src/' + f)]) {
    if (!/\.(tsx?|css|html|json)$/.test(file)) continue
    const text = readFileSync(file, 'utf8')
    if (file !== 'src/routes.ts') assert(!hasRetiredId(text), file)
    assert.doesNotMatch(text, /\btested\b/i, file)
  }
})

test('playbooks, stacks, study tracks and Home picks resolve to current prompts', () => {
  const current = new Map(catalog.prompts.filter(p => p.status === 'current').map(p => [p.id, p]))
  const check = id => assert(current.has(id), id)
  assert.equal(HOME_COPY.picks.length, 6)
  HOME_COPY.picks.forEach(p => check(p.id))
  for (const b of catalog.playbooks) {
    assert(b.entries.length)
    for (const e of b.entries) {
      check(e.promptId)
      const p = current.get(e.promptId)
      assert.equal(e.account, p.account)
      assert.equal(e.title, p.title)
    }
  }
  assert.equal(catalog.stacks.length, 7)
  for (const s of catalog.stacks) {
    assert(catalog.playbooks.some(b => b.id === s.playbookId))
    assert(s.promptIds.length)
    s.promptIds.forEach(check)
    assert.deepEqual(s.items.map(i => i.promptId), s.promptIds)
    assert.equal(s.stats.tokens, s.promptIds.reduce((sum, id) => sum + current.get(id).xray.tokens, 0))
  }
  const tracks = catalog.students.tracks
  assert.equal(tracks.length, 3)
  assert.equal(tracks.find(t => t.id === 'first-pr').promptIds.length, 4)
  assert.equal(new Set(tracks.flatMap(t => t.promptIds)).size, 13)
  for (const t of tracks) t.promptIds.forEach(check)
})

test('search opens the mapped playbook for stacks and the Library for study tracks', () => {
  const docs = libraryDocs(catalog)
  for (const s of catalog.stacks) {
    const book = docs.find(d => d.id === s.playbookId)
    assert(book.names.includes(s.name) && book.details.includes(s.tagline))
    assert.equal(everywhere(searchLibrary(catalog, s.name))[0].doc.id, s.playbookId)
  }
  for (const t of catalog.students.tracks)
    assert.equal(docs.find(d => d.id === t.id).url, '#/library?view=students&id=' + t.id)
  assert(!docs.some(d => ['Arena', 'Original', 'Stack', 'Diff'].includes(d.kind)))
})

test('generated public HTML has no retired links or site-wide testing claims', () => {
  function check(file, html) {
    if (!file.endsWith('.html')) return
    assert(!hasRetiredId(html), file)
    assert.doesNotMatch(siteCopy(html, '/' + file.replace(/index\.html$/, '')), /\btested\b/i, file)
  }
  check('index.html', homeStaticHtml(catalog))
  discovery(catalog, 'https://example.org/', check)
})

test('discovery rejects a broken playbook instead of publishing a fallback link', () => {
  const broken = structuredClone(catalog)
  broken.playbooks[0].entries[0].promptId = 'missing-test-prompt'
  assert.throws(() => discovery(broken, 'https://example.org/', () => {}), /Missing prompt missing-test-prompt/)
})

test('quote validation accepts published guides and rejects an altered quote', () => {
  const current = new Map(catalog.prompts.filter(p => p.status === 'current').map(p => [p.id, p]))
  validateGuideQuotes(GUIDES, current)
  const withQuotes = GUIDES.find(g => g.sections.some(s => s.quotes?.length))
  assert.ok(withQuotes)
  const altered = structuredClone(withQuotes)
  const target = altered.sections.find(s => s.quotes?.length).quotes[0]
  target.text = target.text + ' altered'
  assert.throws(() => validateGuideQuotes([altered], current), /exact substring/)
  const withMarkdown = structuredClone(withQuotes)
  withMarkdown.sections.find(s => s.quotes?.length).quotes[0].text = '**Interest** is not demand.'
  assert.throws(() => validateGuideQuotes([withMarkdown], current), /forbidden syntax/)
})

test('catalog omits meta.curator and has seven existing brand assets', () => {
  assert.equal('curator' in catalog.meta, false)
  const assets = catalog.meta.brandKit.assets
  assert.equal(assets.length, 7)
  for (const a of assets) assert.ok(existsSync('public/' + a.path), a.path)
  assert.equal(assets.find(a => a.id === 'og-card')?.path, 'brand/dadhichi-og.png')
  assert.equal(catalog.meta.brandKit.files.some(f => f.id === 'og-png'), false)
  assert.equal(existsSync('public/brand/dadhichi-og.svg'), false)
})
