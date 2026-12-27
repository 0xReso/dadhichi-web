import { copyLabel, copyText, problemContact, publicRepo } from './provenance'
import { Spotlight } from './Spotlight'
import { Landing, LibraryCredit } from './Landing'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Eye,
  GitPullRequest,
  GraduationCap,
  Keyboard,
  LibraryBig,
  Radio,
} from 'lucide-react'
import {
  current,
  engineers,
  excerpt,
  meta,
  minutes,
  pad,
  resolve,
  snapshot,
  studyItems,
  trending,
} from './data'
import { useDesk, useFocusAction, useKeys } from './state'
import type { Entry } from './types'
import { Avatar, CopyButton, EntryMark, IconButton, Print, Tabs } from './ui'

const featured = resolve([
  'karpathy-autoresearch-loop',
  'mattpocockuk-diagnosing-bugs',
  'garrytan-six-forcing-questions',
  'obra-systematic-debugging',
  'pbakaus-layout',
  'poteto-audit-agent-text',
  'emilkowalski_-animate',
  'mattpocockuk-to-spec',
  'emollick-updated-tutor',
  'nolanlawson-code-review-turbo',
  'pbakaus-animate',
  'obra-writing-plans',
])
const trendingDeck = snapshot.fresh ? 'Fresh Trending' : 'Trending'
const decks: Record<string, Entry[]> = {
  Featured: featured,
  'Long Reads': current.filter((p) => p.words >= 350).sort((a, b) => b.words - a.words),
  'S-Tier': current.filter((p) => p.xray.grade === 'S'),
  [trendingDeck]: trending.filter((p) => p.trend?.isNewToday),
  'Design Craft': current.filter((p) => p.regime === 'Design & UI Craft'),
  'Systems & Debug': current.filter((p) => /system|bug|debug|engineering|architecture|test/i.test(p.title)),
  'For Students': studyItems,
}
// A crawl with no new entries should still leave a usable deck.
if (decks[trendingDeck].length < 5)
  decks[trendingDeck] = trending.slice().sort((a, b) => b.dateLabel.localeCompare(a.dateLabel))
