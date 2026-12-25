// Skills, always-on rule files and the marker-based, symlink-rejecting installer.
import type { Source } from './types.ts'
export const skills = '.claude/skills/',
  cursor = '.cursor/rules/dadhichi.mdc'
export const targets = Object.freeze(['CLAUDE.md', 'AGENTS.md', cursor, skills])
// An always-on file is read in every session. Above this, say so before it is installed.
export const largeStack = 5000
export const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '') || 'dadhichi'

/** Built by tracker/export_meta.py for every library entry. Local text has none. */
export interface ExportInfo {
  status: 'complete' | 'manual' | 'upstream'
  name: string
  description: string
  descriptionFrom: string
  fields: Record<string, string>
  missing: string[]
  upstream: string
  pinned: boolean
  filesChecked: string
  caution: { risk: string; text: string } | null
  cautionReview: string
}
export type Item = Source & { export?: ExportInfo }

export const tokens = (text: string) =>
  Math.round((text.trim().split(/\s+/).length * 1.33 + text.length / 4) / 2)

export const stackTokens = (items: Item[]) => items.reduce((sum, p) => sum + tokens(p.text), 0)

/** Source frontmatter, so it is never nested inside ours. Mirrors tracker/companions.py. */
export function frontmatter(text: string): { fields: Record<string, string>; body: string } {
  const m = text.match(/^\ufeff?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
  const fields: Record<string, string> = {}
  if (!m) return { fields, body: text }
  let key = '',
    block = ''
  for (const line of m[1].split(/\r?\n/)) {
    const top = line.match(/^([A-Za-z][\w-]*):(?:\s+(.*)|\s*)$/)
    if (top) {
      key = top[1]
      const value = (top[2] ?? '').trim()
      block = /^[>|][+-]?$/.test(value) ? value : ''
      fields[key] = block ? '' : value
    } else if (key && (/^[ \t]/.test(line) || !line.trim()))
      fields[key] = (fields[key] + (block.startsWith('|') ? '\n' : ' ') + line.trim()).trim()
  }
  // A leading rule (---) followed by prose is not frontmatter.
  if (!Object.keys(fields).length) return { fields, body: text }
  for (const k in fields) {
    const v = fields[k]
    if (/^".*"$/s.test(v)) {
      try {
        fields[k] = JSON.parse(v)
      } catch {
        fields[k] = v.slice(1, -1)
      }
    } else if (/^'.*'$/s.test(v)) fields[k] = v.slice(1, -1).replaceAll("''", "'")
  }
  return { fields, body: text.slice(m[0].length) }
}
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()
const skillName = (name: string) =>
  name.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) ? name : slug(name)

function descriptionLine(value: string) {
  const text = oneLine(value)
  if (text.length <= 1024) return text
  const cut = text.slice(0, 1023).replace(/[\ud800-\udbff]$/, '')
  return cut.replace(/\s\S*$/, '') + '…'
}

