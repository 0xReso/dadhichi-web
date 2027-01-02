import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { strFromU8, unzipSync } from 'fflate'
import { everywhere, searchLibrary } from '../src/search.ts'
import { discovery } from './discovery.mjs'
import { kitPath, obsidianZip } from './obsidian-kit.mjs'

const data = JSON.parse(readFileSync('public/data/library.json'))
const book = data.playbooks.find(b => b.id === 'obsidian-ai-agents')
const resources = book.kit.resources

test('the five resources lead to one playbook, distinct from the credited Obsidian excerpt', () => {
  assert.equal(resources.length, 5)
  for (const term of ['Obsidian', 'Obsidian agent', 'Karpathy LLM Wiki', 'T3 Code', ...resources.map(r => r.name)]) {
    assert.equal(everywhere(searchLibrary(data, term))[0].doc.id, book.id, term)
  }
  const entry = data.prompts.find(p => p.id === 'kepano-obsidian-vault')
  assert.equal(entry.author, 'Steph Ango')
  assert.equal(entry.fingerprint, entry.prompt.replace(/\s+/g, ' ').slice(0, 120))
  assert.equal(entry.provenance.label, 'Excerpt')
  assert.match(entry.source, /^https:\/\/github.com\/obsidianmd\/obsidian-skills\/blob\/[a-f0-9]{40}\//)
  assert.equal(entry.provenance.licence.name, 'MIT')
  assert.match(readFileSync('public/' + entry.provenance.licence.url, 'utf8'), /Copyright .*Steph Ango/)
  assert(!data.prompts.some(p => p.id === 'karpathy-llm-wiki'))
})

test('the public playbook exposes all practice prompts and references without JS', () => {
  const pages = new Map()
  discovery(data, 'https://example.org/', (path, html) => pages.set(path, html))
  const html = pages.get('playbooks/' + book.id + '/index.html')
  assert(html.includes(kitPath))
  assert.equal(html.match(/<button [^>]*data-copy/g)?.length, resources.length)
  for (const r of resources) {
    assert(html.includes(r.name))
    assert(html.includes(r.url) && r.url.startsWith('https://'))
  }
  assert(pages.get('collections/thinking-and-writing/index.html').includes('playbooks/' + book.id + '/'))
})

test('the downloadable vault contains the same instructions and all example links resolve', () => {
  const bytes = obsidianZip(data)
  assert.deepEqual(obsidianZip(data), bytes)
  const zip = unzipSync(bytes)
  const files = Object.keys(zip)
  const root = 'Obsidian Starter/'
  for (const file of files) {
    assert(file.startsWith(root) && !file.includes('..') && /\.(md|mdc)$/.test(file))
    const text = strFromU8(zip[file])
    assert.doesNotMatch(text, /\/Users\/|file:\/\//)
    for (const [, target, heading] of text.matchAll(/\[\[([^|#\]]+)(?:#([^|\]]+))?(?:\|[^\]]+)?\]\]/g)) {
      const dest = root + target + '.md'
      assert(files.includes(dest), file + ' -> ' + dest)
      if (heading) assert(strFromU8(zip[dest]).includes('# ' + heading))
    }
  }
  for (const r of resources) assert(files.some(path => strFromU8(zip[path]).includes(r.prompt)), r.name)
  assert(files.includes(root + 'README.md') && files.includes(root + 'CLAUDE.md'))
  assert(files.includes(root + '.cursor/rules/wiki.mdc'))
})
