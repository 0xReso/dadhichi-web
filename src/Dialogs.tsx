import { Launch } from './Launch'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, Reorder } from 'motion/react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronRight,
  Download,
  GripVertical,
  Search,
  Trash2,
} from 'lucide-react'
import { authors, data, excerpt, get, minutes, stacks } from './data'
import { everywhere, libraryList, searchLibrary, searchRows, warmSearch, type LibraryDoc } from './search'
import { stackEntries, useDesk, useKeys, useStored, type Modal, type Stack } from './state'
import type { Entry } from './types'
import { copyLabel, copyText } from './provenance'
import { Avatar, Close, CopyButton, EntryMark, IconButton, Print, StackButton } from './ui'
import { Signals } from './Analysis'
import {
  buildInstallScript,
  cursor,
  exportFiles,
  identify,
  incomplete,
  info,
  largeStack,
  skills,
  skillsZip,
  stackTokens,
  targets,
  type ExportFile,
} from './export'
import { withInfo } from './export-info'

warmSearch(data)

export function Dialogs() {
  const { modal } = useDesk()
  return <AnimatePresence>{modal && <Dialog key={modal.kind} modal={modal} />}</AnimatePresence>
}
const titles = {
  palette: 'Command palette',
  lab: 'X-Ray Lab',
  stack: 'Stack Studio',
  help: 'Keyboard shortcuts',
  peek: 'Quick Peek',
  import: 'Shared stack',
}
function Dialog({ modal }: { modal: Modal }) {
  const { show } = useDesk()
  const ref = useRef<HTMLDialogElement>(null)
  const close = () => show(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={titles[modal.kind]}
      className={'dialog ' + modal.kind}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <motion.div
        className={'sheet ' + (['peek', 'palette', 'stack'].includes(modal.kind) ? 'glass' : '')}
        initial={modal.kind === 'stack' ? { x: '100%' } : { opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
        exit={modal.kind === 'stack' ? { x: '100%' } : { opacity: 0, scale: 0.96, y: 18 }}
      >
        {modal.kind !== 'palette' && (
          <header className="sheet-head">
            <h2>{titles[modal.kind]}</h2>
            <Close onClick={close} />
          </header>
        )}
        {modal.kind === 'palette' ? (
          <Palette />
        ) : modal.kind === 'stack' ? (
          <StackDrawer />
        ) : modal.kind === 'peek' ? (
          <Peek p={modal.p} block={modal.block} />
        ) : modal.kind === 'lab' ? (
          <Lab imported={modal.text} />
        ) : modal.kind === 'import' ? (
          <Import next={modal.stack} />
        ) : (
          <Help />
        )}
      </motion.div>
    </dialog>
  )
}
function Peek({ p, block = 0 }: { p: Entry; block?: number }) {
  const section = p.blocks[block - 1]
  const text = section?.text ?? p.text
  const { read } = useDesk()
  useKeys((e) => {
    if (
      e.key === 'Enter' &&
      !document.activeElement?.matches('button:focus-visible:not([data-autofocus])')
    ) {
      e.preventDefault()
      read({ p, block })
    }
  })
  return (
    <div className="peek-body">
      <Print kind={0} />
      <span className="chapter">{p.regime}</span>
      <h1>{p.title}</h1>
      <div className="flex items-center gap-2">
        <EntryMark p={p} />
        <b>{p.author}</b>
        <small>{minutes(p)} read</small>
      </div>
      <small className="muted">{p.provenance.label}{p.provenance.licence.name && ' · ' + p.provenance.licence.name}</small>
      {p.caution && <p className="peek-caution">{p.caution}</p>}
      {section && <strong>{section.label}</strong>}
      <p>{section ? excerpt({...p, text, summary: undefined}) : excerpt(p)}</p>
      <Launch text={copyText(p, text)} />
      <div className="eyebrow">Structure found in the text</div>
      <div className="chips">
        {(p.xray.signals.length ? p.xray.signals : ['No strong signals']).slice(0, 5).map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
      <div className="flex gap-1 flex-wrap items-center">
        <CopyButton className="btn" label={section ? 'Copy this block' : copyLabel(p)} text={copyText(p, text)} />
        <StackButton p={p} />
        <button className="btn primary ml-auto" data-autofocus onClick={() => read({ p, block })}>
          <BookOpen />
          Read in Zen <kbd>↵</kbd>
        </button>
      </div>
    </div>
  )
}
function Palette() {
  const { show, toggleDark, dark, focus, read, location } = useDesk()
  const [q, type] = useState(''),
    [index, set] = useState(0)
  const list = useRef<HTMLDivElement>(null)
  const actions: [string, () => void][] = [
    ['Open Stack Studio', () => show({ kind: 'stack' })],
    ['Open X-Ray Lab', () => show({ kind: 'lab' })],
    [
      'Theme · ' + (dark ? 'Porcelain' : 'Obsidian'),
      () => {
        toggleDark()
        show(null)
      },
    ],
    [
      focus ? 'Exit Zen Focus' : 'Zen Focus',
      () => {
        if (focus) read(null)
        else {
          show(null)
          window.dispatchEvent(new Event('zen-open'))
        }
      },
    ],
    ['Keyboard shortcuts', () => show({ kind: 'help' })],
  ]
  function nav(url: string) {
    return () => {
      if (window.location.hash === url) window.dispatchEvent(new HashChangeEvent('hashchange'))
      else window.location.hash = url
    }
  }
  const commands: {title: string; kind: string; action: () => void; mark?: ReactNode}[] = [
    { title: 'Verify a change', kind: 'Page', action: nav('#/verify') },
    ...actions
      .filter(
        ([name]) =>
          !name.includes('Zen') ||
          focus ||
          !location.page ||
          !!document.querySelector('.reading-scroll,.arena-stage'),
      )
      .map(([title, action]) => ({ title, action, kind: 'Action' })),
    ...['Home', 'Creators', 'Library', 'Trending', 'Arena', 'Students', 'Brand Kit'].map((title, i) => ({
      title,
      kind: 'Page',
      action: nav('#/' + ['', 'library?view=creators', 'library', 'trending', 'arena', 'students', 'brand'][i]),
    })),
  ]
  const command = (doc: LibraryDoc, section?: number) => {
    const p = get(doc.id)
    const title =
      doc.kind === 'Creator'
        ? doc.names!.at(-1)!
        : p && doc.creator
          ? [p.title, p.artifactLabel, p.author].filter(Boolean).join(' · ')
          : doc.title
    const block = section && p?.blocks[section - 1]
    const creator = doc.kind === 'Creator' && authors.get(doc.id)
    const mark = creator ? <Avatar person={creator} size={24} /> : p ? <EntryMark p={p} size={24} /> : null
    return {
      title: block ? block.label + ' · ' + title : title,
      kind: doc.kind,
      action: nav(block ? doc.url + '&block=' + section : doc.url),
      mark,
    }
  }
  const results = q.trim() ? searchLibrary(data, q) : null
  const items = results
    ? [
        ...searchRows(commands, q, (c) => [c.title, c.kind]),
        ...everywhere(results).slice(0, 40).map((hit) => command(hit.doc, hit.section)),
      ]
    : [...commands, ...libraryList(data).map(doc => command(doc))]
  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])
  return (
    <>
      <div className="command-input">
        <Search />
        <input
          data-autofocus
          type="text"
          placeholder="Search the library…"
          aria-label="Search all"
          value={q}
          onChange={(e) => {
            type(e.target.value)
            set(0)
          }}
          onKeyDown={(e) => {
            if (!items.length) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              set((index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length)
            }
            if (e.key === 'Enter') {
              e.preventDefault()
              items[index]?.action()
            }
          }}
        />
        <button onClick={() => show(null)}>
          <kbd>Esc</kbd>
        </button>
      </div>
      <div className="commands" ref={list}>
        {items.map((r, i) => (
          <button key={i} onClick={r.action} onMouseMove={() => set(i)} aria-current={index === i}>
            {r.mark}
            <span className="truncate">{r.title}</span>
            <small>{r.kind}</small>
            <ChevronRight />
          </button>
        ))}
        {results && !items.length && (
          <>
            <p className="muted px-4 py-3" role="status">
              {results.related ? 'No close match. Nearest entries:' : 'No close match. Common problems:'}
            </p>
            {results.suggestions.map(doc => command(doc)).map((r) => (
              <button key={r.kind + r.title} data-suggestion onClick={r.action}>
                {r.mark}
                <span className="truncate">{r.title}</span>
                <small>{r.kind}</small>
                <ChevronRight />
              </button>
            ))}
          </>
        )}
      </div>
    </>
  )
}
function Lab({ imported }: { imported?: string }) {
  const [saved, save] = useStored('xray.v7', { remember: false, draft: '' })
  const [text, edit] = useState(imported ?? saved.draft)
  return (
    <div className="lab-body">
      <div>
        <textarea
          value={text}
          data-autofocus
          aria-label="Prompt to inspect"
          placeholder="Paste a prompt to inspect its signals…"
          onChange={(e) => {
            edit(e.target.value)
            if (saved.remember && imported === undefined) save({ ...saved, draft: e.target.value })
          }}
        />
        {imported !== undefined ? (
          <small>Forge snapshot · Your saved draft is unchanged.</small>
        ) : (
          <label className="check">
            <input
              type="checkbox"
              checked={saved.remember}
              onChange={(e) => save({ remember: e.target.checked, draft: e.target.checked ? text : '' })}
            />{' '}
            Remember my draft on this device
          </label>
        )}
      </div>
      <Signals text={text} />
    </div>
  )
}
function Import({ next }: { next: Stack }) {
  const { stack, setStack, show, toast } = useDesk()
  return (
    <div className="grid gap-4">
      <p>
        {next.ids.length} prompts · {next.target}
      </p>
      <ol>
        {stackEntries(next).map((p) => (
          <li key={p.id}>{p.title}</li>
        ))}
      </ol>
      {!!Object.keys(next.custom).length && <small>Includes local Forge text. Review it before use.</small>}
      <button
        className="btn primary"
        onClick={() => {
          setStack(next)
          show(null)
          toast('Shared stack restored')
        }}
      >
        {stack.ids.length ? 'Replace my stack' : 'Load shared stack'}
      </button>
    </div>
  )
}
function download(file: string, blob: Blob) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function ExportNotes({ p, asSkill }: { p: ReturnType<typeof withInfo>; asSkill: boolean }) {
  const { caution, missing, upstream, pinned, status } = info(p)
  const entry = get(p.id)
  const licence = entry?.provenance.licence
  return (
    <>
      {entry && !entry.original && !entry.benchmark && licence && (
        <small className="block muted">
          {entry.provenance.label} · {licence.url ? (
            <a href={licence.url} className="underline" target="_blank" rel="noreferrer">
              {licence.name || 'Source'} license
            </a>
          ) : licence.name || 'License unverified'}
        </small>
      )}
      {caution && (
        <p className="text-[13px] mt-1">
          <strong>Caution:</strong> {caution.text}
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-[13px] mt-1 [overflow-wrap:anywhere]">
          <strong>Needs files not copied here:</strong> {missing.slice(0, 3).join(', ')}
          {missing.length > 3 && ` and ${missing.length - 3} more`}.{' '}
          <a className="underline inline-block py-3 -my-3" href={upstream} target="_blank" rel="noreferrer">
            Open the {pinned ? 'pinned ' : ''}source folder
          </a>
        </p>
      )}
      {asSkill && status === 'manual' && (
        <p className="muted text-[13px] mt-1">The source does not say when to use this skill. Ask for it by name.</p>
      )}
    </>
  )
}
function StackDrawer() {
  const { stack, setStack, add } = useDesk()
  const { ids, target, custom } = stack,
    items = stackEntries(stack).map(withInfo),
    identity = identify(ids, stacks)
  const [error, report] = useState('')
  const reorder = (ids: string[]) => setStack({ ...stack, ids })
  const move = (i: number, dir: number) => {
    const next = ids.slice()
    next.splice(i + dir, 0, ...next.splice(i, 1))
    reorder(next)
  }
  const tokens = stackTokens(items),
    asSkills = target === skills,
    left = asSkills ? incomplete(items) : []
  const url = new URLSearchParams({ stack: ids.join(','), t: target })
  if (Object.keys(custom).length) url.set('custom', JSON.stringify(custom))
  const shared = location.origin + location.pathname + '#' + url
  let script = '',
    issue = '',
    files: ExportFile[] = []
  try {
    if (ids.length) {
      files = exportFiles(items, target, identity)
      script = buildInstallScript(items, target, identity)
    }
  } catch (e) {
    issue = String(e)
  }
  function exportTarget() {
    try {
      if (asSkills) download('skills.zip', skillsZip(items))
      else
        download(
          target.split('/').pop()!,
          new Blob([files[0].text], { type: 'text/markdown' }),
        )
    } catch (e) {
      report(String(e))
    }
  }
  return (
    <div className="stack-body">
      <p className="muted">
        {ids.length} prompts · ≈ {tokens.toLocaleString()} tokens
      </p>
      <select
        aria-label="Load starter stack"
        value=""
        onChange={(e) => {
          const s = stacks.find((s) => s.id === e.target.value)
          if (s) add(s.promptIds, s.targetFile)
        }}
      >
        <option value="">Load a starter stack…</option>
        {stacks.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {!ids.length ? (
        <div className="empty">
          <Print kind={3} />
          <p>Add prompts with + Stack or choose a starter above.</p>
        </div>
      ) : (
        <>
          <Reorder.Group axis="y" values={ids} onReorder={reorder}>
            {items.map((p, i) => (
              <Reorder.Item key={p.id} value={p.id} className="stack-item">
                <GripVertical />
                <div className="min-w-0 grow">
                  <b className="line-clamp-2" title={p.title}>
                    {p.title}
                  </b>
                  <small className="flex items-center gap-1">
                    {get(p.id) && <EntryMark p={get(p.id)!} size={18} />}
                    {p.author}
                  </small>
                  <ExportNotes p={p} asSkill={asSkills} />
                </div>
                <IconButton disabled={!i} label="Move up" onClick={() => move(i, -1)}>
                  <ArrowUp />
                </IconButton>
                <IconButton disabled={i === ids.length - 1} label="Move down" onClick={() => move(i, 1)}>
                  <ArrowDown />
                </IconButton>
                <IconButton label="Remove" onClick={() => reorder(ids.filter((id) => id !== p.id))}>
                  <Trash2 />
                </IconButton>
              </Reorder.Item>
            ))}
          </Reorder.Group>
          <div className="eyebrow">Export target</div>
          <div className="targets">
            {targets.map((t) => (
              <button
                key={t}
                className="btn outline-btn"
                aria-pressed={t === target}
                onClick={() => setStack({ ...stack, target: t })}
              >
                {t === skills ? 'skills.zip' : t === cursor ? '.cursor/rules/' : t}
              </button>
            ))}
          </div>
          {!asSkills && tokens >= largeStack && (
            <p role="note" className="rounded-xl p-3 text-[13px] bg-[var(--tint)]">
              <b>Large always-on stack.</b> About {tokens.toLocaleString()} tokens would be read in every
              session. Choose skills.zip to load each prompt only when it is needed.
            </p>
          )}
          {left.length > 0 && (
            <p role="note" className="rounded-xl p-3 text-[13px] bg-[var(--tint)]">
              <b>Not in this download:</b> {left.map((p) => p.title).join(', ')}.{' '}
              {left.length === 1 ? 'It needs' : 'They need'} files that are only in the source repository. Use
              the source links above.
            </p>
          )}
          {issue || error ? (
            <p role="alert">{(issue || error).replace(/^Error: /, '')}</p>
          ) : (
            <>
              <div className="text-[13px]">
                <b>What changes</b>
                {asSkills ? (
                  <p className="muted">
                    Adds {files.length} skill {files.length === 1 ? 'folder' : 'folders'}:{' '}
                    {files.map((f) => f.file.split('/')[2]).join(', ')}. The installer stops if a different
                    version is already there, unless you add --force to replace it.
                  </p>
                ) : (
                  <p className="muted">
                    The installer adds “{identity.name}” to {target}. If this stack is already there, only its
                    own block is replaced. Other stacks and your own text stay as they are. The download is a
                    separate file. Saving it over your {target.split('/').pop()} would replace everything in it.
                  </p>
                )}
              </div>
              <button className="btn primary" onClick={exportTarget}>
                <Download />
                Download {target === skills ? 'skills.zip' : target.split('/').pop()}
              </button>
              <details>
                <summary>Install with Bash</summary>
                <p className="muted my-2">
                  Review before running in a trusted checkout. Linked paths are refused. Run bash install.sh
                  --dry-run first to see what would be added or replaced without changing anything.
                </p>
                <pre className="code-well">{script}</pre>
                <div className="flex flex-wrap gap-1 mt-2">
                  <CopyButton label="Copy install.sh" text={script} />
                  <IconButton
                    label="Download install.sh"
                    onClick={() => download('install.sh', new Blob([script]))}
                  >
                    <Download />
                  </IconButton>
                </div>
              </details>
            </>
          )}
          {Object.keys(custom).length > 0 && <small>The link will include your local Forge text.</small>}
          <CopyButton label="Copy Stack Link" text={shared} className="btn outline-btn" />
        </>
      )}
    </div>
  )
}
function Help() {
  return (
    <dl>
      {[
        ['⌘ / Ctrl K', 'Search everything'],
        ['← →', 'Deal a card'],
        ['/', 'Filter the index'],
        ['J / K', 'Next or previous prompt'],
        ['Space', 'Quick Peek'],
        ['F', 'Toggle Zen Focus'],
        ['Esc', 'Close or return'],
        ['?', 'Keyboard shortcuts'],
      ].map(([key, label]) => (
        <div key={key} className="flex justify-between py-3">
          <dt>{label}</dt>
          <dd>
            <kbd>{key}</kbd>
          </dd>
        </div>
      ))}
    </dl>
  )
}
