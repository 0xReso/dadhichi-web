import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUpRight, Check, ChevronDown, CircleDashed, Download, RotateCw, X } from 'lucide-react'
import { get, itemUrl, pad } from './data'
import { Ink } from './Ink'
import { Engraving } from './Landing'
import { Avatar, CopyButton } from './ui'
import { buildCheck, buildPlan, buildRecord, buildSkill, matrix, projectKinds, ready, skillName, type Change } from './verify-check'
import './verify.css'

type Status = 'passed' | 'failed' | 'pending'
function Mark({ status }: { status: Status }) {
  const Icon = { passed: Check, failed: X, pending: CircleDashed }[status]
  return <span className={'mark-status ' + status}><Icon aria-hidden="true" />{status}</span>
}

const themes = [['Light', 'light'], ['Sepia', 'sepia'], ['Dark', 'dark']] as const
type Theme = (typeof themes)[number][0]
type Run = { from: Theme; to: Theme; read?: Theme }

// A settings page whose Save button confirms a value without storing it.
function Trial() {
  const id = useId()
  const [stored, store] = useState<Theme>('Light')
  const [value, choose] = useState<Theme>('Light')
  const [run, record] = useState<Run>()
  const [said, say] = useState('')
  const [fixed, fix] = useState(false)
  const [loading, load] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  function save() {
    if (value === stored) return say(said || 'Choose another theme first')
    record({ from: stored, to: value })
    if (fixed) store(value)
    say('Saved')
  }
  function reload() {
    if (loading) return
    load(true)
    say('')
    timer.current = window.setTimeout(() => {
      choose(stored)
      if (run) record({ ...run, read: stored })
      load(false)
    }, 620)
  }
  function restart(working: boolean) {
    clearTimeout(timer.current)
    load(false)
    fix(working)
    store('Light')
    choose('Light')
    record(undefined)
    say('')
    document.getElementById(id + 'Light')?.focus()
  }

  const kept = run?.read === run?.to
  const persisted: Status = !run?.read ? 'pending' : kept ? 'passed' : 'failed'
  const rows: [string, string, Status][] = [
    ['Starting value', run ? 'Read ' + run.from : 'Not recorded yet', run ? 'passed' : 'pending'],
    ['Save confirms', run ? 'Chose ' + run.to + ', saw “Saved”' : 'Not run yet', run ? 'passed' : 'pending'],
    ['Value after reload', run?.read ? `Expected ${run.to}, read ${run.read}` : 'Not run yet', persisted],
    ['A failed save', 'Not run in this example', 'pending'],
  ]
  return (
    <section className="trial" aria-label="Simulation: a save that does not last">
      <div className="trial-plate">
        <Engraving index={3} />
        <span>Simulation</span>
        {fixed && <span>Save fixed</span>}
      </div>
      <div className="sim" data-theme={themes.find(([name]) => name === value)![1]} aria-busy={loading}>
        <div className="sim-bar">
          <button onClick={reload} aria-label="Reload the simulated page" className={loading ? 'turning' : ''}>
            <RotateCw /> Reload
          </button>
          <span>Example app / Settings</span>
          {loading && <i />}
        </div>
        <div className="sim-page" style={{ visibility: loading ? 'hidden' : undefined }}>
          <fieldset>
            <legend>Theme</legend>
            <div className="sim-themes">
              {themes.map(([name, theme]) => (
                <label key={name}>
                  <input type="radio" id={id + name} name={id} checked={value === name}
                    onChange={() => { choose(name); say('') }} />
                  <span className="sim-swatch" data-theme={theme} aria-hidden="true"><i /><i /><i /></span>
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="sim-save">
            <button onClick={save}>Save</button>
            <span role="status">{said === 'Saved' && <Check />}{said}</span>
          </div>
        </div>
      </div>
      <div className="trial-result">
        <div className="trial-says" role="status">
          {!run ? (
            <><h2>{value === 'Light' ? 'Choose another theme.' : 'Now save it.'}</h2>
              <p>Then find out whether this page keeps it.</p></>
          ) : !run.read ? (
            <><h2>It says Saved.</h2><p>Reload the page to see what it kept.</p></>
          ) : kept ? (
            <><h2>You saved {run.to}. It stayed {run.read}.</h2>
              <p>The message was the same both times. Reloading showed the difference.</p></>
          ) : (
            <><h2>You saved {run.to}. It came back <Ink key={run.to}>{run.read + '.'}</Ink></h2>
              <p>The page showed “Saved” without storing the value.</p></>
          )}
        </div>
        <ul className="ledger" aria-label="Evidence so far">
          {rows.map(([name, seen, status]) => (
            <li key={name}><b>{name}</b><span>{seen}</span><Mark key={status} status={status} /></li>
          ))}
        </ul>
        <div className="trial-next">
          {run?.read
            ? <button className="btn outline-btn" onClick={() => restart(!fixed)}>
                {fixed ? 'Start again with the broken save' : 'Try it with the save fixed'}
              </button>
            : <small>This page is simulated. Nothing is saved or sent.</small>}
        </div>
      </div>
    </section>
  )
}

const approaches = [
  ['kieranklaassen-browser-journeys', 'kieranklaassen', 'A change spans several steps',
    'Draw the whole journey first, then choose what to test in the browser.'],
  ['badlogicgames-pick-element', 'badlogicgames', 'Two controls share a name',
    'Point at the exact one and keep its selector. This needs Pi’s browser-tools skill.'],
  ['poteto-statechart-flows', 'poteto', 'The bug depends on timing',
    'Model the states behind retries, cancellation or a reconnect, then chart the user’s route through them.'],
  ['simonw-showboat-and-tdd', 'simonw', 'Someone else needs to see the proof',
    'Have the agent build a demo document that shows the feature working.'],
] as const

const blank: Change = { change: '', outcome: '', kind: '', run: '' }
const example: Change = {
  change: 'The settings page now saves the theme.',
  outcome: 'Choose Dark, save it, reload the page and still see Dark.',
  kind: 'Web app',
  run: 'npm run dev',
}
// Survives a visit to a credited workflow. A reload clears it, and nothing is stored.
let kept = blank

function FileText({ label, children }: { label: string; children: string }) {
  return <pre tabIndex={0} role="region" aria-label={label}>{children}</pre>
}
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <article className="keep-panel"><h3>{title}</h3>{children}</article>
}

export function Verify() {
  const [change, set] = useState(kept)
  const first = useRef<HTMLTextAreaElement>(null)
  const isReady = ready(change)
  const check = isReady ? buildCheck(change) : ''
  const skill = buildSkill(change)
  function update(next: Partial<Change>) {
    kept = { ...change, ...next }
    set(kept)
  }
  function toForm() {
    first.current?.focus({ preventScroll: true })
    document.getElementById('verify-own')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  function downloadSkill() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([skill], { type: 'text/markdown' }))
    link.download = 'SKILL.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <main className="pages verify">
      <div className="verify-top">
        <div className="verify-intro">
          <div className="chapter"><i />Verify a change</div>
          <h1>Your agent says it’s done. <em>What did it prove?</em></h1>
          <p>Choose a theme on this settings page, save it and reload. Then write a check for a change of your own.</p>
          <button className="verify-go" onClick={toForm}>Check your own change <ArrowDown /></button>
        </div>
        <Trial />
      </div>

      <section className="verify-own" id="verify-own" aria-labelledby="own-title">
        <div className="verify-form">
          <h2 id="own-title">Check your own change</h2>
          <p>Describe it once. You get a check to paste into your coding agent.</p>
          <label>
            What changed?
            <textarea ref={first} rows={3} required value={change.change} autoComplete="off"
              placeholder={example.change} onChange={e => update({ change: e.target.value })} />
          </label>
          <label>
            What should someone be able to do now?
            <textarea rows={3} required value={change.outcome} autoComplete="off"
              placeholder={example.outcome} onChange={e => update({ outcome: e.target.value })} />
          </label>
          <label>
            <span>Project type <small>Optional</small></span>
            <div className="verify-select">
              <select value={change.kind} onChange={e => update({ kind: e.target.value })}>
                <option value="">Let the agent find out</option>
                {projectKinds.map(kind => <option key={kind}>{kind}</option>)}
              </select>
              <ChevronDown aria-hidden="true" />
            </div>
          </label>
          <label>
            <span>How do you run it locally? <small>Optional</small></span>
            <input value={change.run} autoComplete="off" autoCapitalize="off" spellCheck={false}
              placeholder={example.run} onChange={e => update({ run: e.target.value })} />
          </label>
          <div className="verify-fill">
            {change === blank || !Object.values(change).some(Boolean)
              ? <button className="btn outline-btn" onClick={() => update(example)}>Use the settings example</button>
              : <button className="btn outline-btn" onClick={() => { update(blank); first.current?.focus() }}>Clear the form</button>}
          </div>
          <small>Your text stays in this tab until you copy it. Reloading clears it.</small>
        </div>

        <div className="verify-output">
          <div className="verify-ready">
            <p role="status">{isReady
              ? 'Your check is ready.'
              : 'Fill in the first two boxes to finish your check.'}</p>
            {isReady && <>
              <CopyButton key={check} text={check} label="Copy for your coding agent" />
              <p>Open the project that contains your change. Paste the check into one of these tools and send it.</p>
              <ul className="verify-paste">
                <li><b>Claude Code</b> · Use the Claude Code prompt in your project directory.</li>
                <li><b>Codex</b> · Start a task in the workspace with your changes.</li>
                <li><b>Cursor</b> · Open Agent chat in the project window.</li>
              </ul>
              <details>
                <summary>Using chat without project access?</summary>
                <p>Paste this request into chat for a manual test plan. Every case stays pending.</p>
                <CopyButton key={check} text={buildPlan(change)} label="Copy plan request" className="btn outline-btn" />
              </details>
            </>}
          </div>
          <h3>Cases stay pending until you run them</h3>
          <ol className="cases">
            {matrix(change).map((c, i) => (
              <li key={i}>
                <header><span>{pad(i + 1)}</span><b>{c.name}</b><Mark status="pending" /></header>
                <dl>
                  <div><dt>Start</dt><dd>{c.start}</dd></div>
                  <div><dt>Action</dt><dd>{c.action}</dd></div>
                  <div><dt>Evidence</dt><dd>{c.evidence}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
          {isReady && (
            <details>
              <summary>Read the full check</summary>
              <FileText label="Full check">{check}</FileText>
            </details>
          )}
        </div>
      </section>

      <section aria-labelledby="keep-title">
        <h2 id="keep-title">Keep it for next time</h2>
        <div className="keep">
          <Panel title="A skill for your project">
            <p>Save this file as <code>.claude/skills/{skillName}/SKILL.md</code>, or in the skills folder your agent reads. It includes your project type and run command, and leaves this change out.</p>
            <FileText label="Skill file">{skill}</FileText>
            <div className="keep-actions">
              <button className="btn primary" onClick={downloadSkill}><Download />Download SKILL.md</button>
              <CopyButton text={skill} label="Copy the skill" className="btn outline-btn" />
            </div>
          </Panel>
          <Panel title="A record for the pull request">
            <p>Paste this into the description, then replace each “Not run yet” with what was observed.</p>
            {isReady ? <>
              <FileText label="Result record">{buildRecord(change)}</FileText>
              <div className="keep-actions"><CopyButton text={buildRecord(change)} label="Copy the record" /></div>
            </> : (
              <div className="keep-empty">
                <p>The record starts with your change and its outcome.</p>
                <button className="btn outline-btn" onClick={toForm}>Describe your change</button>
              </div>
            )}
          </Panel>
        </div>
      </section>

      <section className="verify-credits" aria-labelledby="credits-title">
        <div>
          <h2 id="credits-title">Four approaches behind it</h2>
          <p>This check is a Dadhichi adaptation. It combines ideas these people published. They didn’t write or review it, and the settings page is an example we invented.</p>
          <p>We haven’t tested whether it finds more bugs than simply asking an agent to verify its work. What it does is ask for evidence you can read.</p>
        </div>
        <ul>
          {approaches.map(([id, account, when, how]) => {
            const p = get(id)
            // Data owns the portrait. An entry that leaves the library leaves this list too.
            if (!p?.creator || p.creator.account !== account) return null
            return (
              <li key={id}>
                <a href={itemUrl(p)}>
                  <Avatar person={p.creator} size={64} />
                  <div>
                    <b>{when}</b>
                    <p>{how}</p>
                    <small>{p.author} · {p.title}</small>
                  </div>
                  <ArrowUpRight />
                </a>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}
