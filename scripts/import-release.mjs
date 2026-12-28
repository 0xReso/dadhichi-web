// Import only a previously reviewed static export. Never copy a source checkout.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, lstatSync, rmSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { simplifyCatalog } from './simplify-catalog.mjs'
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'

export function guardRemovals(current, incoming, allowed = []) {
  const missing = []
  for (const [section, key] of [['prompts', 'id'], ['engineers', 'account']]) {
    const next = new Set(incoming[section].map(row => row[key]))
    for (const row of current[section]) {
      const id = row[key]
      if (!next.has(id) && !allowed.includes(id)) missing.push(id)
    }
  }
  assert(!missing.length, 'Refusing to remove ' + missing.join(', ') + '. Use --allow-remove <id> for each intended removal.')
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { 'allow-remove': { type: 'string', multiple: true } },
  })
  assert.equal(positionals.length, 1, 'Pass the extracted public site directory')
  assert(!execFileSync('git', ['status','--porcelain','--','public']).length, 'Commit public changes first')
  const source = resolve(positionals[0])
  assert.notEqual(source, resolve('public'))
  const files = new Map()
  function read(name) {
    if (name === 'data/evidence') return
    const path = resolve(source, name)
    const stat = lstatSync(path)
    if (stat.isDirectory()) {
      for (const child of readdirSync(path)) read(name + '/' + child)
      return
    }
    assert(stat.isFile() && /^[\w./-]+$/.test(name), name)
    if (name.endsWith('.md')) return
    assert(/^(data\/library\.json|data\/notices\/[a-f0-9]{64}\.txt|licenses\/[\w.-]+\.txt|fonts\/[\w.-]+\.(woff2|txt)|(assets|brand)\/.+\.(png|jpg|jpeg|webp|ico|svg|webmanifest|avif))$/i.test(name), name)
    files.set(name, readFileSync(path))
  }
  const roots = ['data','licenses','fonts','brand','assets/avatars','assets/owners','assets/brands','assets/backup']
  roots.forEach(read)
  const catalog = simplifyCatalog(JSON.parse(files.get('data/library.json')))
  guardRemovals(JSON.parse(readFileSync('public/data/library.json')), JSON.parse(catalog), values['allow-remove'])
  files.set('data/library.json', catalog)
  for (const root of roots) rmSync('public/' + root, {recursive:true,force:true})
  for (const [name, bytes] of files) {
    mkdirSync(dirname('public/' + name), {recursive:true})
    writeFileSync('public/' + name, bytes)
  }
}
