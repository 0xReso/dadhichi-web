import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import { keepsColumns, readingSource, sourceComments } from '../src/reading.ts'

export const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const heading = (tag) => ({ children }) => h(tag, null, children)
const components = {
  h1: heading('h2'), h2: heading('h3'), h3: heading('h4'),
  h4: heading('h4'), h5: heading('h4'), h6: heading('h4'),
  a: ({ href, children }) => /^https:\/\//.test(href ?? '')
    ? h('a', { href, rel: 'noopener noreferrer' }, children) : children,
  img: ({ alt }) => h('em', null, alt),
  table: ({ children }) => h('div', { className: 'table-wrap' }, h('table', null, children)),
  pre: ({ children, node }) => {
    const code = node.children[0]
    const columns = !code?.properties?.className && keepsColumns(code?.children?.[0]?.value ?? '')
    return h('pre', { className: columns ? 'code columns' : 'code', tabIndex: columns ? 0 : undefined }, children)
  },
}

export function renderMarkdown(source) {
  const body = String(source || '').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '')
  return renderToStaticMarkup(h(Markdown, { remarkPlugins: [gfm, sourceComments], components }, readingSource(body)))
}
