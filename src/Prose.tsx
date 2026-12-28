import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import verifiedReferences from './reading-references.json'
import { List } from 'lucide-react'
import { meta } from './data'
import { keepsColumns, readingSource, sourceComments } from './reading'
import { highlightRanges, scoreXray } from './xray'
import type { Passage } from './Analysis'

// File paths verified against the source tree at this exact revision.
const references = new Map(Object.entries(verifiedReferences))
const rules = meta.xray
function link(url: string, source: string) {
  if (/^https?:\/\//i.test(url)) return url
  if (!url || url.startsWith('#') || /^[a-z]+:/i.test(url)) return
  try {
    const target = new URL(url, source)
    if (target.protocol === 'https:') return target.href
  } catch {
    /* Render the original text without a link. */
  }
}
export const Prose = memo(function Prose({
  title,
  text,
  notes,
  source,
  long,
}: {
  title: string
  text: string
  notes: boolean
  source: string
  long: boolean
}) {
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---\s*\n/)
  const body = readingSource(
    text
      .slice(front?.[0].length || 0)
      .replace(/^# (.+)\r?\n+/, (raw, heading: string) =>
        heading.trim().toLowerCase() === title.toLowerCase() ? '' : raw,
      ),
  )
  const root = useRef<HTMLElement>(null)
  const [outline, setOutline] = useState<HTMLElement[]>([])
  useLayoutEffect(() => {
    if (!long || !root.current) return
    const nodes = Array.from(root.current.querySelectorAll<HTMLElement>('h1,h2,h3,h4'))
    if (nodes.length < 2) {
      const parts = Array.from(root.current.querySelectorAll<HTMLElement>('p,pre'))
      setOutline(parts.filter((_, i) => i % Math.max(1, Math.ceil(parts.length / 6)) === 0))
    } else setOutline(nodes)
  }, [body, long, notes])
  const markdown = useMemo(() => {
    const seen = new Set<string>()
    const hits = notes
      ? highlightRanges(body, rules, scoreXray(body, rules)).filter((h) => {
          if (seen.has(h.id) || h.layer !== 'signal') return false
          seen.add(h.id)
          return true
        })
      : []
    // Use offsets from the Markdown syntax tree, never inject the source as HTML.
    function annotation(start?: number, end?: number) {
      const hit = hits.find((h) => h.start >= (start ?? Infinity) && h.start < (end ?? 0))
      const signal = rules.signals.find((s) => s.id === hit?.id)
      if (!hit || !signal) return null
      return (
        <span className="note">
          <b>{signal.label}</b>
          {signal.hint}
        </span>
      )
    }
    return (
      <Markdown
        remarkPlugins={[gfm, sourceComments]}
        components={{
          a: ({ href, children }) => {
            const target = href && link(href, source)
            return target ? (
              <a href={target} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            )
          },
          code: ({ children, className }) => {
            const code = <code className={className}>{children}</code>
            if (typeof children !== 'string' || !references.get(source)?.includes(children)) return code
            return (
              <a className="source-reference" href={new URL(children, source).href}
                target="_blank" rel="noopener noreferrer">{code}</a>
            )
          },
          pre: ({ children, node }) => {
            const first = node?.children[0]
            const code = first?.type === 'element' ? first : undefined
            const textNode = code?.children[0]
            const raw = textNode?.type === 'text' ? textNode.value : ''
            const hasLang = Array.isArray(code?.properties?.className)
              ? code.properties.className.length > 0
              : Boolean(code?.properties?.className)
            return !hasLang && keepsColumns(raw) ? (
              <pre className="columns" tabIndex={0}>
                {children}
              </pre>
            ) : (
              <pre>{children}</pre>
            )
          },
          img: ({ alt }) => <em>{alt}</em>,
          table: ({ children }) => (
            <div className="table-wrap">
              <table>{children}</table>
            </div>
          ),
          p: ({ children, className, node }) => (
            <p className={className}>
              {annotation(node?.position?.start.offset, node?.position?.end.offset)}
              {children}
            </p>
          ),
          li: ({ children, node }) => (
            <li>
              {node?.children.some((n) => n.type === 'element' && n.tagName === 'p')
                ? null
                : annotation(node?.position?.start.offset, node?.position?.end.offset)}
              {children}
            </li>
          ),
        }}
      >
        {body}
      </Markdown>
    )
  }, [notes, body, source])
  return (
    <>
      {(front || long) && (
        <div className="reader-details">
          {long && outline.length > 0 && (
            <details>
              <summary>
                <List />
                On this page
              </summary>
              <div>
                {outline.map((node, i) => (
                  <button key={i} onClick={() => node.scrollIntoView({ block: 'start' })}>
                    {node.textContent?.slice(0, 72)}
                  </button>
                ))}
              </div>
            </details>
          )}
          {front && (
            <details>
              <summary>Skill metadata</summary>
              <pre className="code-well">{front[1]}</pre>
            </details>
          )}
        </div>
      )}
      <article className={'prose ' + (notes ? 'annotated' : '')} ref={root}>
        {markdown}
      </article>
    </>
  )
})

export function Verbatim({ text, hit }: { text: string; hit?: Passage }) {
  const root = useRef<HTMLPreElement>(null)
  useLayoutEffect(() => {
    if (hit) root.current?.querySelector('mark')?.scrollIntoView({ block: 'center' })
  }, [hit])
  let offset = 0
  return (
    <pre ref={root} className="verbatim">
      {text.split('\n').map((line, i) => {
        const begin = offset
        offset += line.length + 1
        const start = hit && hit.start - begin,
          end = hit && hit.end - begin
        return (
          <span className="code-line" key={i} data-line={i + 1}>
            {start != null && end != null && start < line.length && end > 0 ? (
              <>
                {line.slice(0, Math.max(0, start))}
                <mark>{line.slice(Math.max(0, start), end)}</mark>
                {line.slice(end)}
              </>
            ) : (
              line
            )}
            {offset <= text.length ? '\n' : ''}
          </span>
        )
      })}
    </pre>
  )
}
