import { copyText, publicRepo } from './provenance'
import { memo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { itemUrl, meta, pad, resolve } from './data'
import { Avatar, BrandMark, CuratorAvatar } from './ui'
import { Launch } from './Launch'

const picks = [
  [
    'anthropic-frontend-design',
    'Start with what makes your product distinct. Let that guide the type, color, and layout.',
  ],
  [
    'karpathy-autoresearch-loop',
    'Run each experiment on a fixed budget. Weigh every gain against the complexity it adds.',
  ],
  [
    'openai-define-goal',
    'Before your agent starts, decide what success looks like and what evidence would prove it.',
  ],
  [
    'emollick-updated-tutor',
    'Give the tutor a topic. It asks one question at a time and adjusts to your answers.',
  ],
  ['google-labs-code-enhance-prompt', 'Turn a rough product idea into a detailed brief for Stitch.'],
  [
    'danielmiessler-explain-code',
    'Paste a snippet after this prompt to unpack the code and the tools it uses.',
  ],
  [
    'notion-notion-meeting-intelligence',
    'Use your connected Notion workspace to prepare an agenda and a pre-read.',
  ],
  [
    'coreyhaines31-copy-editing',
    'Edit your landing page in seven passes. Check clarity first, then come back for voice and proof.',
  ],
].flatMap(([id, reason]) => resolve([id]).map((p) => ({ p, reason })))

// A family of engraved waves, with a different phase for each featured workflow.
export const Engraving = memo(function Engraving({ index }: { index: number }) {
  return (
    <svg className="engraving" viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 62 }, (_, i) => {
        const t = i / 61
        const crest = 114 * Math.sin(t * 3.5 + index * 0.65)
        return (
          <path
            key={i}
            d={`M -100 ${150 - t * 90}
          C 65 ${-110 + crest}, 120 ${260 - t * 200}, 257 ${95 + 42 * Math.cos(t * 5 + index)}
          S 432 ${-87 + t * 185}, 505 ${52 + t * 67}
          S 655 ${140 - crest * 1.8}, 700 ${-60 + t * 145}`}
          />
        )
      })}
    </svg>
  )
})

export function LibraryCredit({ compact = false }: { compact?: boolean }) {
  return (
    <div className="library-credit">
      <a href={meta.curator.githubUrl}>
        <CuratorAvatar size={26} />
        <span>
          Curated by <strong>{meta.curator.handle}</strong>
        </span>
      </a>
      {!compact && (
        <a href={publicRepo} aria-label="Open source on GitHub">
          <BrandMark brand="github" size={18} />
          <span>
            Open source<span className="repo-host"> on GitHub</span>
          </span>
          <ArrowUpRight aria-hidden="true" />
        </a>
      )}
    </div>
  )
}

export function Landing() {
  const start = useRef<{ x: number; y: number } | null>(null)
  const [index, select] = useState(0)
  const [paused, pause] = useState(false)
  const reduced = useReducedMotion()
  const { p, reason } = picks[index]
  const step = (by: number) => select((i) => (i + by + picks.length) % picks.length)
  return (
    <section className="landing" aria-label="Featured creators">
      <div className="intro">
        <a className="chapter source-link" href={publicRepo} aria-label="Open source on GitHub">
          <BrandMark brand="github" size={16} /> Open source <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <h1>
          Learn how
          <br /> <em>they work.</em>
        </h1>
        <p>
          Check what your coding agent built. Try prompts and skills from the people who use them to ship
          software.
        </p>
        <div className="intro-links">
          <a href="#/verify">
            Verify a change <ArrowRight />
          </a>
          <a href="#/library?view=creators">
            Browse creators <ArrowRight />
          </a>
        </div>
        <LibraryCredit compact />
      </div>
      <div className="showcase">
        <article
          className="pick"
          aria-label="Featured workflows"
          aria-roledescription="carousel"
          onTouchStart={(e) => {
            const t = e.touches[0]
            start.current =
              e.touches.length === 1 && !(e.target as Element).closest('button, a, .launch')
                ? { x: t.clientX, y: t.clientY }
                : null
          }}
          onTouchCancel={() => {
            start.current = null
          }}
          onTouchEnd={(e) => {
            const from = start.current
            start.current = null
            if (!from || e.touches.length || window.getSelection()?.toString()) return
            const t = e.changedTouches[0]
            const dx = t.clientX - from.x
            if (Math.abs(dx) > Math.max(52, 1.8 * Math.abs(t.clientY - from.y))) step(dx < 0 ? 1 : -1)
          }}
        >
          <div className={'plate' + (paused ? ' paused' : '')}>
            <Engraving key={index} index={index} />
            <span>
              <b>Featured </b>
              {pad(index + 1)} / {pad(picks.length)}
            </span>
            <div
              className="pick-list"
              role="group"
              aria-label="Featured workflows"
              onKeyDown={(e) => {
                if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
                const next =
                  e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? picks.length - 1
                      : e.key === 'ArrowRight'
                        ? (index + 1) % picks.length
                        : e.key === 'ArrowLeft'
                          ? (index + picks.length - 1) % picks.length
                          : null
                if (next === null) return
                e.preventDefault()
                select(next)
                e.currentTarget.querySelectorAll('button')[next + 1]?.focus({ preventScroll: true })
              }}
            >
              <button aria-label="Previous curated pick" onClick={() => step(-1)}>
                <ArrowLeft />
              </button>
              {picks.map(({ p: entry }, i) => (
                <button
                  key={entry.id}
                  title={entry.title + ' · ' + entry.author}
                  aria-label={entry.author}
                  aria-description={entry.title}
                  aria-pressed={index === i}
                  onClick={() => select(i)}
                >
                  <i />
                </button>
              ))}
              <button aria-label="Next curated pick" onClick={() => step(1)}>
                <ArrowRight />
              </button>
            </div>
            {!reduced && (
              <button
                className="motion-switch"
                aria-label={paused ? 'Play motion' : 'Pause motion'}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play /> : <Pause />}
              </button>
            )}
          </div>
          <motion.div
            key={p.id}
            className="pick-body"
            aria-live="polite"
            aria-atomic="true"
            initial={{ opacity: 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <a className="pick-author" href={'#/library?creator=' + p.creator!.account}>
              <Avatar person={p.creator} size={28} />
              {p.author}
            </a>
            <a className="pick-title" href={itemUrl(p)}>
              {p.title} <ArrowUpRight />
            </a>
            <p>
              {p.caution ? (
                <>
                  <strong>Caution</strong> {p.caution}
                </>
              ) : (
                reason
              )}
            </p>
          </motion.div>
          <Launch key={'launch-' + p.id} text={copyText(p, p.text)} />
        </article>
      </div>
    </section>
  )
}
