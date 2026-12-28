import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import catalog from '../public/data/library.json' with { type: 'json' }
import lock from './catalog.lock.json' with { type: 'json' }
import { isTheoPost } from './theo.mjs'
import { guardRemovals } from './import-release.mjs'

const titles = {
  'janestreet-socratic-tutor': 'Socratic tutor',
  'numerai-research': 'Numerai research',
  'numerai-experiment-design': 'Numerai experiment design',
  'ml4t-lookahead-bias': 'Lookahead bias',
  'ml4t-deflated-sharpe': 'Deflated Sharpe ratio',
  'alpaca-trading-api-backtesting': 'Trading API backtesting',
  'hkuds-research-discipline': 'AI research bias self-check',
  'tradermonty-trading-strategy-auditor': 'Trading strategy auditor',
  'microsoft-factor-hypothesis-specification': 'Factor hypothesis specification',
  'ai4finance-investment-committee-judge': 'Investment committee judge',
  'tauricresearch-bull-researcher': 'Bull researcher',
  'quantconnect-algorithm-code-quality': 'QuantConnect algorithm code quality',
}
const accounts = ['janestreet', 'numerai', 'ml4t', 'alpacahq', 'hkuds', 'tradermonty',
  'microsoft', 'ai4finance', 'tauricresearch', 'quantconnect']

test('catalog matches the source library lock', () => {
  const digest = createHash('sha256').update(readFileSync('public/data/library.json')).digest('hex')
  assert.equal(digest, lock.sha256, 'Add entries in MAIN and run node scripts/sync_release.mjs. Do not edit library.json directly.')
})

test('imports require explicit permission for each missing prompt and creator', () => {
  const incoming = {
    prompts: catalog.prompts.filter(p => p.id !== 'janestreet-socratic-tutor'),
    engineers: catalog.engineers.filter(e => e.account !== 'janestreet'),
  }
  assert.throws(() => guardRemovals(catalog, incoming), /janestreet-socratic-tutor/)
  assert.throws(() => guardRemovals(catalog, incoming, ['janestreet-socratic-tutor']), /remove janestreet\./)
  guardRemovals(catalog, incoming, ['janestreet-socratic-tutor', 'janestreet'])
})

test('all creators and prompts have consistent keys and Agent Skills stays in Trending', () => {
  const creatorKeys = Object.keys(catalog.engineers[0]).sort()
  for (const e of catalog.engineers) assert.deepEqual(Object.keys(e).sort(), creatorKeys, e.account)
  const base = catalog.prompts.find(p => p.status === 'current' && !p.blocks)
  for (const p of catalog.prompts) {
    const keys = Object.keys(base)
    if (p.blocks) keys.push('blocks', 'blockMode', 'defaultBlock')
    if (p.status === 'superseded') keys.push('supersededBy')
    assert.deepEqual(Object.keys(p).sort(), keys.sort(), p.id)
    assert(!p.tags.includes('Agent Skills'), p.id)
  }
})

test('imported prompts have source paths and sentence-case titles with proper nouns', () => {
  for (const [id, title] of Object.entries(titles)) {
    const p = catalog.prompts.find(p => p.id === id)
    assert.equal(p?.title, title, id)
    assert.equal(p.filePath, 'sources/watch/prompts/' + p.account + '/' + p.posted + '-' + id.slice(id.indexOf('-') + 1) + '.md')
  }
})

// Keep this in sync with RISK in the source library's export_meta.py.
const risk = /\brm -r|\bgit (?:add|commit|push|reset|restore|clean|stash|rebase)\b|--force\b|force[- ]push|--yolo|skip-permissions|\bdelet(?:e|es|ing)\b|\bdiscard|\brevert|\boverwrit|\bwipe|\bdeploy|\bpublish|\bpurchas|\bpay(?:ment|ing)?\b|\bspend|\bbuy\b|\bcommit, push|\bcommit and make a PR|\bmerge their own|\bgh pr (?:create|edit|merge|comment)|gh api -X|\bunattended|\bautonomous|NEVER STOP|\bwhile you sleep|while :;|without permission|don't ask if|agentmail_send|\bdelete_rows|bernstein run|\bagent-hires\b/i

test('flagged prompts and Trending files have a review or a specific caution', () => {
  // These two hash-verified posts predate export reviews and carry the warning in the note.
  const reviewedNotes = new Map([
    ['theo-cost-and-latency', 'This prompt authorizes some merges. Remove that instruction if you want to review every change.'],
    ['theo-unit-tests', 'Run this on a separate branch. The prompt asks the agent to delete tests and measure the effect on CI.'],
  ])
  for (const item of [...catalog.prompts, ...catalog.trending.items]) {
    if (!risk.test(item.prompt ?? item.content)) continue
    const { caution, cautionReview } = item.export
    assert.notEqual(caution?.risk, 'unreviewed', item.id)
    const reviewedNote = reviewedNotes.has(item.id) && isTheoPost(item) && item.note === reviewedNotes.get(item.id)
    assert(reviewedNote || cautionReview?.trim() || (caution?.risk && caution.text?.trim()), item.id)
  }
})

function dimensions(bytes) {
  if (bytes.toString('ascii', 1, 4) === 'PNG') {
    assert(bytes.length <= 40_000)
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  }
  assert.equal(bytes.readUInt16BE(0), 0xffd8)
  // Skip JPEG segments until a baseline or progressive start-of-frame marker.
  for (let i = 2; i < bytes.length; i += 2 + bytes.readUInt16BE(i + 2)) {
    if ([0xffc0, 0xffc2].includes(bytes.readUInt16BE(i))) {
      return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)]
    }
  }
  assert.fail('Missing JPEG frame')
}

test('new profiles use web, bundled licenses and one compact avatar with an identical backup', () => {
  for (const account of accounts) {
    const creator = catalog.engineers.find(e => e.account === account)
    assert(creator.links.web && !('website' in creator.links), account)
    assert(readFileSync('public/licenses/' + account + '.txt').length, account)
    const avatar = readFileSync('public/' + creator.avatar)
    const size = dimensions(avatar)
    assert(size.every(n => n > 0 && n <= 400), account)
    if (account === 'tauricresearch') assert.deepEqual(size, [144, 144])
    if (account === 'hkuds') assert.deepEqual(size, [357, 357])
    for (const folder of ['public/assets/avatars/', 'public/assets/backup/avatars/']) {
      const matches = readdirSync(folder).filter(name => name.startsWith(account + '.'))
      assert.deepEqual(matches, [creator.avatar.split('/').at(-1)], account)
      assert(avatar.equals(readFileSync(folder + matches[0])), account)
    }
  }
})
