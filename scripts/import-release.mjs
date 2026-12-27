// Import only a previously reviewed static export. Never copy a source checkout.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, lstatSync, rmSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { simplifyCatalog } from './simplify-catalog.mjs'
import assert from 'node:assert/strict'
assert(process.argv[2], 'Pass the extracted public site directory')
assert(!execFileSync('git', ['status','--porcelain','--','public']).length, 'Commit public changes first')
const source = resolve(process.argv[2])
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
files.set('data/library.json', simplifyCatalog(JSON.parse(files.get('data/library.json'))))
for (const root of roots) rmSync('public/' + root, {recursive:true,force:true})
for (const [name, bytes] of files) {
  mkdirSync(dirname('public/' + name), {recursive:true})
  writeFileSync('public/' + name, bytes)
}
