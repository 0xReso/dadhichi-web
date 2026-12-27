// Shared expectations for the address parser and Chrome. Keep destinations independent of the implementation.
const library = '#/library'
const books = library + '?view=playbooks'
const students = library + '?view=students'
const moved = 'That page has moved'
const related = 'That prompt is no longer in the library. Here is something related.'
const ordinary = 'anthropic-frontend-design'
const missing = 'not-in-this-library'

export const revisions = ['mattpocockuk-grilling-facts', 'steipete-local-proof', 'steipete-fix-ci']
const stackBooks = {
  'zero-slop-pr-gate': 'noisy-reviews',
  'principal-architect-design-tree': 'silent-guessing',
  'production-agent-evals-lab': 'grading-reliability',
  'autonomous-coding-loop': 'done-without-proof',
  'apple-grade-design-ui-craft': 'ai-slop-ui',
  'founder-ceo-review-shipping': 'feature-bloat-fuzzy-scope',
  'principal-systems-debugging-harness': 'guesswork-debugging',
}
const originals = {
  'dadhichi-grade': books + '&id=grading-reliability',
  'dadhichi-rubric': books + '&id=grading-reliability',
  'dadhichi-onboard.repository': students + '&id=first-pr',
  'dadhichi-quiz.upskill': students,
  'dadhichi-explain.commuter.it': students,
  'dadhichi-flow-read.explainer': students,
}
const forms = id => [library + '?id=' + id, library + '?view=originals&id=' + id, '#p-' + id, '?id=' + id]
export const routeCases = [
  ['#/verify', books + '&id=done-without-proof'],
  ['#/verify?id=anything&task=check', books + '&id=done-without-proof'],
  ['#/students', students],
  ...['first-pr', 'coding-interviews', 'portfolio-craft'].map(id => ['#/students?track=' + id, students + '&id=' + id]),
  ...['exam-mastery', missing].map(id => ['#/students?track=' + id, students]),
  ['#/arena', library, moved],
  ['#/arena?id=anything', library, moved],
  ...forms('arena-3d-example').map(from => [from, library, moved]),
  [library + '?view=stacks', books],
  ...Object.entries(stackBooks).map(([id, book]) => [library + '?view=stacks&id=' + id, books + '&id=' + book]),
  [library + '?view=stacks&id=deep-codebase-onboarding', books, moved],
  [library + '?view=diffs', library],
  ...revisions.map(id => [library + '?view=diffs&id=' + id, library + '?id=' + id + '&mode=changes']),
  [library + '?view=originals', library, moved],
  ...Object.entries(originals).flatMap(([id, target]) => forms(id).map(from => [from, target, related])),
  ['#/search', library],
  ...['#/trending', '#/brand', library, library + '?id=' + ordinary, '#p-' + ordinary].map(from => [from, from]),
  ...['stacks', 'diffs', 'originals'].map(view => [library + '?view=' + view + '&id=' + missing, library + '?id=' + missing]),
  ['#/students?id=' + missing, library + '?id=' + missing],
  ...[library + '?id=' + missing, '#p-' + missing, '?id=' + missing].map(from => [from, from]),
]
