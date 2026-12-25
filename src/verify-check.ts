// Text for the Verify page. The page, the copied check, the skill and the record share one matrix.
export type Change = { change: string; outcome: string; kind: string; run: string }

// How a person comes back to the saved value, for each kind of project.
const kinds = {
  'Web app': ['Reload the page', 'a reload'],
  'Mobile app': ['Close the app fully, then open it again', 'a relaunch'],
  'Desktop app': ['Quit the app, then open it again', 'a relaunch'],
  'API or service': ['Restart the service, then read the value with a new request', 'a restart'],
  'Command-line tool': ['Run the tool again in a new terminal session', 'a new session'],
} as const
export const projectKinds = Object.keys(kinds)
const comeBack = (kind: string) =>
  kinds[kind as keyof typeof kinds] ??
  (['Reload the page or restart the app', 'a reload'] as const)

export type Case = { name: string; start: string; action: string; evidence: string }
export function matrix({ change, outcome, kind }: Change): Case[] {
  const text = change + ' ' + outcome
  if (/\b(typo|spelling|punctuation|wording|misspell\w*)\b/i.test(change) ||
      /^\s*(?:updated? |edited? |fixed? )?(readme|docs?|documentation)\b/i.test(change)) {
    return [
      {
        name: 'The correction',
        start: 'Find the affected passage in the diff.',
        action: 'Compare the original and corrected text in context.',
        evidence: 'File, line and exact before and after wording.',
      },
      {
        name: 'What readers see',
        start: 'Open the updated document or screen as a reader.',
        action: 'Inspect the passage and nearby links, formatting and examples.',
        evidence: 'The corrected text is visible and surrounding content still works.',
      },
    ]
  }
  const cli = kind === 'Command-line tool' || /\b(cli|command.line)\b/i.test(text)
  if (/--\w/.test(text) || (cli && /\b(flags?|options?)\b/i.test(text))) {
    return [
      {
        name: 'Command help',
        start: 'Identify the affected command and flag names in the diff.',
        action: 'Compare its --help output with the documented usage.',
        evidence: 'Exact flag spelling, value syntax and any deprecation notice.',
      },
      {
        name: 'The new invocation',
        start: 'Prepare a small input with a known expected result.',
        action: 'Run with the new flag and compare with a run without it.',
        evidence: 'Both commands, exit codes and the observable effect of the flag.',
      },
      {
        name: 'Compatibility and errors',
        start: 'Check the stated policy for the old flag, if renamed.',
        action: 'Try the old flag if applicable and an unknown flag separately.',
        evidence: 'Exit codes and diagnostics match the policy. Leave unclear compatibility pending.',
      },
    ]
  }
  if (/\bcsv\b/i.test(text) && /\bexport\w*\b/i.test(text)) {
    return [
      {
        name: 'Export a known sample',
        start: 'Prepare two distinct rows, including a field containing a comma.',
        action: 'Export the sample to a fresh temporary location.',
        evidence: 'The exact export steps and the resulting file.',
      },
      {
        name: 'Read the CSV',
        start: 'Open the exported file with a CSV reader.',
        action: 'Compare the headers and every parsed row with the source.',
        evidence: 'Expected columns and values, including the comma, with no missing or duplicate rows.',
      },
    ]
  }
  if (!/\b(persist\w*|sav(?:e[ds]?|ing)|remember\w*|retain\w*|reload\w*|relaunch\w*|restart\w*|stored|storage)\b/i.test(text)) {
    return [
      {
        name: 'The requested outcome',
        start: 'Identify a concrete input and expected result from the request.',
        action: 'Use the changed feature and compare each result with the expectation.',
        evidence: 'Exact steps and observed results for each part of the requested outcome.',
      },
      {
        name: 'A nearby case',
        start: 'Choose a boundary input or adjacent behavior the diff could affect.',
        action: 'State the expected behavior and repeat the relevant steps with that variation.',
        evidence: 'The variation, expected result and actual result.',
      },
    ]
  }
  const [action, noun] = comeBack(kind)
  return [
    {
      name: 'The right control',
      start: 'The place where the change is used is open.',
      action: 'Find every control, field or command that shares the name of the one you will use.',
      evidence: 'The form, section or selector that identifies the intended one.',
    },
    {
      name: 'The change takes effect',
      start: 'The current value is written down.',
      action: 'Enter a value that differs from it, then complete the change.',
      evidence: 'The value entered and the exact confirmation shown.',
    },
    {
      name: 'It persists after ' + noun,
      start: 'The change was just confirmed.',
      action: action + '. Go back to the same place.',
      evidence: 'The value read again matches the value entered. A success message does not count.',
    },
    {
      name: 'The user gets the outcome',
      start: 'The value has been read again.',
      action: 'Do what the user should be able to do, using the normal route.',
      evidence: 'What appeared for each part of the outcome.',
    },
    {
      name: 'A failure is reported',
      start: 'The last good value is written down.',
      action: 'Cause a safe local failure, such as invalid input or a stopped test server.',
      evidence: 'A clear error, no success message, and the last good value still in place.',
    },
    {
      name: 'It recovers',
      start: 'The failure has just been shown.',
      action: 'Remove the cause and try again.',
      evidence: 'One successful result with no duplicate, and the new value still there after ' + noun + '.',
    },
  ]
}

