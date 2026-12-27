import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { isRetired, STACK_TO_PLAYBOOK } from '../src/routes.ts'

const additions = [
  ['done-without-proof', 'obra-verification-before-completion',
    'Run the full command before claiming anything',
    'Pick this when the agent reports success from an old run or a partial check.'],
  ['grading-reliability', 'anthropic-grader-agent',
    'Grade the transcript, then question the checks',
    'Pick this when weak checks could be passing bad work.'],
  ['grading-reliability', 'shyamalanadkat-factual-judge',
    'Score the facts and ignore the style',
    'Pick this when you have an expert answer to compare against.'],
]

// Transform the reviewed export in memory so an invalid import fails before replacing public/.
export function simplifyCatalog(data) {
  assert.equal(data.meta.publicRelease, true)
  for (const key of ['originals', 'arena', 'tree', 'activityLog']) delete data[key]
  const { meta, engineers, playbooks, students, trending, prompts, diffs } = data
  const current = new Map(prompts.filter(p => p.status === 'current').map(p => [p.id, p]))
  function prompt(id) {
    assert(current.has(id), 'Missing current prompt ' + id)
    return current.get(id)
  }

  for (const book of playbooks) book.entries = book.entries.filter(e => !isRetired(e.promptId))
  for (const [bookId, promptId, angle, takeaway] of additions) {
    const book = playbooks.find(b => b.id === bookId)
    assert(book, 'Missing playbook ' + bookId)
    const { account, author, title } = prompt(promptId)
    const { name: engineerName, handle } = engineers.find(e => e.account === account)
    const entry = { promptId, engineerName, handle, angle, takeaway, refType: 'watch', account, author, title }
    book.entries = book.entries.filter(e => e.promptId !== promptId)
    book.entries.push(entry)
  }
  for (const book of playbooks) for (const e of book.entries) prompt(e.promptId)

  data.stacks = data.stacks.filter(s => !isRetired(s.id))
  for (const stack of data.stacks) {
    delete stack.whyItWorks
    stack.playbookId = STACK_TO_PLAYBOOK.get(stack.id)
    assert(playbooks.some(b => b.id === stack.playbookId), 'Unmapped stack ' + stack.id)
    stack.items = stack.items.filter(item => !isRetired(item.promptId))
    stack.promptIds = stack.promptIds.filter(id => !isRetired(id))
    assert.deepEqual(stack.items.map(item => item.promptId), stack.promptIds)
    const members = stack.promptIds.map(prompt)
    const tokens = members.reduce((total, p) => total + p.xray.tokens, 0)
    stack.stats = {
      prompts: members.length, tokens, contextPct200k: Math.round(tokens / 20) / 100,
      sources: [...new Set(members.map(p => p.account))],
    }
  }
  students.tracks = students.tracks.filter(t => t.id !== 'exam-mastery')
  for (const track of students.tracks) {
    delete track.starterVariables
    delete track.recommendedWorkflow
    track.promptIds = track.promptIds.filter(id => !isRetired(id))
    track.promptIds.forEach(prompt)
  }
  meta.tagline = 'Explore source-linked prompts and workflows shared by their creators.'
  meta.stats = {
    curatedPrompts: current.size, totalPromptFiles: prompts.length, engineers: engineers.length,
    regimes: meta.regimes.length, trendingExtracted: trending.items.length,
    trendingNewToday: trending.items.filter(t => t.isNewToday).length,
    trendingReposScanned: trending.reposScanned, promptDiffs: diffs.length,
    stacks: data.stacks.length, playbooks: playbooks.length, studentTracks: students.tracks.length,
  }
  return JSON.stringify(data, null, 2) + '\n'
}

if (import.meta.main) {
  const file = new URL('../public/data/library.json', import.meta.url)
  writeFileSync(file, simplifyCatalog(JSON.parse(readFileSync(file))))
}
