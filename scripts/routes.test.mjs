import test from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../public/data/library.json' with { type: 'json' }
import { parseAddress } from '../src/routes.ts'
import { routeCases } from './route-cases.mjs'

for (const [from, target, notice] of routeCases) {
  test(from + ' → ' + target, () => {
    const parse = path => parseAddress(new URL(path, 'https://example.org/'), catalog)
    const result = parse(from)
    assert.equal(result.moved?.hash, from === target ? undefined : target)
    assert.equal(result.moved?.notice, notice)
    assert.equal(!!result.openSearch, from === '#/search')
    const final = parse(target)
    assert.equal(final.moved, undefined)
    assert.equal(result.page, final.page)
    assert.equal(result.query.toString(), final.query.toString())
    if (from.startsWith('#p-') && from === target) assert.equal(result.query.get('id'), from.slice(3))
    if (from.includes('not-in-this-library') && !from.includes('track='))
      assert.equal(result.query.get('id'), 'not-in-this-library')
  })
}
