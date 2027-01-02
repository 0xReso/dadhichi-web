import { strToU8, zipSync } from 'fflate'

export const kitPath = 'kits/obsidian-ai-agents.zip'

// Only ship the reviewed catalog text and this example. Never package a local vault.
export function obsidianZip(data) {
  const { kit } = data.playbooks.find(b => b.id === 'obsidian-ai-agents')
  const [rules, ...tasks] = kit.resources
  const files = {}
  const write = (path, text) => {
    files['Obsidian Starter/' + path] = strToU8(text.trim() + '\n')
  }
  const links = tasks.map((r, i) => {
    const path = 'prompts/' + (i + 1) + ' ' + r.name
    if (!/^prompts\/[\w -]+$/.test(path)) throw Error('Invalid prompt filename')
    write(path + '.md', '# ' + r.name + '\n\n' + r.prompt + '\n\n---\n\nReference · [' + r.reference + '](' + r.url + ')')
    return '- [[' + path + '|' + r.name + ']] — ' + r.summary
  })
  write('AGENTS.md', '# Vault instructions\n\n' + rules.prompt)
  write('CLAUDE.md', '# Vault instructions\n\n@AGENTS.md')
  write('.cursor/rules/wiki.mdc', '---\nalwaysApply: true\n---\n\n' + rules.prompt)
  write('README.md', `# Read your first source

Open this folder as a vault in Obsidian and as a project in T3 Code, Codex, Claude Code or Cursor. Open [[index|the index]] in Obsidian. Keep [[AGENTS|the vault instructions]] open in your editor.

## Try a question

> Which part of the reading room can I use on Saturday? Follow the index, cite the original heading and tell me what the source leaves out. Keep this answer in chat.

Follow the citation to [[raw/Reading room#Hours|the original hours]]. Check the difference between access to the room and access to the desk.

## Add your own README

1. Copy one project README into raw/ under a descriptive name. Leave the original in its repository.
2. Pick an instruction below and give your agent the filename.
3. Review its proposed changes. Check the links in the resulting note and the entry in [[log|the change log]].

${links.join('\n')}

## Check your wiki

> Review the index, notes and their sources. Report missing targets, pages without incoming links and claims that conflict. Give the smallest fix for each finding. Leave all files untouched.

These practice prompts adapt [${rules.reference}](${rules.url}) and draw on the [Obsidian skills](https://github.com/obsidianmd/obsidian-skills). The reading room is a fictional example.`)
  write('raw/Reading room.md', '# Reading room\n\n## Hours\n\nThe room opens every day from 9 am to 6 pm. The lending desk opens Monday through Friday from 10 am to 4 pm.')
  write('wiki/Weekend visits.md', '# Weekend visits\n\nYou can read in the room on Saturday and Sunday from 9 am to 6 pm. The lending desk is closed both days. See [[raw/Reading room#Hours|Reading room hours]].\n\n## Open question\n\nCan I return a book when the desk is closed? The notice does not say.')
  write('index.md', '# Wiki index\n\n- [[wiki/Weekend visits|Weekend visits]] — When you can read and borrow books.\n\n[[README|Start here]] · [[log|Change log]]')
  write('log.md', '# Change log\n\n- Example · Linked [[raw/Reading room]] to [[wiki/Weekend visits]] and added it to [[index]].')
  // ZIP stores local wall time. Fix it so the same kit builds identically in CI and locally.
  return zipSync(files, { mtime: new Date(2027, 0, 2) })
}
