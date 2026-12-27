import type { Library } from './types'

// One ranked index serves the command palette and the Library filter.
// Words are stemmed and may be mistyped. Quoted phrases and technical terms
// such as C++, .claude, red/green and @handles must appear exactly as typed.

export type Kind =
  'Playbook' | 'Creator' | 'Stack' | 'Track' | 'Diff' | 'Prompt' | 'Superseded' | 'Trending' | 'Original' | 'Arena'
export interface Doc {
  id: string
  title: string
  names?: string[] // other exact names, such as a handle
  aliases?: string[] // how somebody would describe the problem
  symptom?: string
  creator?: string
  details?: string
  body?: string
  sections?: { label: string; text: string }[]
}
export interface LibraryDoc extends Doc {
  kind: Kind
  url: string
  boost?: number
}
export interface Hit<D> {
  doc: D
  score: number
  section?: number
  full: boolean
}

const weight = { title: 10, aliases: 8, creator: 6, symptom: 4, details: 3, body: 1 }
type Field = keyof typeof weight
const fields = Object.keys(weight) as Field[]
const weights = fields.map((f) => weight[f])
const titleBit = 1 << fields.indexOf('title')
const bodyBit = 1 << fields.indexOf('body')
const nearBits = bodyBit - 1
const nameBits = 0b111 // title, aliases and creator

const stopwords = new Set(
  ('a an and any anymore are aren as at be been being but by can cannot cant could couldnt d did didnt do does ' +
    'doesnt doing dont for from get gets getting go goes going got had has hasnt have havent having he help her him ' +
    'his how i id if ill im in into is isnt it its itself ive just let lets ll like may me might my myself no not now of ' +
    'off on onto or our out over please re really s shall she should shouldnt so some something still stop such t than ' +
    'that thats the their them then there these they thing things this those to too trying up us ve very want wants ' +
    'was wasnt we were werent what whats when where which while who whom why will with wont would wouldnt you your ' +
    'yours need needs via').split(' '),
)
const irregular = new Map(
  Object.entries({
    break: 'broke broken', build: 'built', choose: 'chose chosen', find: 'found', forget: 'forgot forgotten',
    give: 'gave given', grow: 'grew grown', leave: 'left', mean: 'meant', keep: 'kept', know: 'knew known', lose: 'lost', make: 'made', run: 'ran',
    say: 'said', send: 'sent', take: 'took taken', tell: 'told', think: 'thought', write: 'wrote written',
    // British spellings that the endings in american() don't cover.
    catalog: 'catalogue', center: 'centre', gray: 'grey', license: 'licence', practice: 'practise practis', program: 'programme',
  }).flatMap(([base, forms]) => forms.split(' ').map((form) => [form, base] as const)),
)
// Colour and color, or summarise and summarize, are one word. Only the index sees this form.
const american = (word: string) =>
  word.replace(/^(\p{L}{3,})our(?=$|s$|ed$|ing$|al$|ful$|ite$|ites$)/u, '$1or').replace(/isation/, 'ization')