// Fallback for local text without the tracker's upstream inventory.
function companionPaths(text: string) {
  const paths = new Set<string>()
  const links = /\]\(<?(?![a-z]+:|\/|#)([^)\s>#?]+[.]\w{1,5})(?=[)>?#\s])/gi
  const bundled = /(?<![\w/.-])(?:(?:<[^<>\n/]{1,40}>|\$\{?\w+\}?|[.])\/)?((?:scripts|references?|assets|templates|rules|sections)\/[\w./-]+[.]\w{1,5}|\.\.\/[\w.-]+\/SKILL\.md)\b/g
  for (const pattern of [links, bundled])
    for (const match of text.matchAll(pattern)) paths.add(match[1])
  return [...paths].sort()
}

export function info(p: Item): ExportInfo {
  if (p.export) {
    // A contradictory status must never make a known partial bundle installable.
    if (p.export.missing.length && p.export.status !== 'upstream') return { ...p.export, status: 'upstream' }
    return p.export
  }
  const { fields, body } = frontmatter(p.text)
  const description = descriptionLine(fields.description || p.summary || '')
  const missing = companionPaths(body)
  return {
    status: missing.length ? 'upstream' : description ? 'complete' : 'manual',
    name: fields.name ? skillName(fields.name) : '',
    description,
    descriptionFrom: fields.description ? 'entry' : description ? 'summary' : 'none',
    fields,
    missing,
    upstream: p.source,
    pinned: false,
    filesChecked: 'text',
    caution: null,
    cautionReview: '',
  }
}
/** Upstream-only entries: their text needs files that this library does not copy. */
export const incomplete = (items: Item[]) => items.filter((p) => info(p).status === 'upstream')
export const cautioned = (items: Item[]) => items.filter((p) => info(p).caution)

function notes(p: Item) {
  const { caution, missing, upstream } = info(p)
  const lines = []
  if (caution) lines.push('> **Caution, added by Dadhichi:** ' + caution.text)
  if (missing.length)
    lines.push(
      '> **Files not included, noted by Dadhichi:** ' +
        missing.map((f) => '`' + f + '`').join(', ') +
        '. Get them from ' +
        upstream,
    )
  return lines.length ? lines.join('\n>\n') + '\n\n' : ''
}
/** The text to copy or install, with its caution and missing files stated first. */
export const exportText = (p: Item) => notes(p) + frontmatter(p.text).body.trim()

function skill(p: Item, name: string) {
  const { description, fields, status } = info(p)
  const trigger = descriptionLine(description)
  const front: Record<string, unknown> = {
    name,
    description: trigger || descriptionLine(
      'Use only when the user asks for this skill by name. The source gives no trigger description. ' + p.title,
    ),
  }
  for (const key of ['license', 'compatibility']) if (fields[key]) front[key] = fields[key]
  const disabled = fields['disable-model-invocation']?.toLowerCase()
  if (!trigger || status === 'manual' || disabled === 'true') front['disable-model-invocation'] = true
  else if (disabled === 'false') front['disable-model-invocation'] = false
  const lines = Object.entries(front).map(([k, v]) => k + ': ' + JSON.stringify(v))
  lines.push('metadata:', '  author: ' + JSON.stringify(p.author), '  source: ' + JSON.stringify(p.source))
  return '---\n' + lines.join('\n') + '\n---\n\n' + exportText(p) + '\n'
}

export interface StackIdentity {
  key: string
  name: string
}
interface Starter {
  id: string
  name: string
  promptIds: string[]
}
/** A starter stack keeps its own key. Any other selection is keyed by what it contains, in any order. */
export function identify(ids: string[], starters: Starter[] = []): StackIdentity {
  const same = (a: string[]) => a.length === ids.length && a.every((id) => ids.includes(id))
  const starter = starters.find((s) => same(s.promptIds))
  if (starter) return { key: starter.id, name: starter.name }
  let a = 0x811c9dc5,
    b = 0x9e3779b9
  for (const ch of new TextEncoder().encode([...ids].sort().join('\n'))) {
    a = Math.imul(a ^ ch, 0x01000193) >>> 0
    b = Math.imul(b ^ ch, 0x5bd1e995) >>> 0
  }
  const hash = a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0').slice(0, 4)
  return { key: 'custom-' + hash, name: 'My stack' }
}
export interface ExportFile {
  file: string
  text: string
  key?: string
  name?: string
}
export function exportFiles(
  items: Item[],
  target: string,
  stack: StackIdentity = identify(items.map((p) => p.id)),
): ExportFile[] {
  if (!targets.includes(target)) throw Error('Invalid export target')
  if (!items.length) throw Error('Resolve unavailable items before exporting.')
  const { key, name } = stack
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key === 'dadhichi') throw Error('Invalid stack key')
  if (target === skills) {
    const whole = items.filter((p) => info(p).status !== 'upstream')
    if (!whole.length)
      throw Error('No complete skill in this stack. Each item needs files that are only in its source repository.')
    const used = new Set()
    return whole.map((p) => {
      const base = skillName(info(p).name || p.title)
      let unique = base,
        n = 1
      while (used.has(unique)) {
        const suffix = '-' + ++n
        unique = base.slice(0, 64 - suffix.length).replace(/-+$/, '') + suffix
      }
      used.add(unique)
      return { file: skills + unique + '/SKILL.md', text: skill(p, unique), name: p.title }
    })
  }
  const header =
    target === cursor
      ? '---\ndescription: ' + JSON.stringify('Dadhichi prompt stacks') + '\nalwaysApply: true\n---\n'
      : ''
  const body =
    '# Dadhichi · ' +
    oneLine(name) +
    '\n\n' +
    items
      .map(
        (p) =>
          `## ${p.title}\n> ${p.author} · ${p.dateLabel || ''} · ${p.source}\n\n` + exportText(p),
      )
      .join('\n\n')
  if (/\0|<!--\s*dadhichi:(start|end)/i.test(body)) {
    throw Error('Reserved installer marker or NUL in content')
  }
  return [
    {
      file: target,
      key,
      name,
      text: header + '<!-- dadhichi:start stack="' + key + '" -->\n' + body + '\n<!-- dadhichi:end -->\n',
    },
  ]
}
export function skillsZip(stack: Item[]) {
  const encoder = new TextEncoder(),
    files: BlobPart[] = [],
    directory: BlobPart[] = []
  const u16 = (n: number) => [n & 255, (n >>> 8) & 255]
  const u32 = (n: number) => [...u16(n), ...u16(n >>> 16)]
  let offset = 0,
    size = 0
  for (const { file, text } of exportFiles(stack, skills)) {
    const name = encoder.encode(file),
      bytes = encoder.encode(text)
    let crc = -1
    for (const byte of bytes) {
      crc ^= byte
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
    const fields = [
      ...u16(20),
      ...u16(0x800),
      ...u16(0),
      ...u16(0),
      ...u16(33),
      ...u32(~crc),
      ...u32(bytes.length),
      ...u32(bytes.length),
      ...u16(name.length),
      ...u16(0),
    ]
    const header = new Uint8Array([80, 75, 3, 4, ...fields, ...name])
    files.push(header, bytes)
    const record = new Uint8Array([
      80,
      75,
      1,
      2,
      ...u16(20),
      ...fields,
      ...Array(10).fill(0),
      ...u32(offset),
      ...name,
    ])
    directory.push(record)
    size += record.length
    offset += header.length + bytes.length
  }
  const end = new Uint8Array([
    80,
    75,
    5,
    6,
    ...u32(0),
    ...u16(directory.length),
    ...u16(directory.length),
    ...u32(size),
    ...u32(offset),
    ...u16(0),
  ])
  return new Blob([...files, ...directory, end], { type: 'application/zip' })
}

function heredoc(text: string) {
  if (text.includes('\0')) throw Error('NUL in installer input')
  let end = 'DADHICHI_EOF'
  while (text.includes(end)) end += '_'
  return `<<'${end}'\n${text}${text.endsWith('\n') ? '' : '\n'}${end}\n`
}

/**
 * The installer works out every result first, prints the plan, then writes.
 * Text outside our own block is copied byte for byte.
 */
export function buildInstallScript(
  items: Item[],
  target: string,
  stack: StackIdentity = identify(items.map((p) => p.id)),
) {
  const files = exportFiles(items, target, stack)
  const size = stackTokens(items)
  const about = `about ${size.toLocaleString('en-US')} tokens`
  const remarks: string[] = []
  if (target !== skills) {
    remarks.push(`This is always on: ${about} are read in every session.`)
    if (size >= largeStack)
      remarks.push('Warning: this is a large always-on stack. Skills load only when they are needed.')
  }
  const shown = target === skills ? items.filter((p) => info(p).status !== 'upstream') : items
  for (const p of cautioned(shown)) remarks.push(`Caution: ${oneLine(p.title)}. ${info(p).caution!.text}`)
  for (const p of incomplete(items))
    remarks.push(
      `${target === skills ? 'Not installed' : 'Files not included'}: ${oneLine(p.title)} needs ${info(p).missing.join(', ')}. Get it from ${info(p).upstream}`,
    )
  const start = `#!/usr/bin/env bash
# Review before running. Use only in a trusted, idle checkout.
# Add --dry-run to see the plan without changing anything.
(
set -euo pipefail
export LC_ALL=C
die(){ echo "Dadhichi: $*" >&2; exit 1; }
force='' dry=''
for arg in "$@"; do
  case "$arg" in
    --force) force=1 ;;
    --dry-run) dry=1 ;;
    '') ;;
    *) die "Unknown option $arg" ;;
  esac
done
work=$(mktemp -d "\${TMPDIR:-/tmp}/dadhichi.XXXXXX")
near=''
trap 'rm -rf "$work"; if [[ -n "$near" ]]; then rm -rf "$near"; fi' EXIT
check_path(){
  local file=$1 dir
  shift
  for dir in "$@"; do
    [[ ! -L "$dir" ]] || die "Linked directory $dir"
    [[ ! -e "$dir" || -d "$dir" ]] || die "$dir is not a directory"
  done
  [[ ! -L "$file" && ( ! -e "$file" || -f "$file" ) ]] || die "Unsafe destination $file"
}
put(){
  local id=$1 file=$2 dir
  shift 2
  check_path "$file" "$@"
  if [[ -e "$work/$id.old" ]]; then
    cmp -s "$work/$id.old" "$file" || die "$file changed while this was running"
    if cmp -s "$work/$id.new" "$file"; then return 0; fi
  else
    [[ ! -e "$file" ]] || die "$file changed while this was running"
  fi
  for dir in "$@"; do if [[ ! -d "$dir" ]]; then mkdir "$dir"; fi; done
  near=$(mktemp -d "$(dirname "$file")/.dadhichi.XXXXXX")
  if [[ -e "$file" ]]; then cp -p "$file" "$near/output"; fi
  cat "$work/$id.new" > "$near/output"
  mv -f "$near/output" "$file"
  rm -rf "$near"
  near=''
}
`
  const merge = String.raw`merge(){
  local id=$1 file=$2 key=$3 cursor=$4 last=1 has=0
  if [[ ! -s "$file" ]]; then
    if [[ -e "$file" ]]; then cp "$file" "$work/$id.old"; fi
    cat "$work/$id.block" > "$work/$id.new"
    echo "  + add stack \"$key\" to $file"
    return 0
  fi
  cp "$file" "$work/$id.old"
  tr -d '\000' < "$file" | cmp -s - "$file" || die "$file is not a text file"
  if [[ -n "$(tail -c 1 "$file")" ]]; then last=0; fi
  if grep -q "^<!-- dadhichi:start stack=\"$key\"" "$file"; then has=1; fi
  awk -v block="$work/$id.block" -v report="$work/$id.report" -v id="$key" -v cursor="$cursor" -v last="$last" -v has="$has" -v file="$file" '
    function fail(){bad=1;exit 1}
    function out(s){printf "%s%s",(started?"\n":""),s;started=1}
    function insert_block(  i){
      for(i=cursor?5:1;i<=n;i++) out(lines[i] cr)
      found=1
    }
    # Old versions gave every stack the key "dadhichi". Adopt that block only if it holds this same stack.
    function same_as_ours(  i,first){
      first=cursor?5:1
      if(held!=n-first+1 || hold[2]!="# Dadhichi") return 0
      for(i=3;i<=held;i++) if((":" hold[i])!=(":" lines[first+i-1])) return 0
      return 1
    }
    function release(  i){
      if(!has && !found && same_as_ours()){insert_block();print "  ~ update the older block that already holds this stack" > report}
      else {
        for(i=1;i<=held;i++) out(raw[i])
        print "  = keep an older Dadhichi block that does not say which stack it holds. Delete it yourself if this stack replaces it" > report
      }
      held=0
    }
    BEGIN {
      while ((rc=getline b < block)>0) {sub(/\r$/,"",b);lines[++n]=b}
      if(rc<0 || !n) fail()
    }
    {line=$0;sub(/\r$/,"",line)}
    NR==1 {
      if($0 ~ /\r$/) cr="\r"
      if(cursor){
        top=line;sub(/^\357\273\277/,"",top)
        if(top=="---") front=1
        else for(i=1;i<=4;i++) out(lines[i] cr)
      }
    }
    {
      if(front && NR>1 && line=="---") front=0
      if(line ~ /^<!-- dadhichi:start/){
        if(front || inside || line !~ /^<!-- dadhichi:start stack="[a-z0-9-]+"( generated="[0-9-]+")? -->$/) fail()
        inside=1
        split(line,part,"\"")
        if(("key:" part[2])==("key:" id)){
          if(found) fail()
          skip=1;insert_block()
          print "  ~ replace stack \"" id "\" in " file > report
        } else if(part[2]=="dadhichi") legacy=1
        else print "  = keep stack \"" part[2] "\"" > report
      }
      if(legacy){hold[++held]=line;raw[held]=$0}
      else if(!skip) out($0)
      if(line ~ /^<!-- dadhichi:end/){
        if(!inside || line!="<!-- dadhichi:end -->") fail()
        if(legacy) release()
        inside=skip=legacy=0
      }
    }
    END {
      if(bad || inside || front) exit 1
      if(found){if(last) printf "\n"}
      else {
        if(!last) printf "%s",cr
        out(cr);insert_block();printf "\n"
        print "  + add stack \"" id "\" to " file > report
      }
    }
  ' "$file" > "$work/$id.new" || die "$file has Dadhichi markers that do not match. Nothing was changed"
  if cmp -s "$work/$id.new" "$file"; then echo "  = $file already has this version of \"$key\""; else cat "$work/$id.report"; fi
  echo "  = keep everything else in $file"
}
`
  const fresh = `skill(){
  local id=$1 file=$2
  if [[ ! -e "$file" ]]; then echo "  + add $file"
  elif cmp -s "$work/$id.new" "$file"; then cp "$file" "$work/$id.old"; echo "  = $file is already up to date"
  else
    [[ -n "$force" ]] || die "$file already exists. Use --force to replace it"
    cp "$file" "$work/$id.old"
    echo "  ~ replace $file"
  fi
}
`
  const plan: string[] = [],
    writes: string[] = []
  files.forEach(({ file, text, key }, i) => {
    const dirs = file
      .split('/')
      .slice(0, -1)
      .map((_, i, a) => ` '${a.slice(0, i + 1).join('/')}'`)
      .join('')
    plan.push(
      `check_path '${file}'${dirs}\n` +
        (target === skills
          ? `cat > "$work/${i}.new" ${heredoc(text)}skill ${i} '${file}'\n`
          : `cat > "$work/${i}.block" ${heredoc(text)}merge ${i} '${file}' '${key}' ${target === cursor ? 1 : 0}\n`),
    )
    writes.push(`put ${i} '${file}'${dirs}\n`)
  })
  return (
    start +
    (target === skills ? fresh : merge) +
    `echo 'Dadhichi plan:'\n` +
    plan.join('') +
    (remarks.length ? 'cat ' + heredoc(remarks.map((r) => '  ' + r).join('\n')) : '') +
    `if [[ -n "$dry" ]]; then echo 'Dry run. Nothing was changed.'; exit 0; fi\n` +
    writes.join('') +
    `echo 'Done.'\n)\n`
  )
}
