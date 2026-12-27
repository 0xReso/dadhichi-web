import { createHash } from 'node:crypto'
import hashes from './theo-sources.json' with { type: 'json' }

// Limit the unlicensed social-post exception to these ten reviewed prompt bodies.
export function isTheoPost(p) {
  const { licence } = p.provenance
  return p.account === 'theo' && p.author === 'Theo' && !licence.name && !licence.url &&
    hashes[p.source] === createHash('sha256').update(p.prompt).digest('hex')
}
