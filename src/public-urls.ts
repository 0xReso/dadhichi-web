export type PublicCatalog = {
  publicRelease: boolean
  prompts: ReadonlySet<string>
  creators: ReadonlySet<string>
  playbooks: ReadonlySet<string>
}

// Only project routes with an exact static equivalent. Filters and legacy URLs stay in the app.
export function publicHref(hash: string, catalog: PublicCatalog): string {
  if (!catalog.publicRelease) return hash
  if (hash === '#/') return './'
  if (hash === '#/library') return './prompts/'
  if (!hash.startsWith('#/library?')) return hash

  const query = new URLSearchParams(hash.slice('#/library?'.length))
  const view = query.get('view')
  const id = query.get('id')
  const creator = query.get('creator')
  const keys = new Set(query.keys())
  if (keys.size !== query.size || [...keys].some(key => !['view', 'id', 'creator'].includes(key))) return hash

  if (creator !== null) {
    return query.size === 1 && catalog.creators.has(creator) ? './creators/' + encodeURIComponent(creator) + '/' : hash
  }
  if (view !== null && view !== 'creators' && view !== 'playbooks') return hash
  const section = view ?? 'prompts'
  if (id === null) return view ? './' + view + '/' : hash
  return catalog[section].has(id) ? './' + section + '/' + encodeURIComponent(id) + '/' : hash
}
