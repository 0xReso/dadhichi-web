import { AppLink } from './AppLink'
import { copyText, publicRepo } from './provenance'
import { memo, useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { current, engineers, itemUrl, pad, resolve } from './data'
import { HOME_COPY } from './home-copy'
import { OPEN_SOURCE } from './open-source'
import { Avatar, BrandMark } from './ui'
import { Launch } from './Launch'
import { useReduced } from './state'

const picks = HOME_COPY.picks.flatMap(({ id, reason }) => resolve([id]).map((p) => ({ p, reason })))

// The build and every browser must write the same path, and their last decimals differ.
const to1 = (n: number) => n.toFixed(1)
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
            d={`M-100 ${to1(150 - t * 90)}C65 ${to1(crest - 110)} 120 ${to1(260 - t * 200)} 257 ${to1(95 + 42 * Math.cos(t * 5 + index))}S432 ${to1(t * 185 - 87)} 505 ${to1(52 + t * 67)}S655 ${to1(140 - crest * 1.8)} 700 ${to1(t * 145 - 60)}`}
          />
        )
      })}
    </svg>
  )
})

export function Landing() {
  const start = useRef<{ x: number; y: number } | null>(null)
  const [index, select] = useState(0)
  const [paused, pause] = useState(false)
  const reduced = useReduced()
  // The first workflow arrives with the page. Only a change of workflow animates.
  const shown = useRef(false)
  useEffect(() => {
    shown.current = true
  }, [])
  const { p, reason } = picks[index]
  const step = (by: number) => select((i) => (i + by + picks.length) % picks.length)
  return (
    <section className="landing" aria-label="Featured creators">
      <div className="intro">
        <a
          className="chapter source-link"
          href={publicRepo}
          title={OPEN_SOURCE.linkTitle}
          aria-label={`${OPEN_SOURCE.label} — ${OPEN_SOURCE.linkTitle}`}
        >
          <BrandMark brand="github" size={16} /> {OPEN_SOURCE.label} <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <h1>
          {HOME_COPY.heading.plain}
          <br /> <em>{HOME_COPY.heading.italic}</em>
        </h1>
        <p>{HOME_COPY.intro}</p>
        <div className="intro-links">
          <AppLink to={HOME_COPY.appHref}>
            {HOME_COPY.buttonLabel} <ArrowRight />
          </AppLink>
        </div>
        <p className="intro-meta">{HOME_COPY.smallLine(current.length, engineers.length)}</p>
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
            initial={shown.current && { opacity: 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <AppLink className="pick-author" to={'#/library?creator=' + p.creator!.account}>
              <Avatar person={p.creator} size={28} />
              {p.author}
            </AppLink>
            <AppLink className="pick-title" to={itemUrl(p)}>
              {p.title} <ArrowUpRight />
            </AppLink>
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
