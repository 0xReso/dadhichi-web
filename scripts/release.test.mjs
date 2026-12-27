import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { searchLibrary, everywhere } from '../src/search.ts'

const catalog = JSON.parse(readFileSync('public/data/library.json'))
test('catalog is public and includes credited prompts', () => {
  assert.equal(catalog.meta.publicRelease, true)
  assert.ok(catalog.prompts.length)
  for (const p of catalog.prompts.filter(p => p.status === 'current')) {
    assert.ok(p.author && p.prompt && p.source.startsWith('https://'), p.id)
    const url = p.provenance.licence.url
    assert.ok(url.startsWith('https://') || (/^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(url) && existsSync('public/' + url)), p.id)
  }
})
test('each evidence file and license notice matches its content hash', () => {
  for (const folder of ['public/data/evidence','public/data/notices']) {
    const files = readdirSync(folder)
    assert.ok(files.length)
    for (const f of files) assert.equal(f, createHash('sha256').update(readFileSync(folder + '/' + f)).digest('hex') + '.txt')
  }
})
test('reader can find code review prompts', () => {
  assert.ok(everywhere(searchLibrary(catalog, 'code review')).length)
})
test('Theo’s ten posts are discoverable without importing unlicensed text', () => {
  const person = catalog.engineers.find(e => e.account === 'theo')
  assert.equal(new Set(person.linkedPrompts.map(p => p.url)).size, 10)
  assert.equal(person.promptCount, person.linkedPrompts.length)
  assert.deepEqual(person.promptIds, [])
  assert.match(person.linkedPrompts[3].summary, /@tobi/)
  for (const query of ['@theo', 'CPU and memory bottlenecks']) {
    assert.ok(everywhere(searchLibrary(catalog, query)).some(hit => hit.doc.id === person.account))
  }
})