export function stem(word: string) {
  let w = irregular.get(word) ?? american(word)
  if (w.length < 4 || /\d/.test(w)) return w
  if (w.endsWith('ies') && w.length > 4) w = w.slice(0, -3) + 'y'
  else if (/(ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2)
  else if (/[^su]s$/.test(w) && !w.endsWith('is')) w = w.slice(0, -1)
  const cut = w.replace(/(ing|ed|ly)$/, '')
  if (cut !== w && cut.length > 2 && /[aeiouy]/.test(cut)) w = cut.replace(/([^aeiouls])\1$/, '$1')
  w = irregular.get(w) ?? w
  if (w.length > 3) w = w.replace(/e$/, '')
  return w.length > 5 ? w.replace(/([iy])s$/, '$1z') : w
}
// Chatty words help rank a sentence but never decide whether it matches.
const light = new Set(
  ('actually after again ahead all already also always another anything back because before believe best better come day enough ' +
    'even ever every everything first feel good great here keep know look lot maybe more most mostly much never next nothing ' +
    'now one only other own people same times today tomorrow week yesterday pretty properly put say see seem someone start stuff sure tell think time told try ' +
    'two until use useful way well whole without yet').split(' ').map((w) => stem(w)),
)
// Everyday words for the same idea. A single word such as "cursor" stays precise.
const related = new Map<string, Set<string>>()
for (const group of [
  'agent ai assistant bot chatbot claude codex copilot cursor gemini llm model',
  'done finish complete',
  'broken bug crash error fail wrong',
  'mistake error wrong',
  'test suite coverage',
  'pass green',
  'ui page site website interface screen frontend design',
  'security vulnerability',
  'review reviewer critique feedback comment',
  'noisy noise nit false',
  'pull pr diff merge',
  'evaluate eval grade score measure judge',
  'plan approach proposal design architecture solution option',
  'choose pick decide',
  'session chat conversation context',
  'resume continue restart',
  'refresh reload',
  'save persist store',
  'disappear vanish gone lose reset',
  'voice tone style',
  'write draft essay text prose',
  'edit rewrite polish',
  'release changelog announce launch ship',
  'commit git',
  'ci actions pipeline',
  'price charge cost',
  'explain understand',
  'codebase repo repository code',
  'unfamiliar legacy inherit',
  'transcript podcast video interview',
  'insight point highlight takeaway',
  'post article blog source',
  'article document paper report',
  'fact claim evidence',
  'fast slow performance load speed',
  'cause root symptom',
  'spec requirement prd document',
  'critique criticism honest harsh',
  'customer user',
  'repeat remind correct',
  'instruction rule file',
  'source citation article link report',
  'conflict contradict disagree different opposite',
  'guess assume assumption random',
  'agree praise flatter',
  'bloat long huge grow big',
  'generic template boring',
  'scope mvp roadmap',
  'idea plan strategy',
]) {
  const keys = group.split(' ').map((w) => stem(w))
  for (const key of keys) related.set(key, new Set([...(related.get(key) ?? []), ...keys]))
}
const fold = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'")
const plain = (text: string) => fold(text).normalize('NFKD').replace(/[\u0300-\u036f']/g, '')
const words = (text: string) => plain(text).match(/[\p{L}\p{N}]+/gu) ?? []

// True when one insertion, deletion, substitution or swap per allowed edit
// turns a into b.
function within(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return false
  let old: number[] = []
  let last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, last[j] + 1, last[j - 1] + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], old[j - 2] + 1)
    }
    if (Math.min(...row) > limit) return false
    old = last
    last = row
  }
  return last[b.length] <= limit
}

interface Unit {
  doc: number
  section: number
  text: string[] // folded text of each field, for exact matching
  body: Uint32Array
}
interface Term {
  // The strongest match per unit: field bits, scaled by match quality.
  units: Map<number, { bits: number; scale: number }>
  ids: Set<number>
  idf: number
  exact: boolean
  light: boolean
}

export class SearchIndex<D extends Doc & { boost?: number }> {
  private units: Unit[] = []
  private stems = new Map<string, number>()
  private spellings = new Map<string, number>()
  private postings: Map<number, number>[] = []
  private phrases: { ids: Set<number>; alias: boolean }[][] = []
  private names: string[][] = []
  private pending = 0
  readonly docs: D[]

  constructor(docs: D[]) {
    this.docs = docs
  }
  // Index a few documents at a time, so preparing the catalogue can be spread
  // over idle moments. A search finishes whatever is left.
  build(until = () => false) {
    while (this.pending < this.docs.length) {
      this.add(this.pending++)
      if (until()) return false
    }
    return true
  }
  private id(word: string) {
    let id = this.spellings.get(word)
    if (id === undefined) {
      const key = stem(word)
      id = this.stems.get(key)
      if (id === undefined) {
        id = this.postings.length
        this.stems.set(key, id)
        this.postings.push(new Map())
      }
      this.spellings.set(word, id)
    }
    return id
  }
  private add(at: number) {
    const doc = this.docs[at]
    const head = [
      [doc.title, ...(doc.names ?? [])].join(' \n '),
      (doc.aliases ?? []).join(' \n '),
      doc.creator ?? '',
      doc.symptom ?? '',
    ]
    this.phrases.push(
      [doc.title, ...(doc.aliases ?? [])].map((text, i) => ({
        ids: new Set(words(text).filter((w) => !stopwords.has(w)).map((w) => this.id(w))),
        alias: i > 0,
      })),
    )
    this.names.push([doc.title, ...(doc.names ?? [])].map((name) => fold(name).trim()))
    const parts = [{ label: '', text: doc.body ?? '' }, ...(doc.sections ?? [])]
    parts.forEach((part, section) => {
      const raw = [...head, [doc.details, part.label].filter(Boolean).join(' '), part.text]
      const unit = this.units.length
      let body = new Uint32Array()
      raw.forEach((text, field) => {
        const ids = words(text).map((w) => this.id(w))
        for (const id of ids) this.postings[id].set(unit, (this.postings[id].get(unit) ?? 0) | (1 << field))
        if (1 << field === bodyBit) body = Uint32Array.from(ids)
      })
      this.units.push({ doc: at, section, text: raw.map(fold), body })
    })
  }