const table = (c: Change) => [
  '| # | Case | Starting state | Action | Expected evidence | Status |',
  '| --- | --- | --- | --- | --- | --- |',
  ...matrix(c).map((c, i) =>
    `| ${i + 1} | ${c.name} | ${c.start} | ${c.action} | ${c.evidence} | pending |`),
].join('\n')

const quote = (text: string) => text.trim().split(/\r?\n/).map(line => ('> ' + line).trimEnd()).join('\n')

const project = ({ kind, run }: Change) => [
  kind ? `- Project type: ${kind}` : '- Project type: not stated. Identify it from the repository.',
  run.trim()
    ? `- Run it locally: ${run.trim()}`
    : '- Run it locally: not stated. Look in the README and the project scripts.',
].join('\n')

const limits = `- Read only. Do not edit code, configuration or dependencies, and do not commit.
- Use a local or approved test environment with disposable data. Never touch production data or real accounts.
- If you cannot perform the checks safely, return this matrix as a plan and leave every case pending.`

const prepare = `1. Read the diff and identify the exact command, passage or user flow that changed.
2. State the expected outcome and starting conditions. Ask if the requirement is unclear.
3. Adapt the cases to the actual diff before running them.`

const statuses = `- passed: you ran the case and observed the expected evidence. Record what you saw.
- failed: you ran the case and observed something else. Record what you expected and what you saw.
- pending: anything you did not run, including when the environment, access or a safe way to cause a failure is missing. Say what is needed. If a case does not apply, leave it pending and say why.

An unrun case is never a pass. Record direct evidence for each claim. A green test suite alone is insufficient.`

const report = `1. The matrix with a status for every case and what you observed.
2. The first step that failed, or "none observed".
3. One regression test that would catch that failure. Describe it without writing it.
4. Each pending case and what it needs.`

export const ready = (c: Change) => !!(c.change.trim() && c.outcome.trim())

export const buildCheck = (c: Change) => `Verify that this change does what a user needs. Report what you observe when you use it.

## The change

${quote(c.change)}

## What a user should be able to do afterward

${quote(c.outcome)}

## Project

${project(c)}

## Limits

${limits}

## Before you test

${prepare}

## Test matrix

${table(c)}

## Status rules

${statuses}

## Report

${report}
`

export const buildPlan = (c: Change) => `Write a manual test plan only. Do not run commands or claim results. Leave every case pending.

## Change
${quote(c.change)}

## Expected outcome
${quote(c.outcome)}

${table(c)}
`

export const skillName = 'verify-change'
export const buildSkill = (c: Change) => `---
name: ${skillName}
description: "Verify a finished change by using it, then record evidence for the requested outcome. Use when a change is reported as done, before a commit or pull request."
---

# Verify a change

State the change and what a user should be able to do afterward. Take both from the request or the diff. If the outcome is unclear, ask before testing.

## Project

${project(c)}

## Limits

${limits}

## Before you test

${prepare}

## Test matrix

Build a table with case, starting state, action, expected evidence and status. Start every case pending.
- For wording changes, compare the diff and inspect the rendered passage.
- For CLI changes, check help, invocation, exit codes and compatibility.
- For saved values, verify the target, save, reopen, read back, then test safe failure and recovery.
- Otherwise check the requested outcome and a relevant boundary case.

## Status rules

${statuses}

## Report

${report}

## Credits

Adapted by Dadhichi from published approaches by Kieran Klaassen and Trevin Chow, Mario Zechner, Lauren Tan and Simon Willison. They did not write or review this skill.
`

export const buildRecord = (c: Change) => `## Verification record

**Change**

${quote(c.change)}

**What a user should be able to do afterward**

${quote(c.outcome)}

| # | Case | Expected evidence | Observed | Status |
| --- | --- | --- | --- | --- |
${matrix(c).map((m, i) => `| ${i + 1} | ${m.name} | ${m.evidence} | Not run yet | pending |`).join('\n')}

**First failing step:** none recorded yet
**Regression test to add:** none proposed yet

A case is passed or failed only after someone runs it and records what they saw. Everything else stays pending.
`
