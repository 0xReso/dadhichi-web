import { createDrafts } from './drafts'
import { Launch } from './Launch'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { diffWordsWithSpace } from 'diff'
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, Maximize, MessageSquareText, Minimize, Star } from 'lucide-react'
import { diffFor, hue, minutes } from './data'
import { blanks } from './placeholders'
import { useDesk, useFocusAction, useStored, type Focus } from './state'
import type { Entry } from './types'
import { Avatar, CopyButton, External, IconButton, Print, RepoMark, SaveButton, StackButton, Tabs } from './ui'
import { cautionPrefix, copyLabel, copyText, noteParts, reportUrl, showDate } from './provenance'
import { Prose, Verbatim } from './Prose'
import { Customize, Signals, type Passage } from './Analysis'

// Only attach editorial guidance to the published instruction reviewed at the linked revision.
function WorkflowGuide({ p, text }: { p: Entry; text: string }) {
  if (
    p.id === 'propublica-video-interview' && text === p.text &&
    p.source === 'https://github.com/propublica/looper-skills/blob/79c7ed75ddb9bb0989eb2460ea56425ed3adc0ec/skills/looper-prompt-guide/references/worked-examples.md#L86-L117'
  ) {
    return (
      <aside className="evidence workflow-guide" aria-label="Dadhichi guide">
        <strong>Used in practice</strong> · <External href={p.source}>Reported by ProPublica</External>
        <p>Reporters screened videos for direct exchanges between Glenn Beck and Ken Paxton before requesting transcripts.</p>
        <details>
          <summary>How to check a video</summary>
          <p>Attach one video in an app that can analyze video. Check the JSON explanation against the footage.
            Can you point to a moment when the two speak to each other?</p>
          <p>For another interview, change both names and the field name. Keep the distinction between an exchange and a mention.</p>
        </details>
      </aside>
    )
  }
  return null
}

