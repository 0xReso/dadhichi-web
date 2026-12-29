import { ArrowUpRight, Check, Download, X } from 'lucide-react'
import { meta } from './data'
import { useDesk } from './state'
import { BrandMark } from './ui'
import visuals from './visuals.json'
import './brand.css'

const logoRules = [
  { ok: true, name: 'mark', title: 'Keep the colours', text: 'Keep the D in ink and the bookmark in red.' },
  { ok: false, name: 'stretch', title: 'Don’t stretch it', text: 'Scale width and height together.' },
  { ok: false, name: 'recolour', title: 'Don’t recolour it', text: 'For one colour, use the one-colour file.' },
  { ok: false, name: 'frame', title: 'Don’t draw a frame', text: 'Use the tile file if you need a shape behind it.' },
]

// The space each file needs before it arrives.
const fileSize = (id: string) =>
  id === 'og-card' ? { width: 1200, height: 630 } : id.startsWith('wordmark') ? { width: 268, height: 72 } : { width: 64, height: 64 }

const typefaces = [
  ['Manrope', 'Interface and headings'],
  ['Geist', 'Prompt reader'],
  ['Source Serif 4', 'Long reading'],
  ['JetBrains Mono', 'Code'],
] as const

export function Brand() {
  const { toast, dark } = useDesk()
  const mode = dark ? 'dark' : 'light'
  const kit = meta.brandKit
  async function copy(hex: string) {
    try {
      await navigator.clipboard.writeText(hex)
      toast(hex + ' copied')
    } catch {
      toast('Clipboard unavailable')
    }
  }
  return (
    <main className="pages brand">
      <div className="chapter">Dadhichi / Brand Kit</div>
      <h1>Relay D</h1>
      <p className="brand-lede">
        A red bookmark runs diagonally through the D. It traces the path of a workflow from the person who shared it
        to the next person who puts it to work.
      </p>
      <div className="assets">
        {kit.assets.map((a) => (
          <a key={a.id} href={a.path + '?v=relay-d'} download data-theme={a.surface} data-asset={a.id}>
            <img src={a.path + '?v=relay-d'} alt={a.label} {...fileSize(a.id)} />
            <div>
              {a.label} <Download />
            </div>
          </a>
        ))}
      </div>
      <h2>Using the logo</h2>
      <div className="brand-use brand-guide">
        <figure>
          <div className="brand-space">
            <img src={`brand/dadhichi-wordmark-${mode}.svg?v=relay-d`} width="268" height="72" alt="Dadhichi logo inside its clear space" />
          </div>
          <figcaption>
            <b>Clear space</b>
            Leave a quarter of the mark’s height on every side. The wordmark includes this space.
          </figcaption>
        </figure>
        <figure>
          <div className="brand-sizes">
            {[16, 20, 24, 32, 64].map((size) => (
              <span key={size}>
                <img
                  src={`brand/dadhichi-mark-${size > 24 ? 'plain' : 'small'}-${mode}.svg?v=relay-d`}
                  width={size}
                  height={size}
                  style={{ width: size, height: size }}
                  alt=""
                />
                {size}
              </span>
            ))}
          </div>
          <figcaption>
            <b>Minimum sizes</b>
            From 16 to 24px, use the small-size mark. Its diagonal gaps are wider. Above 24px, use the full mark. Keep
            the logo with the name at least 100px wide.
          </figcaption>
        </figure>
      </div>
      <div className="brand-use brand-rules">
        {logoRules.map(({ ok, name, title, text }) => (
          <figure key={name} className={ok ? 'yes' : 'no'}>
            <div className="art">
              <img className={name} src={`brand/dadhichi-mark-plain-${mode}.svg?v=relay-d`} width="64" height="64" alt="" />
            </div>
            <figcaption>
              <b>
                {ok ? <Check /> : <X />}
                {title}
              </b>
              {text}
            </figcaption>
          </figure>
        ))}
      </div>
      <h2>More files</h2>
      <div className="brand-files">
        {kit.files.map((file) => (
          <a key={file.id} href={file.path + '?v=relay-d'} download>
            {file.label} <small>{file.size}</small>
            <Download />
          </a>
        ))}
      </div>
      {Object.entries(kit.modes).map(([theme, swatches]) => (
        <section key={theme}>
          <h2>{theme === 'light' ? 'Porcelain Ink' : 'Obsidian'}</h2>
          <div className="swatches">
            {swatches.map((s) => (
              <button key={s.hex} onClick={() => copy(s.hex)}>
                <span style={{ background: s.hex }} />
                {s.role}
                <small>{s.hex}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <h2>Typography</h2>
      {typefaces.map(([font, role]) => (
        <div key={font} style={{ fontFamily: `'${font}'` }} className="specimen">
          <small>
            {font} · {role}
          </small>
          The craft of a good prompt.
        </div>
      ))}
      <section aria-labelledby="mark-sources">
        <h2 id="mark-sources">Product marks</h2>
        <p className="brand-lede">
          These marks identify the tools and teams in the library. Each link opens the owner’s artwork or source.
        </p>
        <div className="mark-sources">
          {Object.entries(visuals.brands).sort(([, a], [, b]) => a.name.localeCompare(b.name)).map(([key, brand]) => (
            <a key={key} href={brand.source} target="_blank" rel="noopener noreferrer" data-brand={key}>
              <BrandMark brand={key} size={22} />
              {brand.name}
              <ArrowUpRight size={15} aria-hidden />
            </a>
          ))}
        </div>
        <a href="licenses/brand-marks.txt" className="mark-notices" target="_blank" rel="noopener noreferrer">
          Sources and usage notes <ArrowUpRight size={15} aria-hidden />
        </a>
      </section>
    </main>
  )
}
