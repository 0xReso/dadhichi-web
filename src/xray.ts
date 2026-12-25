// Keep in lockstep with tracker/build_data.py.
import type { Rules, Xray } from './types.ts'
type Pattern = Pick<Rules['signals'][number], 'id' | 'pattern' | 'scope' | 'flags'> & {
  excludeAllowlist?: boolean
  severity?: string
}
export function scoreXray(text: string, rules: Rules, hasRevision = false) {
  const full = String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
  const prose = xrayProse(full, rules.proseFences)
  const words = (full.match(/\S+/g) || []).length
  const chars = full.length // UTF-16 code units, as in the Python build
  const tokens = Math.round((words * 1.33 + chars / 4) / 2)
  const count = (rule: Pattern) => {
    const re = new RegExp(rule.pattern, (rule.flags || '') + 'g')
    let hits: string[] = (rule.scope === 'prose' ? prose : full).match(re) || []
    if (rule.excludeAllowlist) {
      const allow = new Set(rules.capsAllowlist)
      hits = hits.filter((h) => !allow.has(h.match(/[A-Z]{4,}/)![0]))
    }
    return hits.length
  }

  const signals = [],
    signalIds = []
  let points = 0
  for (const rule of rules.signals) {
    if (count(rule) >= rule.min) {
      signals.push(rule.label)
      signalIds.push(rule.id)
      points += rule.weight
    }
  }
  if (hasRevision) {
    signals.push(rules.revisionSignal.label)
    signalIds.push(rules.revisionSignal.id)
    points += rules.revisionSignal.weight
  }
  const tier = rules.densityTiers.find((t) => t.maxTokens === null || tokens <= t.maxTokens)!
  const signalScore = Math.round(Math.min(1, points / tier.expected) * rules.signalCap)

  const lints = [],
    lintIds = []
  let penalty = 0
  for (const rule of rules.lints) {
    if (count(rule) >= rule.min) {
      lints.push(rule.label)
      lintIds.push(rule.id)
      penalty += rule.penalty
    }
  }
  const metric = Object.fromEntries(rules.metricLints.map((m) => [m.id, m]))
  const fired = []
  if (tokens > rules.highContextTokens) fired.push('context-tax')
  if (tokens < rules.thinTokens) fired.push('thin')
  if (
    tokens >= 80 &&
    !signalIds.includes('stop') &&
    (signalIds.includes('procedure') || signalIds.includes('constraints'))
  )
    fired.push('no-stop')
  for (const id of fired) {
    lints.push(metric[id].label)
    lintIds.push(id)
    penalty += metric[id].penalty
  }

  const lengthFit =
    tokens >= 40 && tokens <= rules.highContextTokens
      ? 8
      : tokens >= rules.thinTokens && tokens < 40
        ? 4
        : tokens > rules.highContextTokens
          ? 2
          : 0
  const oilScore = Math.max(0, Math.min(100, rules.base + signalScore + lengthFit - penalty))
  const grade = rules.grades.find((g) => oilScore >= g.min)!.grade
  return {
    tokens,
    contextPct200k: Math.round((tokens / rules.contextWindow) * 100 * 100) / 100,
    readingSeconds: Math.max(1, Math.round((words / rules.readingWpm) * 60)),
    oilScore,
    grade,
    signals,
    signalIds,
    lints,
    lintIds,
  }
}

