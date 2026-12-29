import { AppLink } from './AppLink'
import { lazy, startTransition, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion/react'
import { Layers, Moon, Search, Sun } from 'lucide-react'
import {
  Context,
  sanitizeStack,
  useDesk,
  useKeys,
  useReady,
  useStored,
  type Modal,
  type Focus,
  type Stack,
} from './state'
import { get, linked, parseRoute } from './data'
import { isRetired } from './routes'
import { Recovery } from './Recovery'
import { IconButton } from './ui'
import { Desk } from './Desk'

import { Brand } from './Pages'
import { Dialogs } from './Dialogs'
import './theme.css'
import './desk.css'
import './studio.css'
import './reader.css'
import './pages.css'
import './dialogs.css'
import './responsive.css'
import './landing.css'
import './presentation.css'
import './motion.css'

const Studio = lazy(() => import('./Studio').then((m) => ({ default: m.Studio })))
const Zen = lazy(() => import('./Reader').then((m) => ({ default: m.Zen })))
const homeTitle = import.meta.env.SSR ? '' : document.title
const pages = [
  ['library?view=playbooks', 'Playbooks'],
  ['library?view=creators', 'Creators'],
  ['library', 'Library'],
] as const
function Header() {
  const ready = useReady()
  const {
    dark,
    toggleDark,
    stack,
    show,
    location: { page, query },
  } = useDesk()
  const active =
    page === 'library'
      ? query.get('view') === 'playbooks'
        ? 'library?view=playbooks'
        : query.has('creator') || query.get('view') === 'creators'
          ? 'library?view=creators'
          : 'library'
      : page
  return (
    <header className="header">
      <AppLink className="logo" to="#/">
        {['light', 'dark'].map((mode) => (
          <img key={mode} className={'on-' + mode} width="32" height="32" alt=""
            src={'brand/dadhichi-mark-plain-' + mode + '.svg?v=relay-d'} />
        ))}{' '}
        Dadhichi
      </AppLink>
      <nav aria-label="Main">
        {pages.map(([key, label]) => (
          <AppLink to={'#/' + key} key={key} aria-current={key === active ? 'page' : undefined}>
            {key === active && <motion.i layoutId="nav" className="slider" />}
            <span>{label}</span>
          </AppLink>
        ))}
      </nav>
      <div className="utilities">
        <button
          title="Search (⌘K)"
          className="search-trigger"
          aria-label="Search"
          onClick={() => show({ kind: 'palette' })}
        >
          <Search />
          <span>Search</span>
          <kbd>⌘ K</kbd>
        </button>
        {(!ready || stack.ids.length > 0) && (
          <IconButton label="Stack Studio" needs={ready ? undefined : 'stack'} onClick={() => show({ kind: 'stack' })}>
            <Layers />
            {ready && (
              <motion.b key={stack.ids.length} initial={{ scale: 0 }} animate={{ scale: 1 }}>
                {stack.ids.length}
              </motion.b>
            )}
          </IconButton>
        )}
        <i className="vr" />
        <IconButton label={dark ? 'Use Porcelain' : 'Use Obsidian'} onClick={toggleDark}>
          <Sun className="on-dark" />
          <Moon className="on-light" />
        </IconButton>
      </div>
    </header>
  )
}
function App() {
  const [location, setLocation] = useState(import.meta.env.SSR ? { page: '', query: new URLSearchParams() } : parseRoute)
  const [modal, show] = useState<Modal | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const ready = useReady()
  const [mode, setMode] = useStored(
    'mode',
    import.meta.env.SSR || document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  const [saved, setSaved] = useStored<string[]>('vault', [])
  const [stored, store] = useStored<Stack>('stack.v7', { ids: [], custom: {}, target: 'CLAUDE.md' })
  const stack = sanitizeStack(stored)
  const [notice, setNotice] = useState('')
  const timer = useRef(0)
  function toast(message: string) {
    clearTimeout(timer.current)
    setNotice(message)
    timer.current = window.setTimeout(() => setNotice(''), 3500)
  }
  function read(next: Focus | null) {
    show(null)
    setFocus(next)
  }
  const dark = !ready || mode === 'dark'
  const toggleDark = () => setMode(dark ? 'light' : 'dark')
  const save = (id: string) => setSaved(saved.includes(id) ? saved.filter((v) => v !== id) : [id, ...saved])
  function setStack(next: Stack) {
    store(sanitizeStack(next))
  }
  function add(ids: string[], target?: string, open = false) {
    const next = sanitizeStack({ ...stack, ids: [...stack.ids, ...ids], target: target || stack.target })
    store(next)
    const count = next.ids.length - stack.ids.length
    toast(count ? `Added ${count} to your stack` : 'Already in your stack')
    if (open) show({ kind: 'stack' })
  }
  useEffect(() => {
    document.documentElement.dataset.theme = mode
    // The tab icon follows the browser's colour scheme on its own. The toolbar follows the page.
    document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content =
      mode === 'dark' ? '#0a0d12' : '#f6f4ee'
  }, [mode])
  useEffect(() => {
    function change() {
      const next = parseRoute()
      if (next.moved) {
        const url = new URL(window.location.href)
        if (!url.hash) {
          url.searchParams.delete('id')
          url.searchParams.delete('item')
        }
        url.hash = next.moved.hash
        history.replaceState(null, '', url)
      }
      setLocation(next)
      show(next.openSearch ? { kind: 'palette' } : null)
      setFocus(null)
      if (next.moved?.notice) toast(next.moved.notice)
      if (next.query.has('stack')) {
        const rawIds = next.query.get('stack')!.split(',').filter(Boolean)
        const uniqueRaw = [...new Set(rawIds)]
        const retiredCount = uniqueRaw.filter((id) => isRetired(id)).length
        const activeRaw = uniqueRaw.filter((id) => !isRetired(id))
        try {
          const custom = JSON.parse(next.query.get('custom') || '{}')
          const value = sanitizeStack({ ids: activeRaw, custom, target: next.query.get('t') || '' })
          if (!value.ids.length) {
            if (retiredCount) toast('The prompts in this shared stack are no longer in the library.')
            else throw Error()
          } else if (value.ids.length !== activeRaw.length) {
            throw Error()
          } else {
            show({ kind: 'import', stack: value, dropped: retiredCount })
            if (retiredCount) {
              toast(
                retiredCount === 1
                  ? '1 retired prompt was removed from this shared stack.'
                  : `${retiredCount} retired prompts were removed from this shared stack.`,
              )
            }
          }
        } catch {
          toast('This stack link is incomplete.')
        }
        history.replaceState(null, '', '#/' + next.page)
      }
    }
    function warn() {
      toast('Storage unavailable. Changes last for this session.')
    }
    change()
    window.addEventListener('hashchange', change)
    window.addEventListener('storage-unavailable', warn)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('storage-unavailable', warn)
    }
  }, [])
  useEffect(() => {
    document.body.style.overflow = focus || modal ? 'hidden' : ''
  }, [focus, modal])
  useKeys((e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      show(modal?.kind === 'palette' ? null : { kind: 'palette' })
    } else if (!modal && e.key === '?') show({ kind: 'help' })
    else if (focus && !modal && ['Escape', 'f', 'F'].includes(e.key)) {
      e.preventDefault()
      read(null)
    }
  }, true)
  const page = location.page
  const opened = useRef(page)
  useEffect(() => {
    // The visitor may have scrolled Home while the library loaded.
    if (opened.current === page) return
    opened.current = page
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    const { query } = location
    const entry = page === 'library' || page === 'trending' ? linked(query) : undefined
    const view = query.get('view')
    const viewLabel =
      view === 'creators'
        ? 'Creators'
        : view === 'playbooks'
          ? 'Playbooks'
          : view === 'students'
            ? 'For students'
            : ''
    const label =
      focus?.p.title ||
      (entry && (entry.title || 'Not found')) ||
      get(query.get('id') || '')?.title ||
      viewLabel ||
      { brand: 'Brand Kit', trending: 'Trending' }[page] ||
      pages.find(([slug]) => slug && page === slug)?.[1]
    document.title = label ? label + ' · Dadhichi' : homeTitle
  }, [location, focus, page])
  return (
    <Context.Provider
      value={{
        location,
        modal,
        show,
        focus,
        read,
        dark,
        toggleDark,
        saved,
        save,
        stack,
        setStack,
        add,
        toast,
      }}
    >
      <div aria-hidden={!!focus} inert={!!focus} className="app">
        <Header />
        <Recovery view={page}>
          <Suspense fallback={<div className="empty">Opening the library…</div>}>
            {page === 'library' || page === 'trending' ? (
              <Studio key={page} radar={page === 'trending'} />
            ) : page === 'brand' ? (
              <Brand />
            ) : (
              <Desk />
            )}
          </Suspense>
        </Recovery>
      </div>
      <Recovery view={focus?.p.id || ''} close={() => read(null)}>
        <Suspense fallback={null}>
          <AnimatePresence>{focus && <Zen key={focus.p.id} focus={focus} />}</AnimatePresence>
        </Suspense>
      </Recovery>
      <Dialogs />
      <AnimatePresence>
        {notice && (
          <motion.div
            className="toast"
            role="status"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </Context.Provider>
  )
}
/** Clears the loading message before the first view paints, even when that view is an error. */
function Opened() {
  useLayoutEffect(() => {
    document.getElementById('boot')?.remove()
    delete document.documentElement.dataset.route
  }, [])
  return null
}
export const app = (
  <MotionConfig
    reducedMotion="user"
    transition={{ type: 'spring', stiffness: 370, damping: 33, mass: 0.85 }}
  >
    <Opened />
    <LayoutGroup>
      <Recovery view="app">
        <App />
      </Recovery>
    </LayoutGroup>
  </MotionConfig>
)
if (!import.meta.env.SSR) {
  const root = document.getElementById('root')!
  // The build prerenders Home. Any other view replaces it.
  if (root.firstElementChild && !['library', 'trending', 'brand'].includes(parseRoute().page))
    startTransition(() => void hydrateRoot(root, app))
  else createRoot(root).render(app)
}
