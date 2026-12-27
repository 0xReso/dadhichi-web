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
