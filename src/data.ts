import { publicHref } from './public-urls'
import { loadLibrary } from './load'
import { hashFor, parseAddress } from './routes'
import type { Entry, Library, Trend } from './types'

declare global {
  // Set by the build, which renders Home from the same catalog the page will download.
  var prerenderLibrary: Library
}
export const data: Library = import.meta.env.SSR ? prerenderLibrary : await loadLibrary()
export const { meta, engineers, playbooks, stacks, students } = data
export function stackFor(playbookId: string) {
  return stacks.find(stack => stack.playbookId === playbookId)
}
export const authors = new Map(engineers.map((e) => [e.account, e]))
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
const publicCatalog = {
  publicRelease: meta.publicRelease,
  prompts: new Set(current.map(p => p.id)),
  creators: new Set(current.flatMap(p => p.creator ? [p.creator.account] : [])),
  playbooks: new Set(playbooks.map(book => book.id)),
}
export const cleanHref = (hash: string) => publicHref(hash, publicCatalog)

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
export const entries = [...prompts, ...trending]
const catalog = new Map(entries.map((p) => [p.id, p]))
export const get = (id: string) => catalog.get(id)
export const resolve = (ids: string[]) => [...new Set(ids.map(get).filter((p): p is Entry => !!p))]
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
  '#/' + (p.trend ? 'trending' : 'library') + '?id=' + encodeURIComponent(p.id)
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
    : get(id)?.title
  return { title: title ?? '' }
}
export function parseRoute() {
  return parseAddress(location, data)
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
