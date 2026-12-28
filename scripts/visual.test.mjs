import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const prose = readFileSync('src/Prose.tsx', 'utf8')
const readerCss = readFileSync('src/reader.css', 'utf8')
const pagesCss = readFileSync('scripts/pages.css', 'utf8')
const themeCss = readFileSync('src/theme.css', 'utf8')

test('Prose.tsx passes readingSource once for both highlighting and rendering', () => {
  assert.match(prose, /import\s*\{[^}]*\bkeepsColumns\b[^}]*\}\s*from\s*'\.\/reading'/)
  assert.match(prose, /import\s*\{[^}]*\breadingSource\b[^}]*\}\s*from\s*'\.\/reading'/)
  assert.match(prose, /import\s*\{[^}]*\bsourceComments\b[^}]*\}\s*from\s*'\.\/reading'/)
  const bodyMatch = prose.match(/const\s+(\w+)\s*=\s*readingSource\(/)
  assert.ok(bodyMatch, 'Prose.tsx must pass the stripped body through readingSource()')
  const name = bodyMatch[1]
  assert.equal((prose.match(/\breadingSource\(/g) ?? []).length, 1, 'readingSource should be called once')
  assert.match(prose, new RegExp(`highlightRanges\\(${name},\\s*rules,\\s*scoreXray\\(${name},\\s*rules\\)\\)`))
  assert.match(prose, new RegExp(`<Markdown[\\s\\S]*?remarkPlugins=\\{\\[gfm,\\s*sourceComments\\]\\}[\\s\\S]*?>\\s*\\{${name}\\}\\s*</Markdown>`))
  assert.match(prose, /p:\s*\(\{[^}]*\bclassName\b[^}]*\}\)\s*=>\s*\(\s*<p\s+className=\{className\}>/)
  assert.match(prose, /pre:\s*\(\{[^}]*\bnode\b[^}]*\}\)\s*=>[\s\S]*?keepsColumns\([\s\S]*?<pre\s+className="columns"\s+tabIndex=\{0\}>/)
})

test('reader.css defines columns after .prose pre, .code-well and styles source comments', () => {
  const baseIdx = readerCss.indexOf('.prose pre,\n.code-well')
  const colMatch = readerCss.match(/\.prose pre\.columns\s*\{([^}]*)\}/)
  assert.ok(baseIdx >= 0 && colMatch && colMatch.index > baseIdx, '.prose pre.columns must follow .prose pre, .code-well')
  assert.match(colMatch[1], /white-space:\s*pre\b/)
  assert.match(colMatch[1], /overflow-x:\s*auto\b/)
  assert.match(colMatch[1], /overflow-wrap:\s*normal\b/)
  assert.match(readerCss, /\.prose pre\.columns:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent\)/)
  const commentMatch = readerCss.match(/\.prose \.source-comment\s*\{([^}]*)\}/)
  assert.ok(commentMatch, 'reader.css must style .prose .source-comment')
  assert.match(commentMatch[1], /var\(--(?:mono|ui)\)/)
  assert.match(commentMatch[1], /color:\s*var\(--muted\)/)
})

test('pages.css defines team portrait radius, columns and source-comment rules', () => {
  const baseIdx = pagesCss.indexOf('.workflow-body pre.code{')
  const colMatch = pagesCss.match(/\.workflow-body pre\.code\.columns\s*\{([^}]*)\}/)
  assert.ok(baseIdx >= 0 && colMatch && colMatch.index > baseIdx, '.workflow-body pre.code.columns must follow .workflow-body pre.code')
  assert.match(colMatch[1], /white-space:\s*pre\b/)
  assert.match(colMatch[1], /overflow-x:\s*auto\b/)
  assert.match(colMatch[1], /overflow-wrap:\s*normal\b/)
  assert.match(pagesCss, /\.workflow-body pre\.code\.columns:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent\)/)
  const commentMatch = pagesCss.match(/\.workflow-body \.source-comment\s*\{([^}]*)\}/)
  assert.ok(commentMatch, 'pages.css must style .workflow-body .source-comment')
  assert.match(commentMatch[1], /var\(--(?:mono|ui)\)/)
  assert.match(commentMatch[1], /color:\s*var\(--muted\)/)
  assert.match(pagesCss, /\.portrait\.org\s*\{\s*border-radius:\s*28%\s*;?\s*\}/)
})

test('source-comment token meets WCAG AA contrast across light, dark and sepia themes', () => {
  const expand = (hex) => (hex.length === 4 ? '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] : hex)
  const luminance = (hex) => {
    const n = parseInt(expand(hex).slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      .map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  }
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  for (const mode of ['light', 'dark', 'sepia']) {
    const block = themeCss.match(new RegExp(`\\[data-theme='${mode}'\\]\\s*\\{([^}]*)\\}`))?.[1]
    assert.ok(block, 'Missing theme block ' + mode)
    const token = (name) => block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,6})`))?.[1]
    const muted = token('muted')
    const surface = token('surface')
    const bg = token('bg')
    assert.ok(contrast(muted, surface) >= 4.5, `${mode} muted/surface contrast < 4.5`)
    assert.ok(contrast(muted, bg) >= 4.5, `${mode} muted/bg contrast < 4.5`)
  }
})
