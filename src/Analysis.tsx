import { Launch } from './Launch'
import { useMemo, useSyncExternalStore } from 'react'
import type { Drafts } from './drafts'
import { motion } from 'motion/react'
import { ArrowDownRight, Check, Lightbulb } from 'lucide-react'
import { meta } from './data'
import { blanks } from './placeholders'
import { CopyButton } from './ui'
import { highlightRanges, scoreXray } from './xray'

const rules = meta.xray
const dimensions = [
  ['Validation', 'verification', 'adversarial'],
  ['Boundaries', 'constraints', 'scope'],
  ['Organization', 'procedure', 'structure'],
  ['Isolation', 'isolation', 'delegation'],
  ['Completion', 'output', 'stop'],
  ['Clarity', 'examples', 'rationale'],
  ['Judgment', 'ask', 'decision'],
]
export type Passage = ReturnType<typeof highlightRanges>[number]

export function Signals({
  text,
  revision = false,
  jump,
}: {
  text: string
  revision?: boolean
  jump?: (r: Passage) => void
}) {
  const score = useMemo(() => scoreXray(text, rules, revision), [text, revision])
  const ranges = useMemo(() => highlightRanges(text, rules, score), [text, score])
  const fixes = [...rules.lints, ...rules.metricLints].filter((s) => score.lintIds.includes(s.id))
  return (
    <div className="signals">
      <div className="signal-head">
        <div>
          <span className="eyebrow">Structure score</span>
          <h2>
            {score.oilScore}
            <small> / 100</small>
          </h2>
        </div>
        <div className="text-right">
          <b>{score.tokens.toLocaleString()} tokens</b>
          <small className="block">{score.contextPct200k}% of 200k</small>
        </div>
      </div>
      <p className="score-scope">
        Counts wording patterns such as checks, limits and examples. It does not measure how well the prompt works.
      </p>
      {dimensions.map(([name, ...ids]) => {
        const matched = rules.signals.filter((x) => ids.includes(x.id) && score.signalIds.includes(x.id))
        return (
          <div key={name} className="dimension">
            <b>{name}</b>
            <div className="meter">
              <motion.i initial={{ width: 0 }} animate={{ width: matched.length * 50 + '%' }} />
            </div>
            <div>
              {matched.map((s) => {
                const hit = ranges.find((r) => r.id === s.id)
                return (
                  <button
                    key={s.id}
                    title={s.hint}
                    disabled={!hit || !jump}
                    onClick={() => hit && jump?.(hit)}
                  >
                    {s.label}
                    {hit && jump ? <ArrowDownRight /> : <Check />}
                  </button>
                )
              })}
              {!matched.length && <small>No signal</small>}
            </div>
          </div>
        )
      })}
      {revision && <p className="muted mt-3">Includes the tracked revision signal.</p>}
      <div className="fixes">
        <h3>What to refine</h3>
        {(fixes.length
          ? fixes
          : rules.signals.filter((s) => !score.signalIds.includes(s.id)).slice(0, 2)
        ).map((s) => (
          <p key={s.id}>
            <Lightbulb />
            <span>
              <b>{s.label}</b> · {s.hint}
            </span>
          </p>
        ))}
        {!fixes.length && score.signalIds.length >= 14 && (
          <p>All signal checks passed. Test on real examples.</p>
        )}
      </div>
      <details>
        <summary>How scoring works</summary>
        <small>
          {rules.method} The seven bars pair related signals. Each half represents one detected signal.
        </small>
      </details>
    </div>
  )
}

export function Customize({ text, preface = '', drafts, draftKey }: {
  text: string
  preface?: string
  drafts: Drafts
  draftKey: string
}) {
  const spans = useMemo(() => blanks(text), [text])
  const fields = [...new Set(spans.map((s) => s.name))]
  const draft = useSyncExternalStore(drafts.subscribe, () => drafts.get(draftKey))
  const values = draft?.values ?? {}
  const set = (next: Record<string, string>) => drafts.update(draftKey, { values: next })
  let result = preface,
    pos = 0
  for (const s of spans) {
    result += text.slice(pos, s.start) + (values[s.name] || s.raw)
    pos = s.end
  }
  result += text.slice(pos)
  return (
    <div className="fill">
      <h2>Customize this prompt</h2>
      {fields.map((name) => (
        <label key={name}>
          {name}
          <textarea
            rows={3}
            placeholder={spans.find((s) => s.name === name)?.raw}
            value={values[name] ?? ''}
            onChange={(e) => set({ ...values, [name]: e.target.value })}
          />
        </label>
      ))}
      <small>Empty fields keep their original text.</small>
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <b>Live preview</b>
        <CopyButton label="Copy customized prompt" text={result} />
      </div>
      <Launch text={result} edited />
      <pre className="code-well" data-filled>
        {result}
      </pre>
    </div>
  )
}
