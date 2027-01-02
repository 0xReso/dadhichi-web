import { AppLink } from './AppLink'
import { everywhere, searchLibrary, type Kind, type LibraryDoc } from './search'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { motion } from 'motion/react'
import {
  ArrowDownWideNarrow,
  ArrowUpRight,
  BookMarked,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Layers,
  LibraryBig,
  PanelLeft,
  Radio,
  Search,
  Users,
  X,
} from 'lucide-react'
import {
  current,
  data,
  engineers,
  get,
  hue,
  itemUrl,
  linked,
  meta,
  minutes,
  pad,
  playbooks,
  prompts,
  resolve,
  route,
  snapshot,
  stackFor,
  students,
  trending,
} from './data'
import { isRetired } from './routes'
import type { Creator, Entry } from './types'
import { editorialRank } from './provenance'
import { useDesk, useKeys } from './state'
import { Affiliation, Avatar, CopyButton, EntryMark, External, IconButton, Print, RepoMark, Tabs } from './ui'
import { Reader } from './Reader'

const long = current.filter((p) => p.words >= 350)
const short = current.filter((p) => p.words < 350)
const tracks = students.tracks
const collections = [
  ['all', 'All Prompts', LibraryBig, current.length],
  ['long', 'Long Reads', BookOpen, long.length],
  ['short', 'Short Reads', FileText, short.length],
  ['creators', 'Creators', Users, engineers.length],
  ['playbooks', 'Playbooks', BookMarked, playbooks.length],
  ['students', 'For students', GraduationCap, tracks.length],
  ['saved', 'Saved Vault', Bookmark, 0],
] as const
const pageSize = 12
const radarFilters = [
  ['all', 'All'],
  ['new', 'New'],
  ['skill', 'Skills'],
  ['agent-rule', 'Rules'],
  ['prompt', 'Prompts'],
]
function byType(type: string) {
  return trending.filter(
    (p) => type === 'all' || (type === 'new' ? p.trend!.isNewToday : p.regime === type),
  )
}
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 })
const day = (date: string) =>
  new Date(date.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
// Show whatever the list is ordered by.
function Rank({ t, sort }: { t: NonNullable<Entry['trend']>; sort: string }) {
  const [label, value] =
    sort === 'Stars'
      ? ['GitHub stars', compact.format(t.stars)]
      : sort === 'Newest'
        ? ['Repository updated', day(t.pushedAt)]
        : ['Discovery score', t.oilScore]
  return <span className="rank" title={label}>{value}</span>
}
const textLabels: Record<string, string> = { Exact: 'Exact text', Excerpt: 'Excerpt' }
const editorial = editorialRank(playbooks)
type Row = { id: string; title: string; subtitle: string; p?: Entry; person?: Creator }
const promptRow = (p: Entry): Row => ({
  id: p.id,
  title: p.title,
  subtitle: p.trend
    ? [p.author, p.regime, p.artifactLabel].filter(Boolean).join(' · ')
    : minutes(p) + ' · ' + p.regime,
  p,
  person: p.creator,
})
function collect(view: string, saved: string[], id: string): Row[] {
  switch (view) {
    case 'creators':
      return engineers.map((person) => ({
        id: person.account,
        title: person.name,
        subtitle:
          person.promptCount + (person.promptCount === 1 ? ' prompt · ' : ' prompts · ') + person.regime,
        person,
      }))
    case 'playbooks':
      return playbooks.map((t) => {
        const count = t.entries.length
        return {
          id: t.id,
          title: t.problem,
          subtitle: t.kit ? t.kit.resources.length + ' resources · Starter vault' :
            count + (count === 1 ? ' perspective' : ' perspectives'),
        }
      })
    case 'students':
      return tracks.map((t) => ({
        id: t.id,
        title: t.name,
        subtitle: t.promptIds.length + (t.promptIds.length === 1 ? ' prompt · ' : ' prompts · ') + t.accentTag,
      }))
    case 'saved':
      return resolve(saved.filter((sid) => !isRetired(sid))).map(promptRow)
    case 'short':
      return short.map(promptRow)
    case 'long':
      return long.map(promptRow)
    default:
      return (get(id)?.archived ? prompts : current).map(promptRow)
  }
}
const collectionKinds: Record<string, Kind> = {
  creators: 'Creator',
  playbooks: 'Playbook',
  students: 'Track',
}
const notEntries = new Set<Kind>(Object.values(collectionKinds))
// Links to matches, or to nearby problems, outside the open section.
function Elsewhere({ label, docs }: { label: string; docs: LibraryDoc[] }) {
  return (
    <nav className="elsewhere grid gap-1 px-2 pb-2" aria-label={label}>
      <p className="eyebrow px-2 pt-2" role="status">
        {label}
      </p>
      {docs.map((doc) => (
        <AppLink key={doc.kind + doc.id} to={doc.url} className="flex items-center gap-2 min-h-11 px-2 py-1">
          <span className="grow min-w-0">
            <b className="line-clamp-2">{doc.title}</b>
            <small className="muted">{doc.kind}</small>
          </span>
          <ArrowUpRight className="shrink-0" size={16} />
        </AppLink>
      ))}
    </nav>
  )
}
export function Studio({ radar }: { radar: boolean }) {
  const {
    location: { page, query },
    saved,
    show,
    focus,
    modal,
  } = useDesk()
  const activeSaved = saved.filter((sid) => !isRetired(sid))
  const person = query.get('creator')?.replace(/^@/, '')
  const view = radar ? 'radar' : person ? 'creators' : query.get('view') || 'all'
  const id = person || query.get('id') || ''
  const filters = Object.fromEntries(query)
  // A deep-linked source block or reader mode belongs only to the entry the link opened.
  const linkedBlock = Number(filters.block)
  delete filters.block
  delete filters.mode
  const { q = '', regime = '', text = '' } = filters
  // An old link to New shows everything once the snapshot is too old to call new.
  const type = filters.type === 'new' && !snapshot.fresh ? 'all' : filters.type || 'all'
  const searching = Boolean(q.trim())
  const orders = radar
    ? ['Stars', 'Newest', 'Discovery score']
    : ['Editorial', 'Newest', 'Longest read', 'Creator']
  // Old links can name an order that no longer exists.
  const chosen = orders.includes(filters.sort) ? filters.sort : ''
  const sort = chosen || (searching ? 'Relevance' : orders[0])
  const [collapsed, collapse] = useState(false)
  const [menu, toggle] = useState(false)
  const [mobile, setMobile] = useState(!!id && !query.has('index'))
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const title = radar ? 'Trending Radar' : collections.find((c) => c[0] === view)?.[1] || 'All Prompts'
  const publisher = view === 'creators' ? query.get('publisher') : null
  const candidates = (radar ? byType(type).map(promptRow) : collect(view, activeSaved, id))
    .filter((r) => !publisher || (r.person?.tier === 'lab' ? 'Teams' : 'People') === publisher)
    .filter(
      (r) =>
        (!regime || (r.p?.regime || r.person?.regime) === regime) && (!text || r.p?.provenance.label === textLabels[text]),
    )
  const sortable = candidates.some((r) => r.p)
  if (sortable)
    candidates.sort((a, b) => {
      const x = a.p!,
        y = b.p!
      switch (sort) {
        case 'Longest read':
          return y.words - x.words
        case 'Creator':
          return x.author.localeCompare(y.author)
        case 'Newest':
          return y.dateLabel.localeCompare(x.dateLabel)
        case 'Stars':
          return (y.trend?.stars || 0) - (x.trend?.stars || 0)
        case 'Discovery score':
          return (y.trend?.oilScore || 0) - (x.trend?.oilScore || 0)
        default:
          return editorial(x.id) - editorial(y.id)
      }
    })
  const ranked = sort === 'Relevance' || !sortable
  const results = searching ? searchLibrary(data, q) : null
  let rows: (Row & { section?: number })[] = candidates
  if (results) {
    const kind = collectionKinds[view]
    const hits = results.hits.filter((h) => !isRetired(h.doc.id) && (kind ? h.doc.kind === kind : !notEntries.has(h.doc.kind)))
    const order = new Map(hits.map((h, i) => [h.doc.id, i]))
    rows = candidates
      .filter((r) => order.has(r.id))
      .map((r) => ({ ...r, section: hits[order.get(r.id)!].section }))
    if (ranked) rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
    else {
      // Another sort order hides how close a match is, so keep complete ones.
      const complete = rows.filter((r) => hits[order.get(r.id)!].full)
      if (complete.length) rows = complete
    }
  }
  const outside = results ? everywhere(results).filter((h) => !isRetired(h.doc.id)) : []
  // The open section leads unless something elsewhere is among the best three.
  const elsewhere = !rows.length
    ? outside.slice(0, 5)
    : view === 'all' && ranked && !regime && !text
      ? outside.slice(0, 3).filter((h) => h.doc.kind !== 'Prompt' && h.score > outside[0].score * 0.3)
      : []
  // Never open the first entry in place of a missing one. That credits the wrong person.
  const missing = linked(query)?.title === ''
  const selected = missing
    ? -1
    : Math.max(
        0,
        rows.findIndex((r) => r.id === id),
      )
  const row: (typeof rows)[number] | undefined = rows[selected],
    p = row?.p
  const initialBlock =
    row?.section ??
    (p && p.id === id && Number.isInteger(linkedBlock) && linkedBlock > 0 && linkedBlock <= p.blocks.length
      ? linkedBlock
      : 0)
  const start = Math.max(0, Math.floor(selected / pageSize)) * pageSize
  useEffect(() => {
    list.current?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' })
  }, [row?.id, start])
  useEffect(() => {
    setMobile(Boolean(id) && !query.has('index'))
  }, [id, query])
  // A link can name the wrong section, or come from another visitor's vault. Open the entry where it lives.
  useLayoutEffect(() => {
    const entry = person ? undefined : get(id)
    if (entry && (radar ? !entry.trend : entry.trend || (view === 'saved' && !activeSaved.includes(id))))
      window.location.replace(itemUrl(entry))
    // Removing the open entry from the vault should not navigate, so saved is left out.
  }, [id, view, radar])
  function filter(next: Record<string, string>) {
    setMobile(false)
    if (next.sort === 'Relevance') next.sort = ''
    route(page, { ...filters, id: '', creator: '', index: '', view: radar ? '' : view, ...next }, true)
  }
  function choose(i: number, open = true) {
    if (!rows[i]) return
    setMobile(open)
    const key = view === 'creators' ? 'creator' : 'id'
    route(page, { ...filters, [key]: rows[i].id, index: open ? '' : '1' }, true)
  }
  function peek() {
    if (p) show({ kind: 'peek', p, block: initialBlock })
  }
  useKeys((e) => {
    if (modal || focus) return
    if (e.key === 'Escape') {
      toggle(false)
      setMobile(false)
      input.current?.blur()
      return
    }
    if (e.key === '/') {
      e.preventDefault()
      setMobile(false)
      requestAnimationFrame(() => input.current?.focus())
      return
    }
    if (e.key === 'j' || e.key === 'ArrowDown' || e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault()
      choose(selected + (['j', 'ArrowDown'].includes(e.key) ? 1 : -1))
    }
    if (
      e.key === ' ' &&
      p &&
      !document.activeElement?.matches(
        '.actions button:focus-visible,.header button:focus-visible, .rail button:focus-visible',
      )
    ) {
      e.preventDefault()
      peek()
    }
    if (p && e.key.toLowerCase() === 'f') window.dispatchEvent(new Event('zen-open'))
  })
  function switchView(key: string) {
    route('library', { view: key === 'all' ? '' : key })
    toggle(false)
    setMobile(false)
  }
  const railToggle = () =>
    matchMedia('(max-width: 1060px)').matches ? toggle(!menu) : collapse(!collapsed)
  const canFilter = !['playbooks', 'creators', 'students'].includes(view)
  return (
    <main
      className={
        'studio ' +
        (collapsed ? 'collapsed ' : '') +
        (menu ? 'show-rail ' : '') +
        (mobile && (row || missing) ? 'show-reader ' : '') +
        (radar ? 'radar' : '')
      }
    >
      {!radar && (
        <>
          {menu && (
            <button className="rail-shade" aria-label="Dismiss navigation" onClick={() => toggle(false)} />
          )}
          <aside className="rail">
            <div className="flex items-center justify-between">
              <span className="eyebrow">Workspace</span>
              <IconButton label="Collapse navigation" onClick={railToggle}>
                <PanelLeft />
              </IconButton>
            </div>
            <nav>
              {collections.map(([key, label, Icon, count]) => (
                <button
                  key={key}
                  aria-current={key === view}
                  onClick={() => switchView(key)}
                  title={key === 'long' ? '350+ words' : label}
                >
                  {key === view && <motion.i layoutId="rail" className="slider" />}
                  <Icon />
                  <span>{label}</span>
                  <small>{key === 'saved' ? activeSaved.length : count}</small>
                </button>
              ))}
            </nav>
            {canFilter && (
              <>
                <div className="rail-section">
                  <span className="eyebrow">Categories</span>
                  {meta.regimes.map((r, i) => (
                    <button
                      key={r.name}
                      aria-pressed={regime === r.name}
                      onClick={() => filter({ regime: regime === r.name ? '' : r.name })}
                    >
                      <i className={'dot d' + i} />
                      {r.name}
                    </button>
                  ))}
                </div>
                <div className="rail-section">
                  <span className="eyebrow">Source text</span>
                  <Tabs
                    name="Source text"
                    labels={['All', 'Exact', 'Excerpt']}
                    active={text in textLabels ? text : 'All'}
                    onChange={(v) => filter({ text: v === 'All' ? '' : v })}
                  />
                </div>
              </>
            )}
            <button className="shortcuts" onClick={() => show({ kind: 'help' })}>
              <kbd>?</kbd> Keyboard shortcuts
            </button>
          </aside>
        </>
      )}
      <section className="index">
        <div className="index-head">
          <div className="flex items-center gap-2">
            {!radar && (
              <IconButton className="open-rail" label="Open navigation" onClick={railToggle}>
                <PanelLeft />
              </IconButton>
            )}
            {radar && <Radio className="accent" />}
            <h2>{title}</h2>
            <small>{rows.length}</small>
          </div>
          {radar && (
            <div className="radar-types">
              {radarFilters
                .filter(([key]) => key !== 'new' || snapshot.fresh)
                .map(([key, label]) => (
                  <button
                    title={key === 'new' ? 'New since ' + snapshot.since : undefined}
                    aria-pressed={type === key}
                    onClick={() => filter({ type: key })}
                    key={key}
                  >
                    {label} <span>{byType(key).length}</span>
                  </button>
                ))}
            </div>
          )}
          {view === 'creators' && (
            <div className="mt-3">
              <Tabs
                name="Publisher"
                labels={['All', 'People', 'Teams']}
                active={publisher || 'All'}
                onChange={(value) => filter({ publisher: value === 'All' ? '' : value })}
              />
            </div>
          )}
          <div className="search">
            <Search />
            <input
              ref={input}
              aria-label="Filter index"
              type="text"
              placeholder={radar ? 'Find an artifact…' : 'Filter ' + title.toLowerCase() + '…'}
              value={q}
              onChange={(e) => filter({ q: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (rows.length || elsewhere.length) && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (rows.length) choose(0)
                  else window.location.hash = elsewhere[0].doc.url
                  input.current?.blur()
                }
              }}
            />
            {q ? (
              <IconButton label="Clear filter" onClick={() => filter({ q: '' })}>
                <X />
              </IconButton>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          <div className="sort">
            <span>
              {rows.length > 0 && `${start + 1}–${Math.min(start + pageSize, rows.length)} of ${rows.length}`}
              {radar && rows.length > 0 && (
                <time dateTime={snapshot.date}>
                  {type === 'new' ? ' · since ' + snapshot.since : ' · collected ' + snapshot.label}
                </time>
              )}
            </span>
            {sortable && rows.length > 0 && (
              <label>
                <ArrowDownWideNarrow />
                <select aria-label="Sort" value={sort} onChange={(e) => filter({ sort: e.target.value })}>
                  {searching && <option>Relevance</option>}
                  {orders.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown className="caret" />
              </label>
            )}
          </div>
        </div>
        <div className="index-rows" ref={list}>
          {!start && elsewhere.length > 0 && (
            <Elsewhere
              label={rows.length ? 'Also in the library' : 'Not in ' + title + '. Found elsewhere:'}
              docs={elsewhere.map((h) => h.doc)}
            />
          )}
          {results && !rows.length && !elsewhere.length && (
            <Elsewhere
              label={results.related ? 'No close match. Nearest entries:' : 'No close match. Common problems:'}
              docs={results.suggestions.filter((d) => !isRetired(d.id))}
            />
          )}
          {rows.slice(start, start + pageSize).map((r, i) => (
            <button
              className="index-row"
              key={r.id}
              aria-current={r === row}
              onClick={() => choose(start + i)}
              title={r.title}
            >
              {r === row && (
                <motion.i
                  layoutId="selection"
                  className="slider"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              {r.p?.trend ? (
                <RepoMark trend={r.p.trend} />
              ) : r.p ? (
                <EntryMark p={r.p} />
              ) : r.person ? (
                <Avatar person={r.person} />
              ) : (
                <span className="row-no">{String(start + i + 1).padStart(2, '0')}</span>
              )}
              <div className="row-text">
                <b>{r.title}</b>
                {r.p?.artifactLabel ? (
                  <small className="artifact-meta" title={r.subtitle}>
                    <span className="truncate">
                      {r.p.author} · {r.p.regime}
                    </span>
                    <span> · {r.p.artifactLabel}</span>
                  </small>
                ) : (
                  <small>{r.section && r.p ? r.p.blocks[r.section - 1].label + ' · ' + r.p.author : r.subtitle}</small>
                )}
              </div>
              {radar && (
                <>
                  {type !== 'new' && r.p!.trend!.isNewToday && <span className="new">New</span>}
                  <Rank t={r.p!.trend!} sort={sort} />
                </>
              )}
            </button>
          ))}
          {!rows.length && !results && (
            <div className="empty">
              {view === 'saved' && !activeSaved.length
                ? 'Save a prompt to find it here.'
                : 'No results. Try a different filter.'}
            </div>
          )}
        </div>
        <footer>
          <IconButton
            label="Previous page"
            disabled={!start}
            onClick={() => choose(start - pageSize, false)}
          >
            <ChevronLeft />
          </IconButton>
          {p ? (
            <button className="btn" aria-label="Quick Peek" onClick={peek}>
              <Eye />
              Quick Peek <kbd>Space</kbd>
            </button>
          ) : (
            <span>{rows.length} entries</span>
          )}
          <IconButton
            label="Next page"
            disabled={start + pageSize >= rows.length}
            onClick={() => choose(start + pageSize, false)}
          >
            <ChevronRight />
          </IconButton>
        </footer>
      </section>
      {p ? (
        <Reader
          key={p.id + ':' + initialBlock}
          initialBlock={initialBlock}
          p={p}
          back={() => setMobile(false)}
        />
      ) : row ? (
        <Collection key={view + row.id} view={view} row={row} back={() => setMobile(false)} />
      ) : missing ? (
        <div className="empty missing">
          <Print />
          <h2>
            {(view === 'creators'
              ? 'This creator'
              : view === 'students'
                ? 'This study track'
                : 'This entry') + ' isn’t in the library'}
          </h2>
          <p>The link may be old, or the entry may have been removed. Try searching for a name or a task.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button className="btn primary" onClick={() => show({ kind: 'palette' })}>
              <Search />
              Search the library
            </button>
            <button
              className="btn outline-btn"
              onClick={() => route(page, { view: person ? 'creators' : query.get('view') ?? '' })}
            >
              Browse all
            </button>
          </div>
        </div>
      ) : (
        <div className="empty">
          <Print />
          <h2>{view === 'saved' ? 'Your saved vault' : elsewhere.length ? 'Nothing in ' + title : 'No matching entries'}</h2>
          <button className="btn" onClick={() => route(page)}>
            Browse all
          </button>
        </div>
      )}
    </main>
  )
}

function Collection({ view, row, back }: { view: string; row: Row; back: () => void }) {
  const { add, read } = useDesk()
  const c = row.person
  const book = view === 'playbooks' ? playbooks.find((s) => s.id === row.id) : undefined
  const bundle = book ? stackFor(book.id) : undefined
  const bundleIds = bundle?.promptIds ?? []
  const track = view === 'students' ? tracks.find((t) => t.id === row.id) : undefined
  function links(ids: string[]) {
    return (
      <div className="collection-rows">
        {resolve(ids).map((p, i) => (
          <button key={p.id} onClick={() => read({ p })}>
            {c ? <span className="row-no">{pad(i + 1)}</span> : <EntryMark p={p} />}
            <div>
              <b>{p.title}</b>
              <small>
                {p.archived && 'Superseded · '}
                {c ? p.words.toLocaleString() + ' words' : p.author} · {minutes(p)}
              </small>
            </div>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    )
  }
  return (
    <section className="collection">
      {view === 'creators' && c && (
        <motion.div
          className="creator-ambient"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.32 }}
        >
          <Avatar person={c} ambient />
        </motion.div>
      )}
      <button className="back-index" onClick={back}>
        <ChevronLeft />
        Back to index
      </button>
      <div className="paper">
        {view === 'creators' && c && (
          <>
            <motion.div
              className="creator-banner"
              style={{ '--hue': hue(c.account) } as CSSProperties}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ opacity: { duration: 0.2 } }}
            >
              <Avatar person={c} size={104} />
              <div>
                <span className="eyebrow">{c.regime}</span>
                <h1>{c.name}</h1>
                <p>{c.role}</p>
                <External href={c.xUrl || c.links.github || ''}>{c.handle}</External>
                <Affiliation person={c} named />
              </div>
            </motion.div>
            <p>{c.bio}</p>
            <h3>
              Workflows <small>{c.promptIds.length}</small>
            </h3>
            {links(c.promptIds)}
          </>
        )}
        {book && (
          <>
            <div className="chapter">Playbook</div>
            <h1>{book.problem}</h1>
            <p>{book.symptom}</p>
            <blockquote>{book.consensusRule}</blockquote>
            {book.kit && (
              <section className="vault-kit" aria-labelledby="vault-kit-title">
                <div className="playbook-stack-head">
                  <h2 id="vault-kit-title">{book.kit.title}</h2>
                  <a className="btn primary" href={`./kits/${book.id}.zip`} download>
                    <Download /> Download vault (.zip)
                  </a>
                </div>
                <p>{book.kit.intro}</p>
                <div className="eyebrow">Adapted practice prompts</div>
                {book.kit.resources.map((r, i) => (
                  <details key={r.name}>
                    <summary>{pad(i + 1)} · {r.name}</summary>
                    <p>{r.summary}</p>
                    <pre>{r.prompt}</pre>
                    <div className="flex flex-wrap items-center gap-3">
                      <CopyButton label="Copy instructions" text={r.prompt} />
                      <External href={r.url}>{r.reference}</External>
                    </div>
                  </details>
                ))}
                <h2>Related creator prompts</h2>
              </section>
            )}
            <div className="compare-grid">
              {book.entries.map((e) => {
                const p = get(e.promptId)
                if (!p) return null
                return (
                  <button key={e.promptId} onClick={() => read({ p })}>
                    <EntryMark p={p} size={38} />
                    <b>{e.engineerName}</b>
                    <h3>{e.angle}</h3>
                    <p>{e.takeaway}</p>
                    <span className="external">
                      Read prompt <ArrowUpRight />
                    </span>
                  </button>
                )
              })}
            </div>
            {bundle && bundleIds.length > 0 && (
              <section className="playbook-stack" aria-labelledby="playbook-stack-heading">
                <div className="playbook-stack-head">
                  <div>
                    <span className="eyebrow">Use these together</span>
                    <h2 id="playbook-stack-heading">{bundle.name}</h2>
                  </div>
                  <button className="btn primary" onClick={() => add(bundleIds, bundle.targetFile, true)}>
                    <Layers />
                    Add all to your stack
                  </button>
                </div>
                <p>{bundle.tagline}</p>
                {links(bundleIds)}
              </section>
            )}
          </>
        )}
        {track && (
          <>
            <div className="chapter">For students · {track.accentTag}</div>
            <h1>{track.name}</h1>
            <p className="track-suits">
              <strong>Best for:</strong> {track.bestFor}
            </p>
            <p>{track.tagline}</p>
            <div className="flex flex-wrap gap-3 justify-between items-center w-full">
              <h3>
                Prompts <small>{track.promptIds.length}</small>
              </h3>
              <button className="btn primary" onClick={() => add(track.promptIds, undefined, true)}>
                <Layers />
                Add all to your stack
              </button>
            </div>
            {links(track.promptIds)}
            <h3>Four learning principles</h3>
            <div className="track-principles">
              {students.antiCheatRules.map((rule, i) => (
                <div key={rule}>
                  <span className="eyebrow accent">{pad(i + 1)}</span>
                  <p>{rule}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  )
}
