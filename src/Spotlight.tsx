import { AppLink } from './AppLink'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useInView } from 'motion/react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import { engineers, hue, meta } from './data'
import { Affiliation, Avatar, IconButton } from './ui'
import { useDesk, useReady, useReduced } from './state'

// Keep the original six specialties up front, then include the entire directory.
const creators = [...new Set([
  ...meta.regimes.flatMap(r => engineers.filter(e => e.regime === r.name).slice(0, 1)),
  ...engineers,
])]

export function Spotlight() {
  const rail = useRef<HTMLDivElement>(null)
  const visible = useInView(rail)
  const { location } = useDesk()
  useEffect(() => {
    if (location.query.get('view') !== 'spotlight') return
    const frame = requestAnimationFrame(() => rail.current?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
  }, [location])
  const ready = useReady()
  const reduced = useReduced()
  const [paused, pause] = useState(false)
  const [hover, setHover] = useState(false)
  const [focused, setFocused] = useState(false)
  const resumeAfter = useRef(0)
  const running = ready && visible && !reduced && !paused && !hover && !focused
  useEffect(() => {
    if (!running) return
    const el = rail.current!
    let frame = 0
    let last = performance.now()
    let fraction = 0
    function tick(now: number) {
      const elapsed = Math.min(50, now - last)
      last = now
      if (now > resumeAfter.current) {
        // Preserve subpixel distance even when scrollLeft rounds to whole pixels.
        const cycle = el.scrollWidth / 2
        const next = (Math.max(0, el.scrollLeft) + fraction + elapsed * 0.045) % cycle
        el.scrollLeft = next
        fraction = next - el.scrollLeft
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running])

  const rest = () => { resumeAfter.current = performance.now() + 2500 }
  return (
    <section className="creators" aria-label="Creator spotlight">
      <div className="section-title creators-title">
        <h2>Creator spotlight</h2>
        {!reduced && (
          <IconButton label={paused ? 'Play creator loop' : 'Pause creator loop'} onClick={() => pause(!paused)}>
            {paused ? <Play /> : <Pause />}
          </IconButton>
        )}
        <AppLink to="#/library?view=creators">All {engineers.length} creators <ArrowRight /></AppLink>
      </div>
      <div
        className="spotlight"
        ref={rail}
        onPointerEnter={e => setHover(e.pointerType === 'mouse')}
        onPointerLeave={() => setHover(false)}
        onTouchStart={() => { resumeAfter.current = Infinity }}
        onTouchEnd={rest}
        onTouchCancel={rest}
        onWheel={rest}
        onFocus={e => {
          setFocused(true)
          if (e.target.matches(':focus-visible')) {
            e.target.scrollIntoView({ block: 'nearest', inline: 'center' })
          }
        }}
        onBlur={() => setFocused(false)}
        onKeyDown={e => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
          e.preventDefault()
          const links = rail.current!.querySelectorAll<HTMLAnchorElement>('a:not([tabindex])')
          const index = Array.from(links).indexOf(e.target as HTMLAnchorElement)
          links[(index + (e.key === 'ArrowRight' ? 1 : -1) + links.length) % links.length].focus()
        }}
      >
        {/* The second run only feeds the loop. It lands past the edge, so adding it later moves nothing. */}
        {(reduced || !ready ? [false] : [false, true]).map(copy => (
          <div className="creator-run" key={String(copy)} aria-hidden={copy || undefined}>
            {creators.map(e => (
              <AppLink
                to={'#/library?creator=' + e.account}
                key={e.account}
                tabIndex={copy ? -1 : undefined}
                style={{ '--hue': hue(e.account) } as CSSProperties}
              >
                <span className="portrait">
                  {/* Below the first screen. Their space is set, and the app downloads first. */}
                  {ready && <Avatar person={e} size={62} />}
                  {ready && <Affiliation person={e} />}
                </span>
                <b>{e.name}</b>
                <small>{e.regime}</small>
              </AppLink>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
