// Joins library entries to the export facts built by tracker/export_meta.py.
import { data } from './data'
import { info, type ExportInfo, type Item } from './export'

const facts = new Map(
  [...data.prompts, ...data.trending.items, ...data.originals].map((p) => [
    p.id,
    ('export' in p ? p.export : undefined) as ExportInfo | undefined,
  ]),
)
// Resolve local text once per selection. Keep any supplied facts for non-catalog items.
export const withInfo = (p: Item): Item => ({ ...p, export: facts.get(p.id) ?? info(p) })
