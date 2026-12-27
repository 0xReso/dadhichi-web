import { isTheoPost } from './theo.mjs'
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
    assert.ok(isTheoPost(p) || url.startsWith('https://') || (/^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(url) && existsSync('public/' + url)), p.id)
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
