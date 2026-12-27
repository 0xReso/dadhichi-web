import type library from '../public/data/library.json'

export type Library = typeof library
export type Creator = Library['engineers'][number]
export type Track = Library['students']['tracks'][number]
export type Trend = Library['trending']['items'][number]
export type Rules = Library['meta']['xray']
// An empty list in the JSON is inferred as never[] for some prompts.
export type Xray = Omit<Library['prompts'][number]['xray'], 'signalIds' | 'lintIds'> & {
  signalIds: string[]
  lintIds: string[]
}

export interface Source {
  id: string
  title: string
  text: string
  author: string
  source: string
  dateLabel?: string
  summary?: string
}
export type Provenance = Library['prompts'][number]['provenance']
export interface Entry extends Source {
  provenance: Provenance
  note?: string
  caution?: string
  creator?: Creator
  trend?: Trend
  artifactLabel?: string
  regime: string
  xray: Xray
  dateLabel: string
  blocks: { label: string; text: string }[]
  revision: boolean
  archived?: boolean
  words: number
}
