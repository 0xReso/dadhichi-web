import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, LayoutGroup, motion, MotionConfig } from 'motion/react'
import { Focus as Scan, GraduationCap, Layers, Moon, Search, Sun } from 'lucide-react'
import {
  Context,
  sanitizeStack,
  useDesk,
  useKeys,
  useStored,
  type Modal,
  type Focus,
  type Stack,
} from './state'
import { get, itemUrl, linked, parseRoute } from './data'
import { Recovery } from './Recovery'
import { IconButton } from './ui'
import { Desk } from './Desk'

import { Brand, Students } from './Pages'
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
const Arena = lazy(() => import('./Arena').then((m) => ({ default: m.Arena })))
const Verify = lazy(() => import('./Verify').then((m) => ({ default: m.Verify })))
const Zen = lazy(() => import('./Reader').then((m) => ({ default: m.Zen })))
const homeTitle = document.title
const pages = [
  ['', 'Home'],
  ['library?view=creators', 'Creators'],
  ['library', 'Library'],
  ['trending', 'Trending'],
  ['arena', 'Arena'],
  ['students', 'Students'],
]
function Header() {
  const {
    dark,
    toggleDark,
    student,
    toggleStudent,
    stack,
    show,
    location: { page, query },
  } = useDesk()
  const active = page === 'library' && (query.has('creator') || query.get('view') === 'creators')
    ? 'library?view=creators' : page
  return (
    <header className="header">
      <a className="logo" href="#/">
        <img
          width="32"
          height="32"
          alt=""
          src={'brand/dadhichi-mark-plain-' + (dark ? 'dark' : 'light') + '.svg?v=relay-d'}
        />{' '}
        Dadhichi
      </a>
      <nav aria-label="Main">
        {pages.map(([key, label]) => (
          <a href={'#/' + key} key={key} aria-current={key === active ? 'page' : undefined}>
            {key === active && <motion.i layoutId="nav" className="slider" />}
            <span>{label}</span>
          </a>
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
        <IconButton label="X-Ray Lab" onClick={() => show({ kind: 'lab' })}>
          <Scan />
        </IconButton>
        <IconButton label="Stack Studio" onClick={() => show({ kind: 'stack' })}>
          <Layers />
          {stack.ids.length > 0 && (
            <motion.b key={stack.ids.length} initial={{ scale: 0 }} animate={{ scale: 1 }}>
              {stack.ids.length}
            </motion.b>
          )}
        </IconButton>
        <i className="vr" />
        <IconButton label={dark ? 'Use Porcelain' : 'Use Obsidian'} onClick={toggleDark}>
          {dark ? <Sun /> : <Moon />}
        </IconButton>
        <IconButton label="Student Mode" active={student} onClick={toggleStudent}>
          <GraduationCap />
        </IconButton>
      </div>
    </header>
  )
}
function App() {
  const [location, setLocation] = useState(parseRoute)
  const [modal, show] = useState<Modal | null>(null)
  const [focus, setFocus] = useState<Focus | null>(null)
  const [mode, setMode] = useStored('mode', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  const [student, setStudent] = useStored('studentMode', false)
  const [saved, setSaved] = useStored<string[]>('vault', [])
  const [stored, store] = useStored<Stack>('stack.v7', { ids: [], custom: {}, target: 'CLAUDE.md' })
  const stack = sanitizeStack(stored)
  const [notice, setNotice] = useState('')
  const timer = useRef(0)
  function toast(message: string) {
    clearTimeout(timer.current)
    setNotice(message)
    timer.current = window.setTimeout(() => setNotice(''), 2400)
  }
  function read(next: Focus | null) {
    // Capture the visible cover before making the underlying desk inert.
    const cover =
      next && !location.page
        ? document.querySelector('.cover[aria-current=true]')?.getBoundingClientRect()
        : undefined
    // Keep the deck mounted through the morph. A reload opens the canonical Studio URL.
    if (next && cover) history.pushState(null, '', itemUrl(next.p))
    else if (!next && focus?.cover) history.back()
    show(null)
    setFocus(next && cover ? { ...next, cover } : next)
  }
  const dark = mode === 'dark'
  const toggleDark = () => setMode(dark ? 'light' : 'dark')
  const toggleStudent = () => {
    setStudent(!student)
    toast(student ? 'Student Mode off' : 'Student Mode on · Study prompts come first')
  }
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
      setLocation(next)
      show(null)
      setFocus(null)
      if (next.query.has('stack')) {
        const ids = next.query.get('stack')!.split(',')
        try {
          const custom = JSON.parse(next.query.get('custom') || '{}')
          const value = sanitizeStack({ ids, custom, target: next.query.get('t') || '' })
          if (!value.ids.length || value.ids.length !== new Set(ids).size) throw Error()
          show({ kind: 'import', stack: value })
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
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    const { query } = location
    const entry = page === 'library' || page === 'trending' ? linked(query) : undefined
    const label = focus?.p.title || (entry && (entry.title || 'Not found')) ||
      get(query.get('id') || '')?.title ||
      (query.get('view') === 'creators' ? 'Creators' : '') ||
      { verify: 'Verify a change', brand: 'Brand Kit' }[page] ||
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
        student,
        toggleStudent,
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
          ) : page === 'arena' ? (
            <Arena />
          ) : page === 'students' ? (
            <Students />
          ) : page === 'verify' ? (
            <Verify />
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
createRoot(document.getElementById('root')!).render(
  <MotionConfig
    reducedMotion="user"
    transition={{ type: 'spring', stiffness: 370, damping: 33, mass: 0.85 }}
  >
    <LayoutGroup>
      <Recovery view="app">
        <App />
      </Recovery>
    </LayoutGroup>
  </MotionConfig>,
)