function ReportProblem({ p }: { p: Entry }) {
  const url = reportUrl(p)
  return url ? (
    <a className="report" href={url} target={url.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
      Request a correction or removal
    </a>
  ) : null
}

// One line in the header. The panel floats, so opening it never moves the text.
function ProvenanceLine({ p }: { p: Entry }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const { label, reason, dateLabel, date, commit, licence } = p.provenance
  const when = showDate(date)
  const license = licence.name ? licence.name + ' License' : ''
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  return (
    <div
      className="provenance"
      ref={root}
      onKeyDown={(e) => {
        // Space would otherwise open Quick Peek, and Escape would leave the reader.
        if (e.key === ' ' || (e.key === 'Escape' && open)) e.stopPropagation()
        if (e.key === 'Escape' && open) {
          setOpen(false)
          root.current?.querySelector('button')?.focus()
        }
      }}
    >
      <button aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span>
          <b>{label}</b>
          {when && ` · ${dateLabel} ${when}`}
          {licence.name ? ' · ' + licence.name : !licence.url && ' · License not recorded'}
          {p.note && ' · Note'}
        </span>
        <ChevronDown aria-hidden size={12} />
      </button>
      <div className="provenance-panel" id={id} hidden={!open}>
        <p>{reason}</p>
        <dl>
          <dt>Author</dt>
          <dd>{p.author}</dd>
          {when && (
            <>
              <dt>{dateLabel}</dt>
              <dd>
                {when}
                {commit && <> · commit <code>{commit.slice(0, 7)}</code></>}
              </dd>
            </>
          )}
          <dt>License</dt>
          <dd>
            {licence.url ? (
              <a href={licence.url.startsWith('https:') ? licence.url : './' + licence.url} target="_blank" rel="noopener noreferrer">
                {license || 'License file'}
              </a>
            ) : (
              license || 'Not recorded'
            )}
          </dd>
          {p.trend && (
            <>
              <dt>Discovery score</dt>
              <dd>
                {p.trend.oilScore} of 100. The crawler adds up repository activity and text structure to decide what
                to list. It is not a quality rating.
              </dd>
            </>
          )}
          {p.note && (
            <>
              <dt>Editor’s note</dt>
              <dd className="editor-note">
                {noteParts(p.note).map(({ text, href }, i) =>
                  href ? <a key={i} href={href} target="_blank" rel="noopener noreferrer">{text}</a> : text,
                )}
              </dd>
            </>
          )}
        </dl>
        <ReportProblem p={p} />
      </div>
    </div>
  )
}

function ReaderHead({ p, zen, onUse }: { p: Entry; zen: boolean; onUse?: () => void }) {
  const { creator: c, trend: t } = p
  const { read } = useDesk()
  return (
    <header className="reader-head" style={{ '--hue': hue(c?.account) } as CSSProperties}>
      {!zen && p.title.length < 26 && <Print kind={t ? 2 : 0} />}
      <div className="chapter">
        <i />
        {p.archived ? 'Superseded · ' : ''}
        {t ? 'Trending / ' : ''}
        {p.regime}
        {p.artifactLabel && ' / ' + p.artifactLabel}
      </div>
      <h1>{p.title}</h1>
      <div className="byline">
        {c ? (
          <a
            href={'#/library?creator=' + c.account}
            className="author"
            onClick={(e) => {
              if (zen && e.currentTarget.hash === location.hash) read(null)
            }}
          >
            <Avatar person={c} size={40} />
            <div>
              <b>{p.author}</b> <small>{c.handle}</small>
              <small className="role">{c.role}</small>
            </div>
          </a>
        ) : t ? (
          <External href={t.repoUrl}>
            <RepoMark trend={t} size={24} />
            {t.repo} <Star />
            {t.stars.toLocaleString()}
          </External>
        ) : (
          <b>{p.author}</b>
        )}
        <div className="facts-stack">
          <div className="facts">
            <span>{minutes(p)} read</span> · <span>{p.words.toLocaleString()} words</span>
          </div>
          <ProvenanceLine p={p} />
        </div>
        <External href={p.source}>{t ? 'GitHub' : 'Source'}</External>
      </div>
      {onUse && (
        <div className="prompt-actions">
          <CopyButton key={p.id} text={copyText(p, p.text)} label={copyLabel(p)} />
          <button className="jump-use" onClick={onUse}>
            Use prompt <ArrowDown size={14} />
          </button>
        </div>
      )}
    </header>
  )
}

function Changes({ diff }: { diff: NonNullable<ReturnType<typeof diffFor>> }) {
  const [layout, setLayout] = useState('Side by side')
  const delta = useMemo(() => diffWordsWithSpace(diff.oldText, diff.newText), [diff.oldText, diff.newText])
  return (
    <div className="changes">
      <div className="changes-head">
        <div>
          <span className="eyebrow">Revision · {diff.date}</span>
          <p>{diff.note}</p>
        </div>
        <Tabs
          labels={['Side by side', 'Unified']}
          name="Diff layout"
          active={layout}
          onChange={setLayout}
        />
      </div>
      <div className="compare-grid">
        {(layout === 'Unified' ? ['Changes'] : ['Before', 'After']).map((side) => (
          <div className="diff" key={side}>
            <b>{side}</b>
            <pre>
              {delta.map(({ added, removed, value }, i) =>
                added
                  ? side !== 'Before' && <ins key={i}>{value}</ins>
                  : removed
                    ? side !== 'After' && <del key={i}>{value}</del>
                    : value,
              )}
            </pre>
          </div>
        ))}
      </div>
    </div>
  )
}

function Notes({ active, toggle }: { active: boolean; toggle: () => void }) {
  return (
    <IconButton label="Margin Notes" active={active} onClick={toggle}>
      <MessageSquareText />
    </IconButton>
  )
}

const prefs = { size: 18, leading: 'Cozy', face: 'Serif', tone: '', notes: false }
const spacing: Record<string, number> = { Compact: 1.52, Cozy: 1.74, Airy: 1.94 }
export function Zen({ focus }: { focus: Focus }) {
  const { read, dark } = useDesk()
  const [style, update] = useStored('reading', prefs)
  const root = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [block, select] = useState(focus.block ?? 0)
  const tone = style.tone || (dark ? 'dark' : 'light')
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement
    root.current?.focus({ preventScroll: true })
    return () => before?.focus({ preventScroll: true })
  }, [])
  const folded = { opacity: 0, y: reduced ? 0 : 14 }
  return (
    <motion.div
      className="zen"
      ref={root}
      tabIndex={-1}
      data-theme={tone}
      role="dialog"
      aria-modal="true"
      aria-label="Zen Reader"
      initial={folded}
      animate={{ opacity: 1, y: 0 }}
      exit={folded}
      transition={{ type: 'spring', stiffness: 270, damping: 30, mass: 0.88, opacity: { duration: 0.2 } }}
      style={
        {
          '--size': style.size + 'px',
          '--leading': spacing[style.leading],
          '--face': style.face === 'Serif' ? 'var(--book)' : 'var(--ui)',
        } as CSSProperties
      }
    >
      <Reader p={focus.p} zen={focus} notes={style.notes} block={block} select={select} />
      <motion.div
        className="comfort glass"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: reduced ? 0 : 0.16, duration: 0.15 }}
      >
        <div className="flex items-center">
          <IconButton
            label="Decrease font size"
            disabled={style.size <= 15}
            onClick={() => update({ ...style, size: style.size - 1 })}
          >
            A−
          </IconButton>
          <small>{style.size}px</small>
          <IconButton
            label="Increase font size"
            disabled={style.size >= 22}
            onClick={() => update({ ...style, size: style.size + 1 })}
          >
            A+
          </IconButton>
        </div>
        <i className="vr" />
        <select
          aria-label="Line spacing"
          value={style.leading}
          onChange={(e) => update({ ...style, leading: e.target.value })}
        >
          {Object.keys(spacing).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Typeface"
          value={style.face}
          onChange={(e) => update({ ...style, face: e.target.value })}
        >
          <option>Serif</option>
          <option>Sans</option>
        </select>
        <div className="tones">
          {[
            ['light', 'Porcelain'],
            ['sepia', 'Warm Sepia'],
            ['dark', 'Obsidian'],
          ].map(([t, label]) => (
            <button
              key={t}
              title={label}
              aria-label={label}
              aria-pressed={tone === t}
              data-theme={t}
              onClick={() => update({ ...style, tone: t })}
            />
          ))}
        </div>
        <i className="vr" />
        <Notes active={style.notes} toggle={() => update({ ...style, notes: !style.notes })} />
        <CopyButton
          text={copyText(focus.p, focus.p.text)}
          label={focus.p.caution ? 'Copy prompt with caution' : 'Copy original prompt'}
          className="icon"
          icon
        />
        <button className="btn primary" onClick={() => read(null)}>
          <Minimize />
          Exit <kbd>Esc</kbd>
        </button>
      </motion.div>
    </motion.div>
  )
}

