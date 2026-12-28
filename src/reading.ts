type Node = { type: string; value?: string; children?: Node[]; data?: unknown }

/** Put whole HTML comments on their own lines so the text beside them still renders as Markdown. */
export function readingSource(text: string) {
  let fence = ''
  return text.split('\n').map((line) => {
    const mark = line.trim().match(/^(?:`{3,}|~{3,})/)?.[0]
    if (fence) {
      if (mark?.startsWith(fence) && line.trim() === mark) fence = ''
      return line
    }
    if (mark) { fence = mark; return line }
    if (/^(?: {4}|\t)/.test(line) || /`[^`]*<!--/.test(line)) return line
    return line.replace(/[ \t]*(<!--(?:(?!-->).)*-->)[ \t]*/g, '\n\n$1\n\n')
  }).join('\n')
}

/** remark plugin: a labelled marker instead of raw comment syntax. */
export function sourceComments() {
  return (tree: Node) => {
    const walk = (node: Node) => {
      node.children = node.children?.map((child) => {
        const note = child.type === 'html' && child.value?.match(/^<!--\s*([\s\S]*?)\s*-->$/)?.[1]
        if (note) return {
          type: 'paragraph',
          data: { hProperties: { className: ['source-comment'] } },
          children: [{ type: 'text', value: note }],
        }
        walk(child)
        return child
      })
    }
    walk(tree)
  }
}

/** Diagrams and aligned columns need every line kept whole. */
export function keepsColumns(code: string) {
  const lines = code.split('\n').filter((l) => l.trim())
  return lines.length > 1 && lines.every((l) => l.length <= 100) &&
    (/[\u2500-\u257f]/.test(code) || lines.filter((l) => /\S {3,}\S/.test(l)).length > 1)
}
