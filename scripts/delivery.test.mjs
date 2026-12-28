import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import test from 'node:test'

const rules = readFileSync('public/_headers', 'utf8').split(/\r?\n/)

function headersFor(url) {
  const result = new Headers()
  let matches = false
  for (const line of rules) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      const pattern = line.replaceAll('.', '\\.').replace(/:\w+/g, '[^./]+').replaceAll('*', '.*')
      matches = new RegExp('^' + pattern + '$').test(line.startsWith('/') ? new URL(url).pathname : url)
    } else if (matches) {
      const field = line.trim()
      if (field.startsWith('! ')) result.delete(field.slice(2))
      else {
        const colon = field.indexOf(':')
        result.append(field.slice(0, colon), field.slice(colon + 1).trim())
      }
    }
  }
  return result
}

test('stable image paths override immutable asset caching', () => {
  const cache = path => headersFor('https://dadhichi.works/' + path).get('cache-control')
  for (const dir of ['avatars', 'backup', 'owners', 'brands']) {
    assert.equal(cache('assets/' + dir + '/example.jpg'), 'public, max-age=86400')
  }
  for (const path of ['assets/index-BA09rWgh.js', 'fonts/manrope.woff2']) {
    assert.equal(cache(path), 'public, max-age=31536000, immutable')
  }
})

test('Pages project and preview hosts are noindex and custom domains stay indexable', () => {
  for (const host of ['dadhichi.pages.dev', 'abc123.dadhichi.pages.dev']) {
    assert.equal(headersFor('https://' + host + '/about/').get('x-robots-tag'), 'noindex')
  }
  for (const host of ['dadhichi.works', 'www.dadhichi.works']) {
    assert.equal(headersFor('https://' + host + '/').get('x-robots-tag'), null)
  }
})

test('only path-level permanent library redirects are configured', () => {
  assert.deepEqual(readFileSync('public/_redirects', 'utf8').trim().split(/\r?\n/),
    ['/library /prompts/ 301', '/library/ /prompts/ 301'])
})

test('catalog stays below the two million byte budget', () => {
  const { size } = statSync('public/data/library.json')
  assert.ok(size < 2_000_000, 'library.json is ' + size + ' bytes')
})
