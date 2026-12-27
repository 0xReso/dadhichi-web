// Curated creator-first discipline collections and source-backed editorial guides.
// Every referenced creator account, prompt id, and playbook id is verified against
// public/data/library.json at build time.

export const COLLECTIONS = [
  {
    slug: 'principal-engineering',
    name: 'Principal Engineering',
    title: 'Principal Engineering AI Workflows & Prompts',
    description:
      'Debugging, code review, local verification, testing, and context-window discipline from staff engineers, open-source maintainers, and systems developers.',
    intro:
      'Experienced engineers rarely ask a coding agent to "fix the bug" or "write tests." Their documented workflows force root-cause investigation, local reproduction, scoped diffs, and executable verification before a change can ship.',
    criteria:
      'Includes verified workflows focused on debugging, root-cause tracing, testing, code review, performance profiling, CI speed, and codebase context management.',
    regimes: ['Principal Engineering', 'Debugging', 'Context management', 'SQL', 'Tool use', 'Agent coordination', 'Productivity'],
    playbookIds: ['done-without-proof', 'guesswork-debugging', 'weak-tests', 'noisy-reviews', 'slop-and-bloat', 'stale-session', 'browser-journey', 'repeat-correction'],
    guideSlugs: ['debugging-with-ai', 'verifying-ai-code', 'context-and-code-review'],
  },
  {
    slug: 'architecture-and-specs',
    name: 'Architecture & Specs',
    title: 'Architecture, Specs & System Design AI Workflows',
    description:
      'How experienced developers and technical leads turn rough ideas into clear specifications, compare competing designs, and validate API contracts with AI.',
    intro:
      'Before writing code, these creators use AI to surface unstated assumptions, compare two distinct design shapes, settle decisions frontier by frontier, and lock down clear specifications.',
    criteria:
      'Includes verified workflows covering specification writing, requirements interrogation, API contract review, design comparisons, and structured implementation planning.',
    regimes: ['Architecture & Specs', 'API design'],
    playbookIds: ['silent-guessing', 'competing-solutions', 'feature-bloat-fuzzy-scope'],
    guideSlugs: ['how-creators-use-ai', 'context-and-code-review'],
  },
  {
    slug: 'design-and-ui-craft',
    name: 'Design & UI Craft',
    title: 'Design Engineering & UI Craft AI Workflows',
    description:
      'How design engineers and frontend creators direct AI on typography, layout, color, motion, and anti-slop visual polish without settling for generic templates.',
    intro:
      'Default AI-generated interfaces converge on the same centered heroes, card grids, and decorative gradients. The creators in this collection counteract those defaults with explicit craft floors, purposeful motion rules, and visual audits.',
    criteria:
      'Includes verified workflows for visual direction, typography selection, layout discipline, animation review, anti-slop UI audits, and design-system extraction.',
    regimes: ['Design & UI Craft', 'Typography'],
    playbookIds: ['ai-slop-ui'],
    guideSlugs: ['ai-design-without-slop', 'how-creators-use-ai'],
  },
  {
    slug: 'evals-and-reliability',
    name: 'Evals & Reliability',
    title: 'AI Evals, Grading & Agent Reliability Workflows',
    description:
      'How practitioners and AI teams turn recurring failures into observable traces, binary rubrics, and repeatable evaluations for coding agents and LLM systems.',
    intro:
      'Reliable agent workflows move from "it looks right" to measurable evidence. These creators document how to define clear goals, audit traces, grade transcripts against explicit rubrics, and turn repeated mistakes into permanent evals.',
    criteria:
      'Includes verified workflows for agent evaluation design, transcript grading, trace diagnostics, classification rubrics, and reliability checks.',
    regimes: ['Evals & Reliability', 'Evaluation', 'Classification'],
    playbookIds: ['grading-reliability', 'done-without-proof', 'repeat-correction'],
    guideSlugs: ['verifying-ai-code', 'how-creators-use-ai'],
  },
  {
    slug: 'thinking-and-writing',
    name: 'Thinking & Writing',
    title: 'Technical Writing, Research & Thinking AI Workflows',
    description:
      'How writers, researchers, and engineers use AI to verify sources, synthesize conflicting evidence, write release notes, and edit prose without erasing their voice.',
    intro:
      'Strong writing workflows treat AI as a skeptical editor and source checker rather than a ghostwriter—requiring firsthand sources, preserving the author’s voice, and flagging thin or echoed evidence.',
    criteria:
      'Includes verified workflows for source verification, research synthesis, document analysis, voice-preserving editing, release notes, and structured summaries.',
    regimes: ['Thinking & Writing', 'Research', 'Document analysis', 'Research & Writing'],
    playbookIds: ['echoed-sources', 'erased-voice', 'release-notes'],
    guideSlugs: ['how-creators-use-ai'],
  },
  {
    slug: 'founders-and-strategy',
    name: 'Founders & Strategy',
    title: 'Founders, Product Scope & Strategy AI Workflows',
    description:
      'How founders and operators use AI to pressure-test product demand, narrow MVP scope, review launch plans, and sharpen landing page copy.',
    intro:
      'Founders in the library use AI to force hard product decisions early—asking who actually wants the feature, cutting scope to the sharpest wedge, stress-testing plans, and editing positioning in structured passes.',
    criteria:
      'Includes verified workflows for product scope interrogation, CEO plan reviews, business stress-testing, prospect research, and structured copy editing.',
    regimes: ['Founders & Strategy', 'Market research'],
    playbookIds: ['feature-bloat-fuzzy-scope'],
    guideSlugs: ['how-creators-use-ai'],
  },
]

