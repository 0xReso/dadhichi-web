import evidence from './evidence.json'
import { loadLibrary } from './load'
import { hashFor, redirect, STACK_TO_PLAYBOOK } from './routes'
import type { Entry, Library, Trend } from './types'

export const data: Library = await loadLibrary()
export const { meta, engineers, playbooks, stacks, diffs, students, arena } = data
export function stackFor(playbookId: string) {
  return stacks.find((stack) => {
    const book = 'playbookId' in stack ? stack.playbookId : undefined
    return (book ?? STACK_TO_PLAYBOOK.get(stack.id)) === playbookId
  })
}
export function diffFor(promptId: string) {
  return diffs.find((diff) => diff.id === promptId)
}
export function evidenceUrl(path: string) {
  const hash = (evidence as Record<string, string>)[path]
  if (!hash) throw new Error('Unknown evidence source ' + path)
  return new URL('data/evidence/' + hash + '.txt', document.baseURI).href
}
export const authors = new Map(engineers.map((e) => [e.account, e]))
const house = (label: string, reason: string) => ({
  label, reason, dateLabel: '', date: '', commit: '', licence: { name: '', url: '' },
})
export const prompts: Entry[] = data.prompts.map((p) => ({
  provenance: p.provenance,
  note: p.note,
  caution: p.export?.caution?.text,
  id: p.id,
  title: p.title,
  text: p.prompt,
  author: p.author,
  source: p.source,
  creator: authors.get(p.account),
  regime: p.regime,
  dateLabel: p.posted || p.capturedAt,
  xray: p.xray,
  words: p.wordCount,
  blocks: p.blocks || [],
  archived: p.status === 'superseded',
  revision: !!(p.diffOld || p.supersedes || p.supersededBy),
}))
export const current = prompts.filter((p) => !p.archived)
// Use the nearest distinguishing path component, even when a filter hides the other copy.
const artifactGroups = new Map<string, Trend[]>()
const artifactKey = (t: Trend) => t.repo + '/' + t.title
for (const t of data.trending.items) {
  const key = artifactKey(t)
  const group = artifactGroups.get(key) ?? []
  group.push(t)
  artifactGroups.set(key, group)
}
function artifactLabel(t: Trend) {
  const group = artifactGroups.get(artifactKey(t))!
  if (group.length === 1) return ''
  const paths = group.map((item) => item.path.split('/').reverse())
  const index = paths[0].findIndex(
    (_, i) => paths.every((path) => path[i]) && new Set(paths.map((path) => path[i])).size === paths.length,
  )
  return index < 0 ? t.path : t.path.split('/').at(-1 - index)!
}
const { runDate, generatedAt, delta } = data.trending
const day = (date: string, year?: 'numeric') =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year,
    timeZone: 'UTC',
  })