interface ReaderProps {
  p: Entry
  zen?: Focus
  notes?: boolean
  initialBlock?: number
  initialMode?: 'Changes'
  block?: number
  select?: (i: number) => void
  back?: () => void
}
export function Reader({ p, zen, notes, initialBlock = 0, initialMode, block, select, back }: ReaderProps) {
  const { read } = useDesk()
  const [annotate, toggle] = useStored('marginNotes', false)
  const [localBlock, setBlock] = useState(initialBlock)
  const [hit, highlight] = useState<Passage>()
  const index = block ?? localBlock
  const section = index ? p.blocks[index - 1] : undefined
  const text = section?.text ?? p.text
  const hasBlanks = useMemo(() => blanks(text).length > 0, [text])
  const diff = diffFor(p.id)
  const [mode, change] = useState<string>(() => {
    if (zen?.mode === 'Customize' && hasBlanks) return 'Customize'
    if (zen?.mode === 'Changes' && diff) return 'Changes'
    if (initialMode === 'Changes' && diff) return 'Changes'
    return 'Reader'
  })
  const [drafts] = useState(() => zen?.drafts ?? createDrafts())
  const [openedCustomize, setOpenedCustomize] = useState(() => mode === 'Customize')
  const activeMode =
    (mode === 'Customize' && !hasBlanks) || (mode === 'Changes' && !diff)
      ? 'Reader'
      : mode
  const root = useRef<HTMLDivElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const handoff = useRef<HTMLDivElement>(null)
  const readingPosition = useRef(0)
  function jumpToApps() {
    readingPosition.current = root.current!.scrollTop
    handoff.current?.focus({ preventScroll: true })
    handoff.current?.scrollIntoView({ block: 'center' })
  }
  function returnToReading() {
    const pane = root.current!
    pane.scrollTop = readingPosition.current
    pane.querySelector<HTMLButtonElement>('.jump-use')?.focus({ preventScroll: true })
  }
  const launch = () =>
    read({
      p,
      drafts,
      from: root.current ?? undefined,
      block: index,
      mode: activeMode === 'Customize' || activeMode === 'Changes' ? activeMode : 'Reader',
    })
  useFocusAction(() => {
    if (!zen) launch()
  })
  useEffect(() => {
    if (initialMode === 'Changes' && diff) change('Changes')
  }, [initialMode, diff])
  function measure() {
    const el = root.current!
    const ratio = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
    if (progress.current) progress.current.style.transform = 'scaleX(' + ratio + ')'
  }
  useLayoutEffect(() => {
    const el = root.current!,
      from = zen?.from
    if (from && from.scrollTop > 0) {
      const bounds = from.getBoundingClientRect()
      const paras = Array.from(from.querySelectorAll('.prose > *'))
      const i = paras.findIndex((node) => node.getBoundingClientRect().bottom > bounds.top + 80)
      const dest = el.querySelectorAll('.prose > *')[i]
      if (dest) el.scrollTop = dest.getBoundingClientRect().top - el.getBoundingClientRect().top - 56
      else el.scrollTop = from.scrollTop
    }
    const resize = new ResizeObserver(measure)
    resize.observe(el.firstElementChild!)
    resize.observe(el)
    return () => resize.disconnect()
  }, [zen])
  useEffect(() => {
    if (!hit) return
    root.current?.querySelector('mark')?.scrollIntoView({ block: 'center' })
  }, [hit])
  const passage = useRef(0)
  const previousView = useRef({ mode: activeMode, index })
  useLayoutEffect(() => {
    const prev = previousView.current
    previousView.current = { mode: activeMode, index }
    if (prev.index !== index) passage.current = 0
    if (prev.mode === activeMode && prev.index === index) return
    const pane = root.current!
    if (activeMode !== 'Reader' || !passage.current) {
      pane.scrollTop = 0
      return
    }
    // Prose builds its outline after measuring headings. Restore once it has height.
    const frame = requestAnimationFrame(() => {
      pane.scrollTop = passage.current
      if (zen) pane.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [activeMode, index, zen])
  function switchMode(v: string) {
    if (v === activeMode) return
    if (activeMode === 'Reader') passage.current = root.current?.scrollTop ?? 0
    if (v === 'Customize') setOpenedCustomize(true)
    change(v)
    highlight(undefined)
  }
  const fields = [
    'Reader',
    'Verbatim',
    'X-Ray',
    ...(hasBlanks ? ['Customize'] : []),
    ...(diff ? ['Changes'] : []),
  ]
  const zenFields = [
    'Reader',
    ...(hasBlanks ? ['Customize'] : []),
    ...(diff ? ['Changes'] : []),
  ]
  return (
    <section className={'reader ' + (zen ? 'focus-paper' : '')}>
      <div className="progress" ref={progress} />
      {back && (
        <button className="back-index" onClick={back}>
          <ChevronLeft />
          Back to index
        </button>
      )}
      <div className="reading-scroll" ref={root} onScroll={measure} tabIndex={0} aria-label="Reading pane">
        <div className="paper">
          <ReaderHead p={p} zen={!!zen} onUse={activeMode === 'Reader' ? jumpToApps : undefined} />
          {zen && zenFields.length > 1 && (
            <div className="study-tabs">
              <Tabs
                name="Prompt mode"
                labels={zenFields}
                active={zenFields.includes(activeMode) ? activeMode : 'Reader'}
                onChange={switchMode}
              />
            </div>
          )}
          {activeMode !== 'Reader' && activeMode !== 'Changes' && <WorkflowGuide p={p} text={text} />}
          {activeMode !== 'Reader' && activeMode !== 'Customize' && activeMode !== 'Changes' && (
            <Launch key={index} text={copyText(p, text)} />
          )}
          {!zen && (
            <div className="actions">
              <Tabs
                labels={fields}
                active={activeMode}
                name="Reading mode"
                onChange={switchMode}
              />
              <div className="action-buttons">
                <Notes active={annotate} toggle={() => toggle(!annotate)} />
                <SaveButton p={p} />
                <StackButton p={p} />
                <CopyButton
                  text={copyText(p, p.text)}
                  icon={activeMode === 'Reader'}
                  className={activeMode === 'Reader' ? 'icon' : 'btn outline-btn'}
                  label={copyLabel(p)}
                />
                <button className="btn outline-btn focus-action" onClick={launch}>
                  <Maximize />
                  Zen Focus <kbd>F</kbd>
                </button>
              </div>
            </div>
          )}
          {p.blocks.length > 0 && (
            <div className="blocks">
              <select
                aria-label="Source block"
                value={index}
                onChange={(e) => {
                  const nextIndex = +e.target.value
                  const nextText = nextIndex ? p.blocks[nextIndex - 1]?.text ?? p.text : p.text
                  ;(select ?? setBlock)(nextIndex)
                  if (mode === 'Customize' && !blanks(nextText).length) change('Reader')
                  highlight(undefined)
                }}
              >
                <option value={0}>Original prompt</option>
                {p.blocks.map((b, i) => (
                  <option value={i + 1} key={i}>
                    {i + 1} · {b.label}
                  </option>
                ))}
              </select>
              {section && <CopyButton label="Copy this block" className="btn" text={copyText(p, text)} />}
            </div>
          )}
          {p.caution && (
            <aside className="evidence caution" aria-label="Caution">
              <strong>Caution</strong> {p.caution}
            </aside>
          )}
          {activeMode === 'Reader' ? (
            <>
              <Prose
                text={text}
                title={p.title}
                notes={notes ?? annotate}
                source={p.source}
                long={text.split(/\s+/).length >= 350}
              />
              <div className="reader-handoff" ref={handoff} tabIndex={-1} role="region" aria-label="Use this prompt">
                <WorkflowGuide p={p} text={text} />
                <Launch key={index} text={copyText(p, text)} />
                <button onClick={returnToReading}>Back to reading <ArrowUp size={14} /></button>
                <ReportProblem p={p} />
              </div>
              <div className="end-mark">
                <Print kind={0} />
              </div>
            </>
          ) : activeMode === 'Verbatim' ? (
            <Verbatim text={text} hit={hit} />
          ) : activeMode === 'X-Ray' ? (
            <Signals
              text={text}
              revision={p.revision && !index}
              jump={(r) => {
                highlight(r)
                change('Verbatim')
              }}
            />
          ) : activeMode === 'Changes' && diff ? (
            <Changes diff={diff} />
          ) : null}
          {openedCustomize && hasBlanks && (
            <div hidden={activeMode !== 'Customize'}>
              <Customize
                key={index}
                text={text}
                preface={cautionPrefix(p)}
                drafts={drafts}
                draftKey={JSON.stringify([p.id, index])}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