// Line-based fence handling, identical to xray_prose() in build_data.py.
function xrayProse(text: string, proseFences: string[]) {
  const kept = []
  let fence = 0,
    keepBody = true
  for (const line of text.split('\n')) {
    if (fence) {
      const s = line.trim()
      if (s.length >= fence && /^`+$/.test(s)) fence = 0
      else if (keepBody) kept.push(line)
      continue
    }
    const m = /^[ \t]*(`{3,})([A-Za-z0-9_+-]*)/.exec(line)
    if (m) {
      fence = m[1].length
      keepBody = proseFences.includes(m[2].toLowerCase())
      continue
    }
    kept.push(line)
  }
  return kept.join('\n').replace(/`[^`\n]*`/g, ' ')
}
// Highlight against the original indices. Mask code without changing offsets.
function maskCode(text: string, rules: Rules) {
  let fence = 0,
    keep = true
  return text
    .split('\n')
    .map((line) => {
      if (fence) {
        const s = line.trim()
        if (s.length >= fence && /^`+$/.test(s)) {
          fence = 0
          return ' '.repeat(line.length)
        }
        if (!keep) return ' '.repeat(line.length)
      } else {
        const match = /^[ \t]*(`{3,})([A-Za-z0-9_+-]*)/.exec(line)
        if (match) {
          fence = match[1].length
          keep = rules.proseFences.includes(match[2].toLowerCase())
          return ' '.repeat(line.length)
        }
      }
      return line.replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length))
    })
    .join('\n')
}
export function highlightRanges(text: string, rules: Rules, x: Xray) {
  const masked = maskCode(text, rules),
    ranges = []
  for (const rule of [...rules.signals, ...rules.lints] as Pattern[]) {
    if (x && !x.signalIds.includes(rule.id) && !x.lintIds.includes(rule.id)) continue
    const re = new RegExp(rule.pattern, rule.flags + 'g')
    for (const m of text.matchAll(re)) {
      if (rule.scope === 'prose' && masked.slice(m.index, m.index + m[0].length) !== m[0]) continue
      if (rule.excludeAllowlist && rules.capsAllowlist.includes(m[0].match(/[A-Z]{4,}/)![0])) continue
      if (ranges.length >= 4096) return ranges
      ranges.push({
        start: m.index,
        end: m.index + m[0].length,
        id: rule.id,
        layer: rule.severity || 'signal',
      })
    }
  }
  return ranges.sort((a, b) => a.start - b.start)
}
const markupNames = new Set(
  'a abbr address article aside audio b base bdi bdo blockquote body br button canvas caption cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link main map mark menu meta meter nav noscript object ol optgroup option output p picture pre progress q rp rt ruby s samp script search section select slot small source span strong style sub summary sup table tbody td template textarea tfoot th thead time title tr track u ul video wbr svg path rect g circle ellipse polyline polygon line text defs symbol use mask filter pattern clippath lineargradient radialgradient stop tspan foreignobject'.split(
    ' ',
  ),
)
function fenceRanges(text: string) {
  const blocks = []
  let open
  for (const line of text.matchAll(/^[ \t]*(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)/gm)) {
    const [raw, run, info] = line
    if (open) {
      if (run[0] === open.char && run.length >= open.width && !info.trim()) {
        blocks.push({ ...open, end: line.index, after: line.index + raw.length })
        open = null
      }
    } else {
      open = {
        before: line.index,
        start: line.index + raw.length,
        char: run[0],
        width: run.length,
        lang: info.trim().split(/\s/)[0].toLowerCase(),
      }
    }
  }
  if (open) blocks.push({ ...open, end: text.length, after: text.length, incomplete: true })
  return blocks
}
export function scanFields(text: string, rules: Rules) {
  const spans = [],
    closed = new Set([...text.matchAll(/<\/([\w.-]+)\s*>/g)].map((m) => m[1]))
  const protectedAt = new Uint8Array(text.length)
  const front = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)
  if (front) protectedAt.fill(1, 0, front[0].length)
  for (const m of text.matchAll(/<!--[\s\S]*?(?:-->|$)|(`+)[^\n`]*?\1/g)) {
    protectedAt.fill(1, m.index, m.index + m[0].length)
  }
  function protectBlocks(source: string, offset = 0) {
    for (const b of fenceRanges(source)) {
      if (!rules.proseFences.includes(b.lang)) {
        protectedAt.fill(1, offset + b.before, offset + b.after)
      } else if (b.width > 3) protectBlocks(source.slice(b.start, b.end), offset + b.start)
    }
  }
  protectBlocks(text)
  const tokens =
    /(?<![\\{$])(?:(\{\{?)[ \t]*([A-Za-z_][\w.-]{0,63})[ \t]*(\}\}?)(?!\})|<([A-Za-z_][\w.-]{0,63})>|\[([A-Z][A-Z0-9_]*)\](?!\())/g
  for (const m of text.matchAll(tokens)) {
    const [raw, left, key, right, angle, square] = m,
      name = key || angle || square,
      start = m.index
    if (
      angle
        ? closed.has(name) || markupNames.has(name.toLowerCase())
        : !square && left.length !== right.length
    )
      continue
    const review =
      !!protectedAt[start] || (angle ? /^[A-Z][a-z]|[a-z][A-Z]|[.-]/.test(name) : name.includes('.'))
    spans.push({ name, raw, start, end: start + raw.length, review })
  }
  return spans
}