const regimeToCollection = new Map()
for (const col of COLLECTIONS) {
  for (const r of col.regimes) regimeToCollection.set(r, col)
}

export function collectionForRegime(regime) {
  return regimeToCollection.get(regime) || COLLECTIONS[0]
}

export const GUIDES = [
  {
    slug: 'how-creators-use-ai',
    title: 'How Experienced Developers, Designers & Founders Work with AI',
    shortTitle: 'How Creators Use AI in Daily Work',
    description:
      'A cross-creator synthesis of documented AI workflows across engineering, design, specs, evals, writing, and product strategy—grounded in public primary sources.',
    published: '2026-12-27',
    intro:
      'Across 73 curated creators and 144 documented workflows in Dadhichi, a clear pattern separates reliable AI workflows from ad-hoc prompting: experienced practitioners specify constraints, verification steps, and failure modes up front instead of relying on generic personas.',
    featuredCreators: ['poteto', 'mattpocockuk', 'obra', 'emilkowalski_', 'pbakaus', 'garrytan', 'steipete', 'theo'],
    playbookIds: ['done-without-proof', 'guesswork-debugging', 'ai-slop-ui', 'feature-bloat-fuzzy-scope'],
    sections: [
      {
        heading: '1. Clarify the specification before generating code',
        body: 'Multiple creators refuse to let an agent jump straight into implementation on an ambiguous prompt. Instead, they run a short structured interview that settles decisions one frontier at a time and produces a concrete specification.',
        promptIds: ['mattpocockuk-grilling-facts', 'mattpocockuk-to-spec', 'addyosmani-spec-driven-development'],
      },
      {
        heading: '2. Demand runnable proof instead of verbal assurance',
        body: 'A recurring theme among senior engineers is treating "tests pass" or "fixed" as meaningless until the agent produces inspectable evidence—a local run, a reproduced bug, or a browser flow check.',
        promptIds: ['steipete-local-proof', 'steveklabnik-repro-was-run', 'poteto-test-behavior'],
      },
      {
        heading: '3. Counteract default AI-slop aesthetics explicitly',
        body: 'Design engineers document concrete refusal rules—banning unprompted gradients, generic hero layouts, and stiff motion—and separate structural layout checks from final polish passes.',
        promptIds: ['pbakaus-craft-floor', 'emilkowalski_-design-engineering', 'anthropic-frontend-design'],
      },
      {
        heading: '4. Audit product scope, unnecessary code, and agent history',
        body: 'Founders and maintainers use AI to question whether a feature should exist at all, strip unnecessary abstractions, and mine past agent sessions for bottlenecks and recurring failures.',
        promptIds: ['garrytan-six-forcing-questions', 'theo-slop-audit', 'theo-history-to-evals'],
      },
    ],
  },
  {
    slug: 'debugging-with-ai',
    title: 'How Experienced Developers Approach Debugging with AI',
    shortTitle: 'Debugging with AI Across Creators',
    description:
      'Comparing documented AI debugging workflows from Jesse Vincent, Matt Pocock, Addy Osmani, Steve Klabnik, Peter Steinberger, and Paul Yang.',
    published: '2026-12-27',
    intro:
      'Left unguided, coding agents tend to patch the nearest symptom and introduce secondary regressions. The developers compared in this guide structure debugging around four strict gates: reproduce first, trace the root cause, keep fixes minimal, and re-run the failing check after every change.',
    featuredCreators: ['obra', 'mattpocockuk', 'addyosmani', 'steveklabnik', 'steipete', 'pauly-ant'],
    playbookIds: ['guesswork-debugging', 'done-without-proof', 'weak-tests'],
    sections: [
      {
        heading: 'Root-cause investigation before any code edit',
        body: 'Jesse Vincent’s systematic debugging workflow establishes an explicit gate: no fix proposals are allowed until errors, reproduction steps, recent changes, and component boundaries have been inspected. Addy Osmani’s debugging skill similarly separates triage and evidence gathering from recovery changes.',
        promptIds: ['obra-systematic-debugging', 'addyosmani-debugging-and-error-recovery'],
      },
      {
        heading: 'Reproducible evidence before trusting a diagnosis',
        body: 'Steve Klabnik requires every reported bug or audit finding to include a reproduction that actually ran. Matt Pocock structures bug diagnosis around isolating concrete failing behavior, while Paul Yang’s test loop repeats the failing test after each fix attempt.',
        promptIds: ['steveklabnik-repro-was-run', 'mattpocockuk-diagnosing-bugs', 'pauly-ant-test-loop'],
      },
      {
        heading: 'Verify locally and inspect performance bottlenecks',
        body: 'Peter Steinberger emphasizes narrow local verification before pushing to slower remote CI, and Theo’s compute-bottleneck prompt directs the agent to profile real CPU and memory hot spots rather than guessing.',
        promptIds: ['steipete-local-proof', 'theo-compute'],
      },
    ],
  },
  {
    slug: 'ai-design-without-slop',
    title: 'How Designers Use AI Without Sacrificing Craft',
    shortTitle: 'AI Design Without Slop',
    description:
      'How Paul Bakaus, Emil Kowalski, Anthropic Engineering, swyx, and Prithvi Rajasekaran direct AI on typography, motion, layout, and anti-slop UI audits.',
    published: '2026-12-27',
    intro:
      'Without clear aesthetic boundaries, AI tools default to visually interchangeable dashboards and marketing pages. Designers and design engineers in Dadhichi solve this by establishing intentional direction first, enforcing a mechanical craft floor, and auditing motion and typography as separate passes.',
    featuredCreators: ['pbakaus', 'emilkowalski_', 'AnthropicAI', 'swyxio', 'rgb-prithvi'],
    playbookIds: ['ai-slop-ui'],
    sections: [
      {
        heading: 'Commit to a point of view and typeface before coding',
        body: 'Anthropic Engineering’s frontend design prompt starts from the subject matter and refuses templated layouts. Prithvi Rajasekaran isolates font selection as an explicit upfront decision rather than letting defaults slip in.',
        promptIds: ['anthropic-frontend-design', 'rgb-prithvi-font-choice'],
      },
      {
        heading: 'Enforce a mechanical craft floor and audit existing slop',
        body: 'Paul Bakaus separates an always-on craft floor (checking spacing, contrast, and refusing generic defaults) from a final polish pass. swyx’s anti-slop audit groups recurring visual flaws by shared root cause so cleanups do not flatten intentional brand choices.',
        promptIds: ['pbakaus-craft-floor', 'pbakaus-polish', 'swyxio-anti-slop-audit'],
      },
      {
        heading: 'Treat motion and micro-interactions as purposeful engineering',
        body: 'Emil Kowalski’s design engineering and animation workflows focus on restraint, physical feel, reduced-motion respect, and targeted animation reviews rather than decorative movement everywhere.',
        promptIds: ['emilkowalski_-design-engineering', 'emilkowalski_-animate', 'emilkowalski_-review-animations'],
      },
    ],
  },
  {
    slug: 'verifying-ai-code',
    title: 'What Creators Require as Proof Before Shipping AI-Generated Code',
    shortTitle: 'Verifying AI-Generated Code',
    description:
      'Comparing verification workflows from Lauren Tan, Peter Steinberger, Kieran Klaassen, Trevin Chow, José Valim, and Theo for proving agent-built changes.',
    published: '2026-12-27',
    intro:
      'Code generation is rarely the bottleneck; verification is. These creators replace vague confidence with executable proof—behavioral tests, real browser journeys, adversarial review passes, and regression checks captured before and after a fix.',
    featuredCreators: ['poteto', 'steipete', 'kieranklaassen', 'josevalim', 'theo', 'steveklabnik'],
    playbookIds: ['done-without-proof', 'weak-tests', 'browser-journey', 'grading-reliability'],
    sections: [
      {
        heading: 'Test real behavior, not brittle implementation details',
        body: 'Lauren Tan’s workflows emphasize testing observable behavior and fixing root causes rather than writing tautological assertions. Theo’s unit-test audit explicitly identifies which tests earn their maintenance cost.',
        promptIds: ['poteto-test-behavior', 'poteto-fix-root-causes', 'theo-unit-tests'],
      },
      {
        heading: 'Map diffs to real user journeys and before/after proofs',
        body: 'Kieran Klaassen and Trevin Chow map code diffs directly to end-to-end browser journeys and require showing a regression test failing before the fix and passing after it.',
        promptIds: ['kieranklaassen-browser-journeys', 'kieranklaassen-regression-proof'],
      },
      {
        heading: 'Adversarial review and turning failures into evals',
        body: 'José Valim runs a second set of agents whose job is to invalidate the change. Theo turns recurring agent failure patterns from session history into durable evaluations, while OpenAI’s goal-definition workflow requires explicit success evidence up front.',
        promptIds: ['josevalim-adversarial-review', 'theo-history-to-evals', 'openai-define-goal'],
      },
    ],
  },
  {
    slug: 'context-and-code-review',
    title: 'How Experienced Engineers Manage Context and Review AI-Generated Code',
    shortTitle: 'Context Management & AI Code Review',
    description:
      'Documented techniques from Lauren Tan, Matt Pocock, Peter Steinberger, Garry Tan, Joe Shamon, Trevin Chow, and Theo for context hygiene, handoffs, and sharp reviews.',
    published: '2026-12-27',
    intro:
      'Long sessions degrade agent quality as stale assumptions accumulate, while generic "review this PR" prompts produce noisy nitpicks. Creators address both problems with deliberate context boundaries, verified session handoffs, and multi-axis or simplification-focused reviews.',
    featuredCreators: ['poteto', 'mattpocockuk', 'steipete', 'garrytan', 'jsham042', 'trevin', 'theo'],
    playbookIds: ['noisy-reviews', 'stale-session', 'slop-and-bloat', 'repeat-correction'],
    sections: [
      {
        heading: 'Guard the context window and verify handoffs against live files',
        body: 'Lauren Tan treats every token in the context window as something that must earn its keep. Joe Shamon preserves user corrections across session handoffs, and Trevin Chow checks stale handoff documents against current repository files before resuming.',
        promptIds: ['poteto-guard-the-context-window', 'jsham042-handoff-checklist', 'trevin-stale-handoff', 'steve_yegge-project-memory'],
      },
      {
        heading: 'Split code review into distinct lenses instead of one noisy pass',
        body: 'Matt Pocock separates engineering-standards review from spec-compliance review so each pass stays sharp. Peter Steinberger runs a targeted pre-commit self-review, and Garry Tan compares two architectural shapes before committing to one.',
        promptIds: ['mattpocockuk-two-axis-review', 'steipete-autoreview-before-commit', 'garrytan-design-twice'],
      },
      {
        heading: 'Strip unnecessary complexity and learn from session history',
        body: 'Garry Tan’s simplification specialist review and Theo’s slop audit target dead abstractions and over-engineered code, while keeping structured session history enables retrospective analysis.',
        promptIds: ['garrytan-simplification-review', 'theo-slop-audit', 'theo-session-history'],
      },
    ],
  },
]