const since = delta.previousRunDate ? day(delta.previousRunDate) : ''
/** When Trending was collected. "New" expires after 48 hours on the visitor's clock. */
export const snapshot = {
  date: runDate,
  label: day(runDate, 'numeric'),
  since,
  get fresh() {
    return !!since && Date.now() - Date.parse(generatedAt || runDate) < 48 * 3600_000
  },
}
export const trending: Entry[] = data.trending.items.map((t) => ({
  provenance: t.provenance,
  caution: t.export?.caution?.text,
  id: t.id,
  title: t.title,
  text: t.content,
  author: t.repo,
  source: t.blobUrl,
  trend: {
    ...t,
    get isNewToday() {
      return t.isNewToday && snapshot.fresh
    },
  },
  artifactLabel: artifactLabel(t),
  summary: t.summary,
  regime: t.artifactKind,
  dateLabel: t.pushedAt,
  xray: t.xray,
  words: t.content.trim().split(/\s+/).length,
  blocks: [],
  revision: false,
}))
export const benchmarks: Entry[] = arena.benchmarks.map((b) => ({
  provenance: house('Dadhichi benchmark', 'Written by Dadhichi for the Arena.'),
  id: b.id,
  title: b.title,
  text: b.prompt,
  author: b.engine,
  source: evidenceUrl('tracker/arena.json'),
  benchmark: b,
  summary: b.tagline,
  regime: b.difficulty,
  dateLabel: '',
  xray: b.xray,
  words: b.wordCount,
  blocks: [],
  revision: false,
}))
export const originals: Entry[] = data.originals.map((o) => ({
  provenance: house('Dadhichi original', 'Written by Dadhichi.'),
  id: o.id,
  title: o.name,
  text: o.prompt,
  author: meta.curator.name,
  source: evidenceUrl(o.filePath),
  original: o,
  summary: o.tagline,
  regime: o.stage,
  dateLabel: o.version,
  xray: o.xray,
  words: o.wordCount,
  blocks: [],
  revision: o.hasRevision,
}))
export const entries = [...prompts, ...trending, ...benchmarks, ...originals]
const catalog = new Map(entries.map((p) => [p.id, p]))
for (const p of originals) for (const id of p.original?.aliases || []) catalog.set(id, p)
export const get = (id: string) => catalog.get(id)
export const resolve = (ids: string[]) => [...new Set(ids.map(get).filter((p): p is Entry => !!p))]
export const studyItems = resolve(students.tracks.flatMap((t) => t.promptIds))
export const minutes = (p: Entry) => Math.max(1, Math.ceil(p.xray.readingSeconds / 60)) + ' min'
export const pad = (i: number) => String(i).padStart(2, '0')
export { excerpt } from './provenance'
export const hue = (creator?: string) =>
  [12, 203, 160, 34, 246, 326][
    Math.max(
      0,
      engineers.findIndex((e) => e.account === creator),
    ) % 6
  ]
export const itemUrl = (p: Entry) =>
  '#/' +
  (p.trend ? 'trending' : p.benchmark ? 'arena' : p.original ? 'library?view=originals' : 'library') +
  (p.original ? '&' : '?') +
  'id=' +
  encodeURIComponent(p.id)
/** What an address in the Studio points to. An empty title means the entry is not in this library. */
export function linked(query: URLSearchParams) {
  const creator = query.get('creator')?.replace(/^@/, '')
  const id = creator || query.get('id')
  if (!id) return
  const view = creator ? 'creators' : query.get('view')
  const title =
    view === 'creators' ? authors.get(id)?.name
    : view === 'playbooks' ? playbooks.find((b) => b.id === id)?.problem
    : view === 'students' ? students.tracks.find((t) => t.id === id)?.name
    : view === 'stacks' ? stacks.find((s) => s.id === id)?.name
    : view === 'diffs' ? diffs.find((d) => d.id === id)?.title
    : get(id)?.title
  return { title: title ?? '' }
}
function readRoute() {
  const hash = location.hash.slice(1)
  const [page, query] = hash.split('?')
  if (hash.startsWith('/')) return { page: page.slice(1), query: new URLSearchParams(query) }
  const legacy = new URLSearchParams(hash || location.search)
  const id = hash.startsWith('p-') ? hash.slice(2) : legacy.get('id') || legacy.get('item')
  const p = id && get(id)
  // Say that a missing entry is missing instead of opening Home without a word.
  if (id && !p) return { page: 'library', query: new URLSearchParams({ id }) }
  if (p) {
    const [path, search] = itemUrl(p).slice(2).split('?')
    return { page: path, query: new URLSearchParams(search) }
  }
  return { page: '', query: legacy }
}
export type ParsedRoute = {
  page: string
  query: URLSearchParams
  moved?: { hash: string; notice?: string }
  openSearch?: boolean
}

/** App owns replaceState and the one-time notice or search dialog. */
export function parseRoute(): ParsedRoute {
  const original = readRoute()
  const next = redirect(original.page, original.query, data)
  if (!next) return original
  const { page, query, notice, openSearch } = next
  return {
    page,
    query,
    moved: { hash: hashFor(page, query), ...(notice && { notice }) },
    ...(openSearch && { openSearch }),
  }
}
export function route(page: string, params: Record<string, string | undefined> = {}, replace = false) {
  const q = new URLSearchParams()
  for (const [key, v] of Object.entries(params)) if (v) q.set(key, v)
  const hash = hashFor(page, q)
  if (!replace) location.hash = hash
  else {
    history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
}
