import { memo, useId, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Bookmark, Check, Copy, Layers, Plus, X } from 'lucide-react'
import { useDesk } from './state'
import type { Creator, Entry, Trend } from './types'
import visuals from './visuals.json'

type Owner = { src: string; name: string; kind: string }
type Brand = { name: string; light: string; dark?: string }
const owners: Record<string, Owner | undefined> = visuals.owners
const brands: Record<string, Brand | undefined> = visuals.brands
const affiliations: Record<string, { brand: string } | undefined> = visuals.people

export function IconButton({
  label,
  children,
  onClick,
  active,
  disabled,
  className = '',
}: {
  label: string
  children: ReactNode
  onClick: () => void
  active?: boolean
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={'icon ' + className}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
export function Close({ onClick }: { onClick: () => void }) {
  return (
    <IconButton label="Close" onClick={onClick}>
      <X />
    </IconButton>
  )
}
export function External({ href, children = 'Source' }: { href: string; children?: ReactNode }) {
  return /^https?:\/\//i.test(href) ? (
    <a className="external" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  ) : null
}
// Only use a backup verified for the same identity. Keep the byline if both fail.
function Portrait({ src, org, size, fallback, ambient }: {
  ambient?: boolean
  src?: string
  org: boolean
  size: number
  fallback?: string
}) {
  const [failed, fail] = useState<string[]>([])
  // Back up the approved local file, never infer a social identity from a name.
  const backup = fallback ?? src?.replace(/^assets\/(avatars|owners)\//, 'assets/backup/$1/')
  const image = [src, backup].find(url => url && !failed.includes(url))
  const className = 'avatar' + (org ? ' org' : '')
  const style = { width: size, height: size }
  if (!image) return null
  return (
    <img
      key={image}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      className={ambient ? undefined : className}
      width={ambient ? undefined : size}
      height={ambient ? undefined : size}
      style={ambient ? undefined : style}
      src={image}
      onError={() => fail(previous => [...previous, image])}
    />
  )
}
export function CuratorAvatar({ size = 32 }: { size?: number }) {
  const { x, github } = visuals.curator
  return <Portrait src={x.src} fallback={github.src} org={false} size={size} />
}
export function Avatar({ person, size = 32, ambient }: { person?: Creator; size?: number; ambient?: boolean }) {
  return (
    <Portrait src={person?.avatar} ambient={ambient} org={person?.tier === 'lab'} size={size} />
  )
}
export function RepoMark({ trend, size = 32 }: { trend: Trend; size?: number }) {
  const login = trend.repo.split('/')[0]
  const owner = owners[login.toLowerCase()]
  return <Portrait src={owner?.src} org={owner?.kind === 'org'} size={size} />
}
// CSS picks the variant for the nearest reading theme, which can differ from the app theme.
function Themed({ light, dark, className, size }: { light: string; dark?: string; className: string; size?: number }) {
  return (
    <>
      {[light, dark].map((src, i) => src && (
        <img key={i} alt="" draggable={false} src={src} width={size} height={size}
          className={className + (dark ? (i ? ' on-dark' : ' on-light') : '')} />
      ))}
    </>
  )
}
export function BrandMark({ brand, size = 16 }: { brand: string; size?: number }) {
  const b = brands[brand]
  return b ? (
    <Themed light={b.light} dark={b.dark} size={size} className={'app-mark mark-' + brand} />
  ) : (
    <span aria-hidden className="app-mark" style={{ width: size, height: size }} data-missing={brand} />
  )
}
export function EntryMark({ p, size = 32 }: { p: Entry; size?: number }) {
  if (p.trend) return <RepoMark trend={p.trend} size={size} />
  if (p.original) return <CuratorAvatar size={size} />
  // Identify the renderer separately from creator attribution.
  if (p.benchmark) return p.benchmark.engine.startsWith('Three.js')
    ? <BrandMark brand="threejs" size={size} />
    : null
  return <Avatar person={p.creator} size={size} />
}
// Where a person works, per their profile. Teams already show their own logo.
export function Affiliation({ person, named = false }: { person: Creator; named?: boolean }) {
  const key = person.tier === 'lab' ? undefined : affiliations[person.account]?.brand
  const brand = key && brands[key]
  return brand ? (
    <span className={'affiliation' + (named ? ' named' : '')} title={'Works at ' + brand.name}>
      <BrandMark brand={key} size={named ? 14 : 12} />
      <span className="sr-only">Works at </span>
      <span className={named ? '' : 'sr-only'}>{brand.name}</span>
    </span>
  ) : null
}
export function CopyButton({
  text,
  label = 'Copy text',
  className = 'btn primary',
  icon = false,
}: {
  text: string
  label?: string
  className?: string
  icon?: boolean
}) {
  const [done, set] = useState(false)
  const { toast } = useDesk()
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      set(true)
      setTimeout(() => set(false), 1550)
    } catch {
      toast('Clipboard unavailable. Check browser permissions.')
    }
  }
  return (
    <button title={label} aria-label={label} className={className} onClick={copy}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={String(done)}
          className="inline-flex"
          initial={{ scale: 0.55, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          {done ? <Check /> : <Copy />}
        </motion.span>
      </AnimatePresence>
      {!icon && <span>{done ? 'Copied' : label}</span>}
    </button>
  )
}
export function StackButton({ p }: { p: Entry }) {
  const { add, stack, show } = useDesk()
  const inStack = stack.ids.includes(p.id)
  return (
    <button className="btn" onClick={() => (inStack ? show({ kind: 'stack' }) : add([p.id]))}>
      {inStack ? <Layers /> : <Plus />}
      {inStack ? 'In stack' : 'Stack'}
    </button>
  )
}
export function SaveButton({ p }: { p: Entry }) {
  const { saved, save } = useDesk()
  const active = saved.includes(p.id)
  return (
    <IconButton label={active ? 'Unsave' : 'Save'} active={active} onClick={() => save(p.id)}>
      <Bookmark fill={active ? 'currentColor' : 'none'} />
    </IconButton>
  )
}
export function Tabs({
  labels,
  active,
  onChange,
  name,
  variant = '',
}: {
  labels: readonly string[]
  active: string
  onChange: (v: string) => void
  name: string
  variant?: string
}) {
  const id = useId()
  return (
    <div className={'tabs ' + variant} role="group" aria-label={name}>
      {labels.map((label) => (
        <button key={label} aria-pressed={label === active} onClick={() => onChange(label)}>
          {label === active && <motion.i className="slider" layoutId={id} />}
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}

const repeat = (n: number, draw: (t: number, i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => draw(i / n, i))
const { PI, sin, cos, exp } = Math
const tau = 2 * PI
// Parametric copperplate illustrations, with one family for each cover finish.
export const Print = memo(function Print({ kind = 0 }: { kind?: number }) {
  return (
    <svg
      aria-hidden
      className={'print print-' + kind}
      viewBox="-200 -163 400 326"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
    >
      {kind === 0 &&
        repeat(82, (t, i) => (
          <ellipse
            key={i}
            rx="110"
            ry="45"
            transform={`rotate(${t * 360}) translate(57 0) rotate(${38 + 28 * sin(t * tau * 3)})`}
          />
        ))}
      {kind === 1 &&
        repeat(64, (t, i) => {
          const v = t * 4.8 - 2.4
          const points = Array.from({ length: 111 }, (_, j) => {
            const u = j * 0.062 - 3.4
            return [
              (u * 70 + v * 29).toFixed(1),
              (
                v * 35 -
                92 * cos(u * 1.3 + v * 0.85) * exp(-0.14 * (u * u + v * v)) -
                19 * sin(2 * u) +
                15
              ).toFixed(1),
            ]
          })
          return <polyline key={i} points={points.join(' ')} />
        })}
      {kind === 2 &&
        repeat(74, (t, i) => (
          <ellipse
            key={i}
            rx="96"
            ry="48"
            transform={`translate(${72 * cos(4.9 * t + 1)} ${235 * t - 115}) rotate(${211 * t - 40})`}
          />
        ))}
      {kind === 3 &&
        repeat(65, (t, i) => (
          <rect
            key={i}
            x="-86"
            y="-86"
            width="172"
            height="172"
            rx="3"
            transform={`translate(${125 * t - 62} ${47 - 94 * t}) rotate(${126 * t})`}
          />
        ))}
      {kind === 4 &&
        repeat(65, (t, i) => (
          <ellipse
            key={i}
            rx="152"
            ry={80 + 34 * cos(t * tau * 2)}
            transform={`rotate(${t * 180}) translate(0 ${25 * sin(t * tau * 3)})`}
          />
        ))}
    </svg>
  )
})
