export const HOME_COPY = {
  heading: { plain: 'Learn how', italic: 'they work.' },
  intro: 'Dadhichi shows how great creators use AI, and lets you copy the prompts they shared.',
  buttonLabel: 'Find your problem',
  appHref: '#/library?view=playbooks',
  staticHref: './playbooks/',
  smallLine: (prompts: number, creators: number) =>
    `${prompts} prompts from ${creators} creators. Shared by the people who use them.`,
  picks: [
    {
      id: 'anthropic-frontend-design',
      reason: 'Start with what makes your product distinct. Let that guide the type, color, and layout.',
    },
    {
      id: 'openai-define-goal',
      reason: 'Before your agent starts, decide what success looks like and what evidence would prove it.',
    },
    {
      id: 'google-labs-code-enhance-prompt',
      reason: 'Turn a rough product idea into a detailed brief for Stitch.',
    },
    {
      id: 'danielmiessler-explain-code',
      reason: 'Paste a snippet after this prompt to unpack the code and the tools it uses.',
    },
    {
      id: 'notion-notion-meeting-intelligence',
      reason: 'Use your connected Notion workspace to prepare an agenda and a pre-read.',
    },
    {
      id: 'coreyhaines31-copy-editing',
      reason: 'Edit your landing page in seven passes. Check clarity first, then come back for voice and proof.',
    },
  ],
}