  private idf(units: Iterable<number>) {
    const seen = new Set<number>()
    for (const u of units) seen.add(this.units[u].doc)
    // A word the catalogue has never seen says little about what is wanted.
    return Math.log(1 + this.docs.length / (seen.size ? seen.size + 1 : Math.max(2, this.docs.length / 50)))
  }
  private rarities: number[] = []
  private rarity(id: number) {
    return (this.rarities[id] ??= this.idf(this.postings[id].keys()))
  }
  private literal(text: string): Term {
    const units: Term['units'] = new Map()
    this.units.forEach((unit, i) => {
      let bits = 0
      unit.text.forEach((value, field) => {
        if (value.includes(text)) bits |= 1 << field
      })
      if (bits) units.set(i, { bits, scale: 1 })
    })
    return { units, ids: new Set(), idf: this.idf(units.keys()), exact: true, light: false }
  }
  private word(word: string, typing: boolean, sentence: boolean): Term {
    const units: Term['units'] = new Map()
    const ids = new Set<number>()
    const include = (id: number, scale: number, mask = -1) => {
      if (ids.has(id)) return
      ids.add(id)
      for (const [unit, all] of this.postings[id]) {
        const bits = all & mask
        const old = units.get(unit)
        if (bits && (!old || old.scale < scale)) units.set(unit, { bits, scale })
        else if (bits && old!.scale === scale) old!.bits |= bits
      }
    }
    const exact = this.stems.get(stem(word))
    if (exact !== undefined) include(exact, 1)
    // The last word may be unfinished. Only names and descriptions complete it.
    // Known acronyms such as PR and CI should not complete to unrelated words.
    if (typing && word.length > 1 && (word.length > 2 || exact === undefined))
      for (const [spelling, id] of this.spellings)
        if (spelling.startsWith(word)) include(id, 0.75, word.length > 3 ? nearBits : nameBits)
    if (!ids.size && word.length > 4 && !/\d/.test(word)) {
      const limit = word.length > 8 ? 2 : 1
      for (const [spelling, id] of this.spellings)
        if (spelling[0] === word[0] && within(word, spelling, limit)) include(id, 0.7)
    }
    if (sentence)
      for (const key of related.get(stem(word)) ?? []) {
        const id = this.stems.get(key)
        if (id !== undefined) include(id, 0.6)
      }
    return { units, ids, idf: this.idf(units.keys()), exact: false, light: false }
  }
  private parse(query: string) {
    const terms: Term[] = []
    const seen = new Set<string>()
    const rest = fold(query).replace(/"([^"]+)"/g, (_, quote: string) => {
      if (quote.trim()) terms.push(this.literal(quote.trim().replace(/\s+/g, ' ')))
      return ' '
    })
    const tokens: string[] = []
    for (const part of rest.split(/[\s"]+/)) {
      const token = part.replace(/^[([{,;:!?'*]+|[)\]},;:!?'*…]+$/g, '').replace(/([^.])\.+$/, '$1')
      if (/[^\p{L}\p{M}\p{N}'\-–—]/u.test(token) && /[\p{L}\p{N}]/u.test(token)) {
        const term = this.literal(token)
        if (term.units.size) {
          if (!seen.has(token)) terms.push(term)
          seen.add(token)
          continue
        }
        // Technical punctuation stays precise. A plain "this/that" is two words.
        if (!/^[\p{L}]+([/&.][\p{L}]+)+$/u.test(token) || /\.\p{L}{1,4}$/u.test(token)) {
          terms.push(term)
          continue
        }
      }
      tokens.push(...words(token))
    }
    const useful = tokens.filter((w) => !stopwords.has(w))
    const natural = useful.length || terms.length ? useful : tokens
    const typing = /[\p{L}\p{N}]$/u.test(query) ? tokens.at(-1) : undefined
    const heavy = new Set(natural.map((w) => stem(w)).filter((key) => !light.has(key)))
    const sentence = heavy.size > 2 || tokens.length > 4
    for (const word of natural) {
      const key = stem(word)
      if (seen.has(key)) continue
      seen.add(key)
      const term = this.word(word, word === typing, sentence)
      term.light = light.has(key) && heavy.size + terms.length > 0
      if (term.light) term.idf *= 0.3
      terms.push(term)
    }
    if (!sentence && heavy.size === 2 && terms.length === 2) this.matchTitlePair(terms, [...heavy])
    return terms
  }
  // Two terms scattered through a long body can be incidental. If there's
  // no stronger match, allow one synonym alongside a direct title match.
  private matchTitlePair(terms: Term[], keys: string[]) {
    for (const [u, first] of terms[0].units) {
      const second = terms[1].units.get(u)
      if (second && ((first.bits | second.bits) & nearBits)) return
    }
    keys.forEach((key, i) => {
      const other = terms[1 - i]
      for (const synonym of related.get(key) ?? []) {
        const id = this.stems.get(synonym)
        if (id === undefined || other.ids.has(id)) continue
        for (const [u, bits] of this.postings[id]) {
          const direct = other.units.get(u)
          if (direct?.scale === 1 && (direct.bits & bits & titleBit))
            terms[i].units.set(u, { bits: titleBit, scale: 0.6 })
        }
      }
    })
  }
  // The body only supports a sentence when its words sit close together.
  private near(body: Uint32Array, wanted: Set<number>[]) {
    const span = 12 + wanted.length * 6
    const last = wanted.map(() => -Infinity)
    for (let i = 0; i < body.length; i++) {
      let changed = false
      for (let j = 0; j < wanted.length; j++)
        if (wanted[j].has(body[i])) {
          last[j] = i
          changed = true
        }
      if (changed && i - Math.min(...last) < span) return true
    }
    return false
  }

  // Confident matches first to last. `nearby` holds weaker ones, for a
  // no-result state that has to be presented as a suggestion.
  search(query: string): { hits: Hit<D>[]; nearby: Hit<D>[] } {
    this.build()
    const phrase = fold(query).trim().replace(/\s+/g, ' ')
    const terms = this.parse(query)
    if (!terms.length) return { hits: [], nearby: [] }
    const total = terms.reduce((sum, t) => sum + t.idf, 0)
    const needed = terms.filter((t) => !t.light).length
    const best = new Map<number, Hit<D> & { sure: boolean }>()
    const candidates = new Set<number>()
    for (const t of terms) if (!t.light) for (const at of t.units.keys()) candidates.add(at)
    const matched = new Map<Set<number>, number>()
    for (const at of candidates) {
      const unit = this.units[at]
      const doc = this.docs[unit.doc]
      const found = terms.map((t) => t.units.get(at))
      const inBody = terms.filter((t, i) => !t.exact && found[i] && !(found[i]!.bits & nearBits))
      const together = inBody.length < 2 || this.near(unit.body, inBody.map((t) => t.ids))
      let points = 0
      let covered = 0
      let count = 0
      terms.forEach((term, i) => {
        const match = found[i]
        if (!match) return
        let top = 0
        let more = 0
        for (let f = 0; f < weights.length; f++)
          if (match.bits & (1 << f)) {
            top = Math.max(top, weights[f])
            more += weights[f]
          }
        if (top === weight.body && !together) top = more = 0.3
        points += term.idf * match.scale * (top + (more - top) * 0.1)
        covered += term.idf
        if (!term.light) count++
      })
      const coverage = covered / total
      const full = count === needed
      const quality = points / (total * weight.title)
      // How closely the query resembles one whole title or description.
      let close = 0
      for (const { ids, alias } of this.phrases[unit.doc]) {
        let known = matched.get(ids)
        if (known === undefined) {
          let shared = 0
          let own = 0
          for (const id of ids) {
            const term = terms.find((t) => t.ids.has(id))
            const idf = term?.idf ?? this.rarity(id)
            own += idf
            if (term) shared += idf
          }
          known = own ? (shared * shared) / (own * total) : 0
          matched.set(ids, known)
        }
        close = Math.max(close, known * (alias ? 0.9 : 1))
      }
      const names = this.names[unit.doc]
      const exact = names.includes(phrase)
      const title = !exact && full && names.some((n) => n.includes(phrase))
      const quoted = full && !exact && !title && terms.length > 1 && unit.text.some((t) => t.includes(phrase))
      // Prefer a task described in metadata over a title with an incidental body match.
      const described = terms.length === 2 && needed === 2 && full && !inBody.length
      const score =
        (exact ? 1000 : title ? 100 : 0) +
        (10 * quality * (0.4 + 0.6 * coverage) + 8 * close) * (doc.boost ?? 1) +
        (quoted ? 1 : 0) + (described ? 3 : 0)
      const precise = terms.every((t, i) => !t.exact || found[i])
      const enough = full || (needed > 2 && count > 1 && coverage * (doc.boost ?? 1) >= 0.5)
      const sure = exact || title || (precise && enough && quality * (doc.boost ?? 1) >= (full ? 0.09 : 0.25))
      const old = best.get(unit.doc)
      if (!old || Number(sure) - Number(old.sure) || score > old.score + 1e-9) {
        if (old?.sure && !sure) continue
        best.set(unit.doc, { doc, score, section: unit.section || undefined, full, sure })
      }
    }
    // Equal scores keep the collection's order.
    const ranked = [...best.entries()].sort((a, b) => b[1].score - a[1].score || a[0] - b[0]).map(([, hit]) => hit)
    const floor = (ranked.find((h) => h.sure)?.score ?? 0) * 0.3
    return {
      hits: ranked.filter((h) => h.sure && (h.full || h.score >= Math.min(floor, 3))),
      nearby: ranked.filter((h) => !h.sure),
    }
  }
}

// Skill front matter describes intended use. Headings and named table rows
// identify topics more reliably than incidental mentions in long examples.
function skillTopics(content: string) {
  const header = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]
  const description = header?.match(/^description:[^\n]*(?:\n[ \t]+[^\n]*)*/m)?.[0].slice(12)
  const labels = content.matchAll(/^(?:#{1,4} +|\| *\*\*)([^|*\n]{2,80})(?:\*\*|$)/gm)
  return [description, ...Array.from(labels, (m) => m[1])].filter(Boolean).join(' · ')
}

// Every document a visitor can open, described by the fields above.
export function libraryDocs(data: Library): LibraryDoc[] {
  const url = (path: string, id: string) => '#/' + path + encodeURIComponent(id)
  const join = (...parts: (string | undefined | null)[]) => parts.filter(Boolean).join(' · ')
  const people = new Map(data.engineers.map((e) => [e.account, e]))
  return [
    ...data.playbooks.map((b): LibraryDoc => ({
      kind: 'Playbook',
      boost: 1.2, // A playbook compares several workflows, so it leads a close call.
      id: b.id,
      url: url('library?view=playbooks&id=', b.id),
      title: b.problem,
      aliases: (b as { aliases?: string[] }).aliases,
      symptom: b.symptom,
      details: join('Playbook', b.consensusRule, ...b.entries.map((e) => e.angle)),
      body: b.entries.map((e) => e.takeaway + ' ' + e.engineerName).join('\n'),
    })),
    ...data.engineers.map((e): LibraryDoc => ({
      kind: 'Creator',
      id: e.account,
      url: url('library?creator=', e.account),
      title: e.name,
      names: [e.handle, e.account, e.name + ' ' + e.handle],
      symptom: join(e.role, e.org),
      details: join('Creator', e.focus?.join(' '), e.regime),
      body: join(e.bio, e.signature, e.linkedPrompts?.map(p => p.title + ' ' + p.summary).join(' ')),
    })),
    ...data.stacks.map((s): LibraryDoc => ({
      kind: 'Stack',
      id: s.id,
      url: url('library?view=stacks&id=', s.id),
      title: s.name,
      symptom: s.tagline,
      details: join('Stack', s.accentTag, s.audience),
      body: s.whyItWorks,
    })),
    ...data.students.tracks.map((t): LibraryDoc => ({
      kind: 'Track',
      id: t.id,
      url: url('students?track=', t.id),
      title: t.name,
      details: 'Track',
    })),
    ...data.diffs.map((d): LibraryDoc => ({
      kind: 'Diff',
      id: d.id,
      url: url('library?view=diffs&id=', d.id),
      title: d.title,
      creator: d.author,
      details: join('Diff', d.date, d.note),
    })),
    ...data.prompts.map((p): LibraryDoc => {
      const person = people.get(p.account)
      const revision = !!(p.diffOld || p.supersedes || p.supersededBy)
      return {
        kind: p.status === 'superseded' ? 'Superseded' : 'Prompt',
        id: p.id,
        url: url('library?id=', p.id),
        title: p.title,
        creator: join(p.author, person?.name, person?.handle, person?.org),
        details: join('Prompt', p.regime, person?.focus?.join(' ')),
        body: p.prompt,
        // Older wording stays out of section results.
        sections: revision ? [] : p.blocks,
      }
    }),
    ...data.trending.items.map((t): LibraryDoc => ({
      kind: 'Trending',
      id: t.id,
      url: url('trending?id=', t.id),
      title: t.title,
      creator: t.repo,
      symptom: join(t.summary, skillTopics(t.content)),
      details: join('Trending', t.artifactKind, t.path),
      body: t.content,
    })),
    ...data.arena.benchmarks.map((b): LibraryDoc => ({
      kind: 'Arena',
      id: b.id,
      url: url('arena?id=', b.id),
      title: b.title,
      creator: b.engine,
      symptom: b.tagline,
      details: join('Arena', b.difficulty),
      body: b.prompt,
    })),
    ...data.originals.map((o): LibraryDoc => ({
      kind: 'Original',
      id: o.id,
      url: url('library?view=originals&id=', o.id),
      title: o.name,
      creator: data.meta.curator.name,
      symptom: o.tagline,
      details: join('Original', o.stage),
      body: o.prompt,
    })),
  ]
}

export interface Results {
  hits: Hit<LibraryDoc>[]
  // What to offer when nothing matches: the closest entries, problems first.
  // `related` is false when these are only the common problems.
  suggestions: LibraryDoc[]
  related: boolean
}
// Old versions and revisions have their own Library views.
const listed = (hit: { doc: LibraryDoc }) => hit.doc.kind !== 'Superseded' && hit.doc.kind !== 'Diff'
let library: { data: Library; index: SearchIndex<LibraryDoc>; query?: string; results?: Results } | undefined
function open(data: Library) {
  return library?.data === data ? library : (library = { data, index: new SearchIndex(libraryDocs(data)) })
}
export function searchLibrary(data: Library, query: string): Results {
  const cache = open(data)
  if (cache.results && cache.query === query) return cache.results
  const { hits, nearby } = cache.index.search(query)
  const near = nearby.filter((h) => listed(h) && h.score > 0.8)
  const problem = (h: Hit<LibraryDoc>) => h.doc.kind === 'Playbook'
  const close = [...near.filter(problem).slice(0, 3), ...near.filter((h) => !problem(h)).slice(0, 2)]
  const common = cache.index.docs.filter((d) => d.kind === 'Playbook').slice(0, 3)
  cache.query = query
  return (cache.results = {
    hits,
    suggestions: close.length ? close.map((h) => h.doc) : common,
    related: close.length > 0,
  })
}
// Everything the palette lists before a query is typed.
export const libraryList = (data: Library) => open(data).index.docs.filter((doc) => listed({ doc }))
export const everywhere = (results: Results) => results.hits.filter(listed)

// Prepare the index in short slices while the page is idle.
export function warmSearch(data: Library) {
  const { index } = open(data)
  const later = (run: () => void) =>
    typeof requestIdleCallback === 'function' ? requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 50)
  const slice = () => {
    const end = performance.now() + 6
    if (!index.build(() => performance.now() > end)) later(slice)
  }
  later(slice)
}

// Search a short list that is not part of the catalogue.
export function searchRows<T>(
  rows: T[],
  query: string,
  fields: (row: T) => [string, string, string?],
  relevance = true,
): T[] {
  return searchSections(
    rows.map((row, i) => ({ id: String(i), row })),
    query,
    ({ row }) => fields(row),
    relevance,
  ).map(({ row }) => row)
}

// Match a query against one instruction at a time. Keep the best section per
// source, preferring the default instruction when scores tie.
export function searchSections<
  T extends { id: string; p?: { text: string; revision: boolean; blocks: { label: string; text: string }[] } },
>(rows: T[], query: string, fields: (row: T) => [string, string, string?], relevance: boolean) {
  type Match = T & { section?: number }
  if (!query.trim()) return rows as Match[]
  const index = new SearchIndex(
    rows.map((row) => {
      const [title, details, body] = fields(row)
      const p = row.p
      return { id: row.id, title, details, body: body ?? p?.text, sections: p?.revision ? [] : p?.blocks, row }
    }),
  )
  const { hits } = index.search(query)
  if (!relevance) hits.sort((a, b) => index.docs.indexOf(a.doc) - index.docs.indexOf(b.doc))
  return hits.map(({ doc, section }): Match => (section ? { ...doc.row, section } : doc.row))
}