const stats = meta.stats
const doors = [
  [
    'Prompt library',
    'library',
    `${current.length} prompts · ${stats.playbooks} playbooks · ${stats.stacks} stacks`,
    LibraryBig,
  ],
  [
    'Trending',
    'trending',
    `${trending.length} artifacts · ` +
      (snapshot.fresh
        ? `${stats.trendingNewToday} new since ${snapshot.since}`
        : `Collected ${snapshot.label}`),
    Radio,
  ],
  [
    'Benchmark arena',
    'arena',
    `${stats.arenaBenchmarks} interactive 3D tests`,
    Box,
  ],
  [
    'Student tracks',
    'students',
    `${stats.studentTracks} study tracks · ${studyItems.length} prompts · Guided workflows`,
    GraduationCap,
  ],
] as const
const mod = (n: number, len: number) => ((n % len) + len) % len
const coverRegimes: Record<string, string> = {
  'Principal Engineering': 'Engineering',
  'Design & UI Craft': 'Design',
  'Architecture & Specs': 'Architecture',
  'Founders & Strategy': 'Strategy',
  'Thinking & Writing': 'Writing',
  'Evals & Reliability': 'Evals',
}
const finishes = [1, 2, 4, 0, 3, 1, 4, 0, 2, 1, 0, 3]
function Cover({
  p,
  index,
  offset,
  onSelect,
  small,
}: {
  p: Entry
  index: number
  offset: number
  onSelect: () => void
  small: boolean
}) {
  const kind = finishes[index % finishes.length]
  const reduced = useReducedMotion()
  const x = useSpring(0, { stiffness: 240, damping: 22 }),
    y = useSpring(0, { stiffness: 240, damping: 22 })
  const depth = Math.abs(offset)
  const center = !depth
  const target = {
    x: offset * (small ? 41 : depth === 1 ? 70 : 62) + '%',
    y: depth * (small ? 15 : 28),
    rotate: offset * (small ? 6 : 7),
    scale: 1 - depth * 0.064,
    opacity: 1,
  }
  return (
    <motion.div
      className={'cover finish-' + kind + (offset > 0 ? ' right-cover' : '')}
      style={{ zIndex: 5 - depth, rotateX: x, rotateY: y, borderRadius: 22 }}
      layoutId={center ? 'desk-cover' : undefined}
      initial={{ ...target, x: '0%', rotate: 0, opacity: 0 }}
      animate={target}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 275, damping: 28, mass: 0.86, opacity: { duration: 0.16 } }}
      data-depth={depth}
      aria-current={center}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse' || e.buttons) return
        const box = e.currentTarget.getBoundingClientRect()
        x.set((0.5 - (e.clientY - box.top) / box.height) * 6)
        y.set(((e.clientX - box.left) / box.width - 0.5) * 8)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      <button
        className="cover-action"
        aria-label={center ? 'Read ' + p.title : 'Select ' + p.title}
        onClick={onSelect}
      />
      <span className="cover-meta">
        <span>N° {pad(index + 1)}</span>
        <span className="truncate">{depth === 2 ? (coverRegimes[p.regime] ?? p.regime) : p.regime}</span>
        <b>{p.xray.grade}</b>
      </span>
      <span className="poster">
        <Print kind={kind} />
      </span>
      <span className="cover-text">
        <strong>{depth === 2 ? p.title.split(': ')[0] : p.title}</strong>
        <span>{excerpt(p)}</span>
      </span>
      <span className="cover-by">
        {p.creator ? (
          <a
            className="cover-portrait"
            href={'#/library?creator=' + p.creator.account}
            aria-label={'View ' + p.creator.name + ' in Creator Studio'}
            draggable={false}
          >
            <Avatar person={p.creator} size={30} />
          </a>
        ) : (
          <EntryMark p={p} size={30} />
        )}
        <span className="truncate">{p.author}</span>
        <small>{minutes(p)}</small>
      </span>
    </motion.div>
  )
}
export function Desk() {
  const { student, focus, modal, read, show } = useDesk()
  const [filter, setFilter] = useState(student ? 'For Students' : 'Featured')
  const [index, setIndex] = useState(0)
  const [small, setSmall] = useState(innerWidth < 700)
  const list = decks[filter],
    p = list[index]
  const swipe = useMotionValue(0),
    dx = useSpring(swipe, { stiffness: 440, damping: 34 })
  const drag = useRef(false)
  useEffect(() => {
    void import('./Reader')
    const resize = () => setSmall(innerWidth < 700)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    setFilter(student ? 'For Students' : 'Featured')
    setIndex(0)
  }, [student])
  const deal = (by: number) => setIndex((i) => mod(i + by, list.length))
  const open = () => read({ p })
  const peek = () => show({ kind: 'peek', p })
  useFocusAction(open)
  useKeys((e) => {
    if (focus || modal) return
    if (document.activeElement?.closest('.landing')) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      deal(e.key === 'ArrowRight' ? 1 : -1)
    }
    if (
      e.key === ' ' &&
      !document.activeElement?.matches('button:focus-visible:not(.cover-action),a:focus-visible')
    ) {
      e.preventDefault()
      peek()
    }
    if (e.key === 'f') open()
  })
  return (
    <main className="desk">
      <Landing />
      <Spotlight />
      <section className="front" tabIndex={-1} aria-label="Prompt deck">
        <h2>
          Prompt <em>deck</em>
        </h2>
        <div className="desk-stats">
          {[
            current.length + ' curated prompts',
            engineers.length + ' creators',
            trending.length + ' trending',
            stats.arenaBenchmarks + ' 3D arena tests',
          ].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <Tabs
          labels={Object.keys(decks)}
          active={filter}
          onChange={(v) => {
            setIndex(0)
            setFilter(v)
          }}
          name="Deck"
          variant="filters"
        />
        <motion.div
          className="fan"
          style={{ x: dx }}
          onPanStart={() => {
            drag.current = true
          }}
          onPan={(_, i) => swipe.set(i.offset.x * 0.52)}
          onPanEnd={(_, i) => {
            swipe.set(0)
            if (Math.abs(i.offset.x) > 44 || Math.abs(i.velocity.x) > 400) deal(i.offset.x < 0 ? 1 : -1)
            setTimeout(() => (drag.current = false), 80)
          }}
        >
          <AnimatePresence initial={false}>
            {[-2, -1, 0, 1, 2].map((offset) => {
              const n = mod(index + offset, list.length),
                entry = list[n]
              return (
                <Cover
                  key={entry.id}
                  p={entry}
                  index={n}
                  offset={offset}
                  small={small}
                  onSelect={() => {
                    if (!drag.current) offset ? deal(offset) : open()
                  }}
                />
              )
            })}
          </AnimatePresence>
        </motion.div>
        <div className="dock glass">
          <div className="counter">
            <IconButton label="Previous card" onClick={() => deal(-1)}>
              <ArrowLeft />
            </IconButton>
            <span aria-live="polite">
              {pad(index + 1)} <i>/ {pad(list.length)}</i>
            </span>
            <IconButton label="Next card" onClick={() => deal(1)}>
              <ArrowRight />
            </IconButton>
          </div>
          <i className="vr" />
          <button className="btn primary" onClick={open}>
            <BookOpen />
            Open prompt
          </button>
          <button aria-label="Quick Peek" className="btn peek-btn" onClick={peek}>
            <Eye />
            <span>Quick Peek</span>
            <kbd>Space</kbd>
          </button>
          <CopyButton text={copyText(p, p.text)} label={copyLabel(p)} className="btn copy-dock" />
        </div>
      </section>
      <section className="shelves">
        <div className="section-title">
          <h2>More ways to explore</h2>
        </div>
        <div className="doors">
          {doors.map(([title, url, detail, Icon]) => (
            <a className="door" key={url} href={'#/' + url}>
              <div>
                <Icon />
                <h3>{title}</h3>
                <p>{detail}</p>
              </div>
              <ArrowUpRight />
            </a>
          ))}
        </div>
        <section className="origin">
          <h2>Why Dadhichi?</h2>
          <p>
            I built Dadhichi because I wanted one place to find useful prompts, instructions, and workflows.
            I was tired of jumping between tabs, digging through bookmarks, and trying to remember
            where I’d seen the one I needed.
          </p>
        </section>
        <section className="origin contribute" aria-labelledby="contribute-heading">
          <h2 id="contribute-heading">Open source</h2>
          <div>
            <p>
              You can run Dadhichi locally or build on the app under the{' '}
              <a href={publicRepo + '/blob/main/LICENSE'}>MIT license</a>.
              Each creator’s work keeps its own terms.
            </p>
            <a className="contribute-link" href={publicRepo + '/blob/main/CONTRIBUTING.md'}>
              <GitPullRequest aria-hidden="true" /> How to contribute <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </section>
        <footer>
          <LibraryCredit />
          {problemContact && (
            <a data-enquiries="" href={problemContact.startsWith('https://') ? problemContact : 'mailto:' + problemContact}>
              {problemContact.startsWith('https://') ? 'Contact us' : problemContact}
            </a>
          )}
          {meta.publicRelease && (
            <>
              <a href="./creators/">Creators</a>
              <a href="./collections/">Collections</a>
              <a href="./playbooks/">Playbooks</a>
              <a href="./guides/">Guides</a>
              <a href="./prompts/">Prompts</a>
              <a href="./about/">About</a>
            </>
          )}
          <a href="#/brand">
            Brand Kit <ArrowUpRight />
          </a>
          <button onClick={() => show({ kind: 'help' })}>
            <Keyboard /> Shortcuts <kbd>?</kbd>
          </button>
        </footer>
      </section>
    </main>
  )
}
