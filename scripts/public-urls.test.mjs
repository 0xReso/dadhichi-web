import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { publicHref } from '../src/public-urls.ts'
import { discovery } from './discovery.mjs'

const data = JSON.parse(readFileSync('public/data/library.json', 'utf8'))
const current = data.prompts.filter(p => p.status === 'current')
const catalog = {
  publicRelease: data.meta.publicRelease,
  prompts: new Set(current.map(p => p.id)),
  creators: new Set(current.map(p => p.account)),
  playbooks: new Set(data.playbooks.map(b => b.id)),
}

test('public routes have clean links only in a public release', () => {
  for (const [hash, path] of [
    ['#/', './'],
    ['#/library', './prompts/'],
    ['#/library?id=anthropic-frontend-design', './prompts/anthropic-frontend-design/'],
    ['#/library?view=creators', './creators/'],
    ['#/library?creator=AnthropicAI', './creators/AnthropicAI/'],
    ['#/library?view=creators&id=AnthropicAI', './creators/AnthropicAI/'],
    ['#/library?view=playbooks', './playbooks/'],
    ['#/library?view=playbooks&id=done-without-proof', './playbooks/done-without-proof/'],
  ]) {
    assert.equal(publicHref(hash, catalog), path)
    assert.equal(publicHref(hash, { ...catalog, publicRelease: false }), hash)
  }
  const encoded = 'a%2Fb%20%26%20c'
  assert.equal(publicHref('#/library?id=' + encoded, { ...catalog, prompts: new Set(['a/b & c']) }),
    './prompts/' + encoded + '/')
})

test('other addresses, filters, unknown IDs and superseded prompts stay in the app', () => {
  for (const hash of [
    '#/trending', '#/trending?id=abc', '#/students', '#/brand', '#/search', '#/library?view=students',
    '#/library?view=all', '#/library?view=prompts', '#/library?view=saved', '#/library?q=abc',
    '#/library?id=anthropic-frontend-design&sort=new', '#/library?creator=AnthropicAI&id=anthropic-frontend-design',
    '#/library?creator=AnthropicAI&view=creators', '#/library?view=playbooks&view=creators',
    '#/library?creator=anthropicai', '#/library?view=creators&id=anthropicai', '#/library?creator=missing',
    '#/library?view=playbooks&id=missing', '#/library?id=missing', '#/library?id=', '#/library?view=',
    ...data.prompts.filter(p => p.status === 'superseded').map(p => '#/library?id=' + encodeURIComponent(p.id)),
  ]) assert.equal(publicHref(hash, catalog), hash)
})

test('each current prompt, creator and playbook links to its generated public page', () => {
  const files = new Set()
  discovery(data, 'https://example.org/', path => files.add('./' + path))
  for (const [section, routes] of [
    ['prompts', ['id=']],
    ['creators', ['creator=', 'view=creators&id=']],
    ['playbooks', ['view=playbooks&id=']],
  ]) {
    const paths = new Set([...files].filter(file => file.startsWith('./' + section + '/') && file.endsWith('/index.html')))
    assert.ok(paths.delete('./' + section + '/index.html'))
    for (const id of catalog[section]) {
      const encoded = encodeURIComponent(id)
      const expected = './' + section + '/' + encoded + '/'
      for (const query of routes) assert.equal(publicHref('#/library?' + query + encoded, catalog), expected)
      assert.ok(paths.delete(expected + 'index.html'), expected)
    }
    assert.deepEqual([...paths], [])
  }
})
