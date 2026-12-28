export type Blank = { name: string; raw: string; start: number; end: number }

/** Half-open offsets refer only to the braces and their contents, preserving tags and indentation. */
export function blanks(text: string): Blank[] {
  const result: Blank[] = []
  const front = text.match(/^\uFEFF?---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*\r?$/m)
  const bodyStart = front?.index === 0 ? front[0].length : 0
  let fence = ''
  let comment = false
  let inline = false
  for (const { 0: line, index } of text.matchAll(/[^\r\n]+/g)) {
    if (index < bodyStart) continue
    const trimmed = line.trim()
    if (fence) {
      if (trimmed.startsWith(fence) && /^(?:~+|`+)$/.test(trimmed)) fence = ''
      continue
    }
    if (!comment) {
      fence = trimmed.match(/^(?:`{3,}|~{3,})/)?.[0] ?? ''
      if (fence) continue
    }
    if (comment || line.includes('<!--')) {
      for (const marker of line.matchAll(/<!--|-->/g)) comment = marker[0] === '<!--'
      continue
    }

    const wrapped = trimmed.match(/^<([A-Za-z_][\w.-]*)>\s*(.*?)\s*<\/\1>$/)
    const raw = wrapped?.[2] ?? trimmed
    const token = raw.match(/^(\{\{?)\s*([A-Za-z_][\w.-]*)\s*(\}\}?)$/)
    if (!token || token[1].length !== token[3].length) {
      const prose = line.replace(/(`+).*?\1/g, '')
      if (/\{\{?\s*[A-Za-z_][\w.-]*\s*\}\}?/.test(prose)) inline = true
      continue
    }
    const start = index + line.indexOf(raw)
    result.push({ name: token[2], raw, start, end: start + raw.length })
  }
  return inline ? [] : result
}
