import { motion } from 'motion/react'
import { ArrowUpRight, Check, Download, Layers, X } from 'lucide-react'
import { meta, minutes, pad, resolve, route, students, studyItems } from './data'
import { useDesk } from './state'
import { EntryMark, BrandMark, Print } from './ui'
import visuals from './visuals.json'
import './brand.css'

export function Students() {
  const {
    location: { query },
    read,
    add,
  } = useDesk()
  const { tracks, hero, antiCheatRules } = students
  const selected = tracks.find((t) => t.id === query.get('track')) || tracks[0]
  return (
    <main className="pages student-page">
      <div className="page-intro">
        <div>
          <div className="chapter">
            <i />
            Student Hub · {tracks.length} tracks · {studyItems.length} prompts
          </div>
          <h1>{hero.title}</h1>
          <p>{hero.subtitle}</p>
        </div>
        <Print kind={3} />
      </div>
      <div className="study-layout">
        <nav>
          {tracks.map((t, i) => (
            <button
              key={t.id}
              onClick={() => route('students', { track: t.id })}
              aria-current={t === selected}
            >
              <span>{pad(i + 1)}</span>
              <div>
                <b>{t.name}</b>
                <small>{t.promptIds.length} prompts</small>
              </div>
              <ArrowUpRight />
            </button>
          ))}
        </nav>
        <motion.section
          className="study"
          key={selected.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="eyebrow accent">{selected.accentTag}</div>
          <h2>{selected.tagline}</h2>
          <div className="steps">
            {selected.recommendedWorkflow.map((s, i) => (
              <div key={s}>
                <b>{pad(i + 1)}</b>
                <p>{s.replace(/^\d+\. /, '')}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <h3>Track prompts</h3>
            <button className="btn primary" onClick={() => add(selected.promptIds, undefined, true)}>
              <Layers />
              Load Track into My Stack
            </button>
          </div>
          <div className="collection-rows">
            {resolve(selected.promptIds).map((p) => (
              <button key={p.id} onClick={() => read({ p, track: selected })}>
                <EntryMark p={p} />
                <div>
                  <b>{p.title}</b>
                  <small>
                    {p.author} · {minutes(p)}
                  </small>
                </div>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </motion.section>
      </div>
      <h2>Four learning principles</h2>
      <div className="principles">
        {antiCheatRules.map((rule, i) => (
          <div key={rule}>
            <span className="eyebrow accent">{pad(i + 1)}</span>
            <p>{rule}</p>
          </div>
        ))}
      </div>
    </main>
  )
}

const logoRules = [
  { ok: true, name: 'mark', title: 'Keep the colours', text: 'Keep the D in ink and the bookmark in red.' },
  { ok: false, name: 'stretch', title: 'Don’t stretch it', text: 'Scale width and height together.' },
  { ok: false, name: 'recolour', title: 'Don’t recolour it', text: 'For one colour, use the one-colour file.' },
  { ok: false, name: 'frame', title: 'Don’t draw a frame', text: 'Use the tile file if you need a shape behind it.' },
]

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
            <img src={a.path + '?v=relay-d'} alt={a.label} />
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
            <img src={`brand/dadhichi-wordmark-${mode}.svg?v=relay-d`} alt="Dadhichi logo inside its clear space" />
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
              <img className={name} src={`brand/dadhichi-mark-plain-${mode}.svg?v=relay-d`} alt="" />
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
      {['Newsreader', 'Source Serif 4', 'Inter', 'JetBrains Mono'].map((font) => (
        <div key={font} style={{ fontFamily: `'${font}'` }} className="specimen">
          <small>{font}</small>The craft of a good prompt.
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
