import test from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../public/data/library.json' with { type: 'json' }
import { blanks } from '../src/placeholders.ts'

test('only reviewed template prompts have blanks across all files, blocks and Trending', () => {
  const matches = catalog.prompts.filter(p => blanks(p.prompt).length || p.blocks?.some(b => blanks(b.text).length))
  matches.push(...catalog.trending.items.filter(t => blanks(t.content).length))
  assert.deepEqual(
    matches.map(p => p.id).sort(),
    ['doylegarvan-support-ticket', 'maheshmurag-schema-query'],
  )
})

test('blank offsets preserve whitespace and tags while skipping examples and metadata', () => {
  const text = ['---', '{meta}', '---', '~~~', '{code}', '~~~', '<!--', '{comment}', '-->',
    '[ITEM]', '<actor>', 'Use `{example}`', '  {one}', '<x>{{two}}</x>'].join('\r\n')
  assert.deepEqual(blanks(text).map(b => [b.name, text.slice(b.start, b.end)]), [['one', '{one}'], ['two', '{{two}}']])
})

test('malformed and inline tokens are not standalone blanks', () => {
  assert.deepEqual(blanks('<a>{wrong}</b>\nUse {name}\n{{broken}'), [])
})

test('a partly inline template cannot be customized completely', () => {
  assert.deepEqual(blanks('Use {target_label}\n{{reports}}'), [])
  assert.deepEqual(blanks('{reports}\nDiscuss {{ asset.name }}.'), [])
})
