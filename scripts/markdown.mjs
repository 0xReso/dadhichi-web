// Deterministic, XSS-safe Markdown-to-HTML renderer for static discovery pages.
// Shifts heading levels down by one so every page keeps a single <h1> for its title.

export const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

function formatInline(raw) {
  const tokens = []
  const stash = (html) => {
    const key = `\u0000${tokens.length}\u0000`
    tokens.push(html)
    return key
  }

  let text = String(raw)
  // Protect inline code spans (including single-backtick spans wrapping fenced-block tokens and multi-backtick spans).
  text = text.replace(/` (`{3,}[\w+-]*) `/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`))
  text = text.replace(/``+([\s\S]+?)``+/g, (_, code) => stash(`<code>${escapeHtml(code.trim())}</code>`))
  text = text.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`))

  // Protect safe https:// Markdown links.
  text = text.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_, label, href) =>
    stash(`<a href="${escapeHtml(href)}" rel="noopener noreferrer">${escapeHtml(label)}</a>`),
  )

  // Render relative or fragment Markdown links cleanly as text (they reference upstream repo files).
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label) => stash(escapeHtml(label)))

  text = escapeHtml(text)
  text = text.replace(/\*\*((?:[^*\n]|\*(?!\*))+?)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/(^|[\s([{"'—–>-])\*([^*\n]+?)\*(?=$|[\s.,;:!?)\]}"'—–<-])/g, '$1<em>$2</em>')

  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)])
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  const cells = []
  let cur = ''
  let inCode = false
  for (let idx = 0; idx < trimmed.length; idx++) {
    const ch = trimmed[idx]
    if (ch === '`') inCode = !inCode
    if (ch === '|' && !inCode) {
      cells.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur.trim())
  return cells
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
}

function stripFrontmatter(source) {
  return source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
}

export function renderMarkdown(source) {
  const cleaned = stripFrontmatter(String(source || '').replace(/\r\n/g, '\n')).trim()
  if (!cleaned) return ''

  const lines = cleaned.split('\n')
  const out = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (!line.trim()) {
      i++
      continue
    }

    // Fenced code blocks (3+ backticks or tildes)
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})\s*([\w+-]*)\s*$/)
    if (fence) {
      const markerChar = fence[1][0]
      const markerLen = fence[1].length
      const lang = fence[2]
      const closeRe = new RegExp(`^ {0,3}${markerChar}{${markerLen},}\\s*$`)
      const codeLines = []
      i++
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++
      const langAttr = lang ? ` class="language-${escapeHtml(lang)}"` : ''
      out.push(`<pre class="code"><code${langAttr}>${escapeHtml(codeLines.join('\n'))}</code></pre>`)
      continue
    }

    // Horizontal rule
    if (/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      out.push('<hr>')
      i++
      continue
    }

    // ATX headings (# -> h2, ## -> h3, ###+ -> h4)
    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (heading) {
      const level = Math.min(4, heading[1].length + 1)
      out.push(`<h${level}>${formatInline(heading[2])}</h${level}>`)
      i++
      continue
    }

    // GFM tables
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]))
        i++
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`
      const tbody = rows.length
        ? `<tbody>${rows
            .map(
              (r) =>
                `<tr>${headers.map((_, col) => `<td>${formatInline(r[col] ?? '')}</td>`).join('')}</tr>`,
            )
            .join('')}</tbody>`
        : ''
      out.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`)
      continue
    }

    // Blockquotes
    if (/^ {0,3}>\s?/.test(line)) {
      const quoteLines = []
      while (i < lines.length && /^ {0,3}>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^ {0,3}>\s?/, ''))
        i++
      }
      const inner = renderMarkdown(quoteLines.join('\n'))
      out.push(`<blockquote>${inner}</blockquote>`)
      continue
    }

    // Unordered or ordered lists
    const ulMatch = line.match(/^ {0,3}[-*+]\s+(.*)$/)
    const olMatch = line.match(/^ {0,3}\d+[.)]\s+(.*)$/)
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch)
      const tag = ordered ? 'ol' : 'ul'
      const itemRe = ordered ? /^ {0,3}\d+[.)]\s+(.*)$/ : /^ {0,3}[-*+]\s+(.*)$/
      const items = []
      while (i < lines.length) {
        const m = lines[i].match(itemRe)
        if (m) {
          const buf = [m[1].trim()]
          i++
          while (
            i < lines.length &&
            lines[i].trim() &&
            !itemRe.test(lines[i]) &&
            !/^ {0,3}(?:#{1,6}\s|```|~~~|>\s?|[-*+]\s|\d+[.)]\s)/.test(lines[i])
          ) {
            buf.push(lines[i].trim())
            i++
          }
          items.push(`<li>${formatInline(buf.join(' '))}</li>`)
        } else if (!lines[i].trim() && i + 1 < lines.length && itemRe.test(lines[i + 1])) {
          i++
        } else {
          break
        }
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`)
      continue
    }

    // Paragraph (consume consecutive non-block lines)
    const para = [line.trim()]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^ {0,3}(?:#{1,6}\s|```|~~~|>\s?|[-*+]\s|\d+[.)]\s|(?:-{3,}|\*{3,}|_{3,})\s*$)/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      para.push(lines[i].trim())
      i++
    }
    out.push(`<p>${formatInline(para.join(' '))}</p>`)
  }

  return out.join('\n')
}
