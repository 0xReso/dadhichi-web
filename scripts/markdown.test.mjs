import test from 'node:test'
import assert from 'node:assert/strict'
import { unified } from 'unified'
import parse from 'remark-parse'
import gfm from 'remark-gfm'
import catalog from '../public/data/library.json' with { type: 'json' }
import { readingSource } from '../src/reading.ts'
import { escapeHtml, renderMarkdown } from './markdown.mjs'

const parser = unified().use(parse).use(gfm)
const source = account => catalog.prompts.find(p => p.account === account).prompt
const starts = html => Array.from(html.matchAll(/<ol\b([^>]*)>/g), m => Number(m[1].match(/start="(\d+)"/)?.[1] ?? 1))

test('static code blocks, lists and numbering match the Markdown tree for every prompt', () => {
  for (const { id, prompt } of catalog.prompts) {
    const body = prompt.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '')
    const tree = parser.parse(readingSource(body))
    const ordered = []
    let code = 0
    let lists = 0
    function count(node) {
      if (node.type === 'code') code++
      if (node.type === 'list') {
        lists++
        if (node.ordered) ordered.push(node.start)
      }
      node.children?.forEach(count)
    }
    count(tree)
    const html = renderMarkdown(prompt)
    assert.equal(html.match(/<pre\b/g)?.length ?? 0, code, id)
    assert.equal(html.match(/<[ou]l\b/g)?.length ?? 0, lists, id)
    assert.deepEqual(starts(html), ordered, id)
  }
})

test('Jane Street keeps both indented blocks and every line of the skill map', () => {
  const prompt = source('janestreet')
  const html = renderMarkdown(prompt)
  const map = prompt.match(/^    Topic: .*(?:\n    .+)+/m)[0].replace(/^    /gm, '')
  assert.equal(html.match(/<pre\b/g).length, 2)
  assert(html.includes('<pre class="code columns" tabindex="0"><code>' + escapeHtml(map) + '\n</code></pre>'))
})

test('Microsoft keeps the five numbered steps and QuantConnect shows labels without comment syntax', () => {
  assert.deepEqual(starts(renderMarkdown(source('microsoft'))), [1, 2, 3, 4, 5])
  const html = renderMarkdown(source('quantconnect'))
  assert.doesNotMatch(html, /(?:<|&lt;)!--/)
  assert.match(html, /<p class="source-comment">python-only<\/p>\s*<p>Use AlgorithmImports/)
})
