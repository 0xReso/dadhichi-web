import type { Library } from './types.ts'

export const RETIRED_IDS: ReadonlySet<string> = new Set([
  'dadhichi-explain.commuter.it',
  'dadhichi-flow-read.explainer',
  'dadhichi-grade',
  'dadhichi-onboard.repository',
  'dadhichi-quiz.upskill',
  'dadhichi-rubric',
  'deep-codebase-onboarding',
])

export function isRetired(id: string): boolean {
  return RETIRED_IDS.has(id) || id.startsWith('arena-3d-')
}

export const STACK_TO_PLAYBOOK: ReadonlyMap<string, string> = new Map([
  ['zero-slop-pr-gate', 'noisy-reviews'],
  ['principal-architect-design-tree', 'silent-guessing'],
  ['production-agent-evals-lab', 'grading-reliability'],
  ['autonomous-coding-loop', 'done-without-proof'],
  ['apple-grade-design-ui-craft', 'ai-slop-ui'],
  ['founder-ceo-review-shipping', 'feature-bloat-fuzzy-scope'],
  ['principal-systems-debugging-harness', 'guesswork-debugging'],
])

export function hashFor(page: string, query: URLSearchParams): string {
  return '#/' + page + (query.size ? '?' + query : '')
}

export type Redirect = { page: string; query: URLSearchParams; notice?: string; openSearch?: boolean }

const moved = 'That page has moved'
const related = 'That prompt is no longer in the library. Here is something related.'

function library(params: Record<string, string> = {}, notice?: string): Redirect {
  return { page: 'library', query: new URLSearchParams(params), ...(notice && { notice }) }
}

/** The caller normalizes legacy #p- and ?id= links to library queries first.
 * Search opens once, after replacing its address with #/library. */
export function redirect(
  page: string,
  query: URLSearchParams,
  catalog: Pick<Library, 'students' | 'prompts'>,
): Redirect | undefined {
  const id = query.get('id') || ''
  if (page === 'verify') return library({ view: 'playbooks', id: 'done-without-proof' })
  if (page === 'arena' || id.startsWith('arena-3d-')) return library({}, moved)
  if (id === 'deep-codebase-onboarding') return library({ view: 'playbooks' }, moved)
  if (id === 'dadhichi-grade' || id === 'dadhichi-rubric')
    return library({ view: 'playbooks', id: 'grading-reliability' }, related)
  if (id === 'dadhichi-onboard.repository') return library({ view: 'students', id: 'first-pr' }, related)
  if (isRetired(id)) return library({ view: 'students' }, related)

  if (page === 'search') return { ...library(), openSearch: true }
  if (page === 'students') {
    const track = query.get('track')
    if (!track && id) return library({ id })
    if (track && catalog.students.tracks.some((t) => t.id === track))
      return library({ view: 'students', id: track })
    return library({ view: 'students' })
  }
  if (page !== 'library') return

  // Preserve unknown IDs for the missing-entry screen, even in a removed section.
  switch (query.get('view')) {
    case 'stacks': {
      if (!id) return library({ view: 'playbooks' })
      const book = STACK_TO_PLAYBOOK.get(id)
      return book ? library({ view: 'playbooks', id: book }) : library({ id })
    }
    case 'diffs':
      if (!id) return library()
      return library(catalog.prompts.some((p) => p.id === id) ? { id, mode: 'changes' } : { id })
    case 'originals':
      return id ? library({ id }) : library({}, moved)
  }
}

export type ParsedRoute = {
  page: string
  query: URLSearchParams
  moved?: { hash: string; notice?: string }
  openSearch?: boolean
}

/** App owns replaceState and the one-time notice or search dialog. */
export function parseAddress(location: Pick<URL, 'hash' | 'search'>, data: Library): ParsedRoute {
  const hash = location.hash.slice(1)
  const [path, search] = hash.split('?')
  const legacy = new URLSearchParams(hash || location.search)
  const id = hash.startsWith('p-') ? hash.slice(2) : legacy.get('id') || legacy.get('item')
  const original = hash.startsWith('/')
    ? { page: path.slice(1), query: new URLSearchParams(search) }
    : id
      ? { page: data.trending.items.some(t => t.id === id) ? 'trending' : 'library', query: new URLSearchParams({ id }) }
      : { page: '', query: legacy }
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
