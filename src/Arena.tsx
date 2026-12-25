import { useEffect, useRef, useState } from 'react'
import { Boxes, Expand, Maximize, Pause, Play, Plus, RotateCcw, Scan, Trash2 } from 'lucide-react'
import { arena, benchmarks, pad, route } from './data'
import { useDesk, useFocusAction, useKeys, useStored } from './state'
import { BrandMark, CopyButton, IconButton, StackButton, Tabs } from './ui'
import { gearScene } from './gears'
import type { Benchmark } from './types'

function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<ReturnType<typeof gearScene> | null>(null)
  const [paused, pause] = useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed, setSpeed] = useState(1),
    [wire, setWire] = useState(false),
    [explode, setExplode] = useState(false)
  const { dark } = useDesk()
  useEffect(() => {
    const controller = gearScene(canvas.current!, pause)
    scene.current = controller
    return () => controller.dispose()
  }, [])
  useEffect(() => scene.current?.update(speed, explode, wire), [speed, explode, wire, dark])
  return (
    <div className="stage">
      <div className="stage-id eyebrow">
        <span>{paused ? 'Paused' : 'Live'}</span> Example · Gear train
      </div>
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Example 3D gear train. Drag or use arrow keys to orbit. Space pauses."
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            scene.current?.orbit(e.movementX * 0.008, e.movementY * 0.008)
        }}
      />
      <span className="hint">Drag to orbit</span>
      <div className="stage-controls">
        <IconButton label={paused ? 'Play' : 'Pause'} onClick={() => scene.current?.pause(!paused)}>
          {paused ? <Play /> : <Pause />}
        </IconButton>
        <input
          aria-label="Speed"
          type="range"
          min={0.25}
          max={3}
          step={0.25}
          value={speed}
          onChange={(e) => setSpeed(+e.target.value)}
        />
        <small>{speed}×</small>
        <button className="btn ml-auto" aria-pressed={explode} onClick={() => setExplode(!explode)}>
          <Expand />
          Explode
        </button>
        <button className="btn" aria-pressed={wire} onClick={() => setWire(!wire)}>
          <Boxes />
          Wireframe
        </button>
        <IconButton
          label="Reset camera"
          onClick={() => {
            scene.current?.reset()
            setExplode(false)
            setSpeed(1)
            setWire(false)
          }}
        >
          <RotateCcw />
        </IconButton>
      </div>
    </div>
  )
}
const dimensions = ['Physics', 'Geometry', 'Framerate', 'Polish']
function Scorecard({ b }: { b: Benchmark }) {
  const [records, store] = useStored<Record<string, Record<string, number[]>>>('arenaScorecards', {})
  const [model, choose] = useState('Claude'),
    [custom, name] = useState('')
  const [scores, set] = useState([3, 3, 3, 3])
  const key = model === 'Custom' ? custom.trim() : model
  const matrix = records[b.id] || {}
  function select(v: string) {
    choose(v)
    set(Object.hasOwn(matrix, v) ? matrix[v] : [3, 3, 3, 3])
  }
  return (
    <section className="grading">
      <h2>Model scorecard</h2>
      <p>{b.title}</p>
      <div className="flex gap-2 flex-wrap">
        <select aria-label="Model" value={model} onChange={(e) => select(e.target.value)}>
          {['Claude', 'GPT', 'Gemini', 'Grok', 'Custom'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {model === 'Custom' && (
          <input
            aria-label="Model name"
            placeholder="Model name"
            value={custom}
            maxLength={80}
            onChange={(e) => name(e.target.value)}
          />
        )}
      </div>
      {dimensions.map((d, i) => (
        <div key={d} className="rating">
          <b>{d}</b>
          <Tabs
            labels={['1', '2', '3', '4', '5']}
            active={String(scores[i])}
            name={d}
            onChange={(v) => set(scores.map((n, j) => (i === j ? +v : n)))}
          />
        </div>
      ))}
      <button
        className="btn primary"
        disabled={!key}
        onClick={() => store({ ...records, [b.id]: { ...matrix, [key]: scores } })}
      >
        Save grade
      </button>
      {Object.keys(matrix).length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {['Model', ...dimensions, 'Total', ''].map((d) => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(matrix).map(([label, values]) => (
                <tr key={label}>
                  <td>{label}</td>
                  {values.map((n, i) => (
                    <td key={i}>{n}</td>
                  ))}
                  <td>{values.reduce((a, b) => a + b)}/20</td>
                  <td>
                    <IconButton
                      label="Delete grade"
                      onClick={() => {
                        const next = { ...matrix }
                        delete next[label]
                        store({ ...records, [b.id]: next })
                      }}
                    >
                      <Trash2 />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
const f = arena.forge
function Forge({ b }: { b: Benchmark }) {
  const { show, stack, setStack, toast } = useDesk()
  const [genre, g] = useState('parent'),
    [engine, e] = useState(b.engine.includes('WebGL') ? 'webgl2' : 'three')
  const [look, l] = useState(f.aesthetics[0].id),
    [difficulty, d] = useState(b.difficulty.toLowerCase())
  const [twist, t] = useState(''),
    [seed, s] = useState('42'),
    [checks, c] = useState<string[]>([])
  const parent = genre === 'parent' ? b : undefined
  const shader = genre === 'shader' || parent?.engine.includes('WebGL') || /glsl|webgl/i.test(twist)
  const invalid = !seed.trim()
    ? 'Enter a seed for repeatable runs.'
    : shader && ['canvas', 'svg'].includes(engine)
      ? 'Choose WebGL2 or remove the shader requirement.'
      : ''
  const subject = f.genres.find((o) => o.id === genre)
  const text = [
    'Custom 3D test · ' + (parent?.id || subject?.label),
    parent ? parent.prompt.split('\n\nReturn only one complete HTML document')[0] : subject?.coreSpec,
    'Initial state — seed ' +
      seed.trim() +
      '. Reset must reproduce the same state and clear all accumulated time.',
    twist.trim() && 'Custom twist — ' + twist.trim(),
    'Use the following rendering and styling requirements in place of any earlier engine or material directions.',
    f.engines.find((o) => o.id === engine)?.techSpec,
    f.aesthetics.find((o) => o.id === look)?.visualSpec,
    f.difficulties.find((o) => o.id === difficulty)?.constraintSpec,
    ...f.toggles.filter((o) => checks.includes(o.id)).map((o) => o.clause),
    'Provide keyboard and pointer interaction. Return one runnable HTML file.',
    'Acceptance — run for 30 seconds, resize, reset and repeat. Check for drift, broken controls and console errors.',
    ...(parent?.passChecklist || []),
    parent && 'Reject the result if any of these occur: ' + parent.whatBreaksOnWeakModels.join(' '),
  ]
    .filter(Boolean)
    .join('\n\n')
  function choice(
    label: string,
    options: { id: string; label: string }[],
    value: string,
    set: (v: string) => void,
  ) {
    return (
      <label>
        {label}
        <select value={value} onChange={(ev) => set(ev.target.value)}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    )
  }
  function add() {
    if (Object.values(stack.custom).includes(text)) return toast('This snapshot is already in your stack')
    const id = 'local-' + crypto.randomUUID()
    setStack({ ...stack, ids: [...stack.ids, id], custom: { ...stack.custom, [id]: text } })
    toast('Forge snapshot added')
  }
  return (
    <div className="forge">
      <h2>Custom Benchmark Forge</h2>
      <div className="choices">
        {choice('Subject', [{ id: 'parent', label: b.title }, ...f.genres], genre, g)}
        {choice('Engine', f.engines, engine, e)}
        {choice('Visual polish', f.aesthetics, look, l)}
        {choice('Difficulty', f.difficulties, difficulty, d)}
        <label>
          Physics, math or failure traps
          <input
            value={twist}
            maxLength={10000}
            placeholder="Add a custom challenge…"
            onChange={(ev) => t(ev.target.value)}
          />
        </label>
        <label>
          Seed
          <input value={seed} maxLength={64} onChange={(ev) => s(ev.target.value)} />
        </label>
      </div>
      <div className="forge-checks">
        {f.toggles.map((o) => (
          <label className="check" key={o.id}>
            <input
              type="checkbox"
              checked={checks.includes(o.id)}
              onChange={(ev) => c(ev.target.checked ? [...checks, o.id] : checks.filter((k) => k !== o.id))}
            />
            {o.label}
          </label>
        ))}
      </div>
      {invalid ? (
        <p role="alert">{invalid}</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={text} label="Copy" />
            <button className="btn" onClick={add}>
              <Plus />
              Stack
            </button>
            <button className="btn outline-btn" onClick={() => show({ kind: 'lab', text })}>
              <Scan />
              Inspect in X-Ray Lab
            </button>
          </div>
          <pre className="code-well">{text}</pre>
        </>
      )}
    </div>
  )
}
export function Arena() {
  const {
    location: { query },
    modal,
    focus,
    read,
  } = useDesk()
  const level = query.get('level') || 'All'
  const [tab, choose] = useState('Benchmarks')
  const list = benchmarks.filter((p) => level === 'All' || p.regime === level)
  const p = list.find((x) => x.id === query.get('id')) || list[0] || benchmarks[0]
  const b = p.benchmark!
  const stage = useRef<HTMLElement>(null)
  const launch = () => read({ p })
  useFocusAction(launch)
  useKeys((e) => {
    if (!modal && !focus && e.key.toLowerCase() === 'f') launch()
  })
  function switchTab(value: string) {
    choose(value)
    stage.current?.scrollTo(0, 0)
  }
  return (
    <main className="arena studio radar">
      <aside className="benchmarks">
        <div className="index-head">
          <h2>3D Stress-Test Arena</h2>
          <div className="radar-types">
            {['All', 'Standard', 'Frontier', 'Brutal'].map((v) => (
              <button key={v} aria-pressed={level === v} onClick={() => route('arena', { level: v })}>
                {v}{' '}
                <span>
                  {v === 'All' ? benchmarks.length : benchmarks.filter((x) => x.regime === v).length}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="bench-list">
          {list.map((x) => (
            <button
              className="index-row"
              key={x.id}
              aria-current={x.id === p.id}
              title={x.title}
              onClick={() => {
                route('arena', { level, id: x.id }, true)
                switchTab('Benchmarks')
                stage.current?.scrollIntoView({ block: 'start' })
              }}
            >
              <span className="row-no">{pad(benchmarks.indexOf(x) + 1)}</span>
              <div className="row-text">
                <b>{x.title}</b>
                <small>
                  {x.benchmark?.engine.startsWith('Three.js') && <span className="renderer-mark"><BrandMark brand="threejs" size={13} /></span>}
                  {x.benchmark?.engine.replace(/^Raw | \(.*$/g, '')} · {x.regime} · {x.benchmark?.category}
                </small>
              </div>
            </button>
          ))}
        </div>
      </aside>
      <section className="arena-stage" ref={stage}>
        <div className="arena-inner">
          <Tabs
            labels={['Benchmarks', 'Scorecard', 'Forge']}
            active={tab}
            name="Arena mode"
            onChange={switchTab}
          />
          {tab === 'Benchmarks' ? (
            <>
              <Stage />
              <p className="stage-note">Example scene. It isn’t a result for this benchmark.</p>
              <div className="chapter">
                {b.difficulty} / {b.category}
              </div>
              <h1>{b.title}</h1>
              <p>{b.tagline}</p>
              <div className="chips">
                {b.stressTests.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <CopyButton label="Copy Benchmark" text={p.text} />
                <StackButton p={p} />
                <button className="btn outline-btn" onClick={launch}>
                  <Maximize />
                  Zen Focus <kbd>F</kbd>
                </button>
              </div>
              <div className="criteria">
                {[
                  ['Acceptance criteria', b.passChecklist],
                  ['Failure cases', b.whatBreaksOnWeakModels],
                ].map(([label, items]) => (
                  <div key={String(label)}>
                    <h3>{label}</h3>
                    <ul>
                      {(items as string[]).map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <button className="btn primary" onClick={launch}>
                Read full benchmark
              </button>
            </>
          ) : tab === 'Scorecard' ? (
            <Scorecard key={p.id} b={b} />
          ) : (
            <Forge key={p.id} b={b} />
          )}
        </div>
      </section>
    </main>
  )
}
