import type { Entry } from './types.ts'

// Where readers send corrections and removal requests. Set one public address the owner
// has chosen, either an email address or an https form. Every report link stays hidden
// while this is empty.
function publicDomain(host: string) {
  return host.length <= 253 && /\.[a-z]{2,63}$/i.test(host) &&
    !/\.(localhost|local|internal|lan|home|test|invalid|onion|arpa)$/i.test(host) &&
    host.split('.').every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))
}

function validContact(value: unknown): string {
  if (typeof value !== 'string' || /[\s\\\x00-\x1f\x7f]/.test(value)) return ''
  if (/^https:\/\/[^/?#@]+(?:[/?#]|$)/i.test(value)) {
    try {
      const url = new URL(value)
      return publicDomain(url.hostname) ? url.href : ''
    } catch {
      return ''
    }
  }
  const email = value.match(/^([a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*)@([^@]+)$/i)
  return email && email[1].length <= 64 && value.length <= 254 && publicDomain(email[2]) ? value : ''
}

export const publicRepo = 'https://github.com/0xReso/dadhichi-web'
export const problemContact = validContact(import.meta.env?.VITE_PROBLEM_CONTACT ?? `${publicRepo}/issues/new`)

type Reportable = Pick<Entry, 'id' | 'title' | 'source'>
export function reportUrl(p: Reportable, contact = problemContact) {
  contact = validContact(contact)
  if (!contact) return ''
  if (contact.startsWith('https://')) {
    const url = new URL(contact)
    url.searchParams.set('entry', p.id)
    return url.href
  }
  const body = `Entry: ${p.title}\nID: ${p.id}\nSource: ${p.source}\n\nWhat should be corrected or removed?\n`
  return `mailto:${contact}?subject=${encodeURIComponent('Problem with ' + p.id)}&body=${encodeURIComponent(body)}`
}

type Copyable = { caution?: string; provenance: { label: string } }
// Text that leaves the reader takes its caution along, in the same words the exports use.
export const cautionPrefix = (p: Pick<Copyable, 'caution'>) =>
  p.caution ? `> **Caution, added by Dadhichi:** ${p.caution}\n\n` : ''
export const copyText = (p: Pick<Copyable, 'caution'>, text: string) => cautionPrefix(p) + text
export const copyLabel = (p: Copyable) =>
  p.caution ? 'Copy with caution' : p.provenance.label === 'Exact text' ? 'Copy Verbatim' : 'Copy text'

export function showDate(date: string) {
  if (!/^\d{4}-\d\d-\d\d/.test(date)) return ''
  return new Date(date.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  })
}

// Editor's notes carry their evidence as Markdown links. Both the reader and the crawlable
// pages render them as links, so nobody has to read a raw address.
export function noteParts(note: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = []
  let end = 0
  for (const match of note.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
    parts.push({ text: note.slice(end, match.index) }, { text: match[1], href: match[2] })
    end = match.index + match[0].length
  }
  parts.push({ text: note.slice(end) })
  return parts.map((part) => ({ ...part, text: part.text.replaceAll('`', '') })).filter((part) => part.text)
}

const prose = (text: string) =>
  text
    .replace(/^---\r?\n[\s\S]*?\n---\s*/, '')
    .replace(/^#+ .*$/gm, '')
    .replace(/^> \*\*Additional context needed.*$/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[*_`]/g, '')
    .trim()
/** The first line of a prompt that is prose rather than metadata or a heading. */
export const excerpt = (p: { summary?: string; text: string }) => p.summary || prose(p.text).split(/\n/)[0]
/** The first paragraph or list item, for places that can wrap it. */
export const opening = (text: string) =>
  prose(text).replace(/^(?:[-•]|\d+[.)])\s+/, '').split(/\n\s*(?:\n|[-•]\s|\d+[.)]\s)/)[0]

// Playbook entries first, in the order their editors placed them. The rest keep catalog order.
export function editorialRank(playbooks: { entries: { promptId: string }[] }[]) {
  const ids = [...new Set(playbooks.flatMap((b) => b.entries.map((e) => e.promptId)))]
  const place = new Map(ids.map((id, i) => [id, i]))
  return (id: string) => place.get(id) ?? ids.length
}
