import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { cautionPrefix, copyLabel, noteParts, opening } from '../src/provenance.ts'

const { curator } = JSON.parse(readFileSync(new URL('../src/visuals.json', import.meta.url)))
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export const title = 'Dadhichi · AI prompts, agent skills and coding workflows'
export const description = 'Check what your coding agent built. Explore prompts, skills and workflows from developers and AI teams, with links to the original sources.'

// Stop at a sentence when one fits. Otherwise stop at a word and show that the text continues.
export function summarize(text, limit = 160) {
  text = noteParts(text).map(part => part.text).join('').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
  if (/[:;,]$/.test(text)) text = text.slice(0, -1) + '…'
  else if (!/[.!?…]["”')]?$/.test(text)) text += '.'
  if (text.length <= limit) return text
  const sentence = text.slice(0, limit).match(/^.{90,}[.!?](?= )/)
  return sentence ? sentence[0] : text.slice(0, limit - 1).replace(/\W*\s\S*$/, '') + '…'
}

export function metadata(base, indexable, path = '', heading = title, summary = description, work) {
  const url = escape(base + path)
  const image = escape(base + 'brand/dadhichi-og.png?v=relay-d')
  const alt = 'Dadhichi Relay D — Learn how they work. Check what your coding agent built. Explore prompts and skills.'
  const schema = {
    '@context': 'https://schema.org', '@type': path ? (/^(creators\/|prompts\/$|playbooks\/$)/.test(path) ? 'CollectionPage' : 'WebPage') : 'WebSite',
    name: path ? heading : 'Dadhichi', url: base + path, description: summary, inLanguage: 'en',
    publisher: { '@type': 'Organization', name: 'Dadhichi', url: base, logo: base + 'brand/icon-512.png' },
    ...(work && { mainEntity: work }),
  }
  return `<title>${escape(heading)}</title>
    <meta name="description" content="${escape(summary)}" />
    <meta name="robots" content="${indexable ? 'index,follow,max-image-preview:large' : 'noindex,nofollow'}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Dadhichi" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escape(heading)}" />
    <meta property="og:description" content="${escape(summary)}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:alt" content="${alt}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escape(heading)}" />
    <meta name="twitter:description" content="${escape(summary)}" />
    <meta name="twitter:image" content="${image}" />
    <meta name="twitter:image:alt" content="${alt}" />
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`
}

// Use the app's own typefaces and colours, so a change to the theme reaches these pages too.
const theme = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8')
function rule(pattern) {
  const match = theme.match(pattern)
  if (!match) throw Error('theme.css no longer has ' + pattern)
  return match[1]
}
const styles = theme.match(/@font-face \{[^}]+\}/g).join('\n').replaceAll("url('/fonts/", "url('../fonts/") + `
:root{${rule(/:root \{([^}]+)\}/)}${rule(/\[data-theme='light'\] \{([^}]+)\}/)}${rule(/:root,\n\[data-theme\] \{([^}]+)\}/)}}
[data-theme=dark]{${rule(/\[data-theme='dark'\] \{([^}]+)\}/)}}
*{box-sizing:border-box}::selection{background:color-mix(in srgb,var(--accent) 24%,transparent)}
body{max-width:760px;margin:auto;padding:32px 6vw 72px;box-sizing:content-box;background:var(--bg);color:var(--ink);font:17px/1.6 var(--ui);overflow-wrap:anywhere;-webkit-font-smoothing:antialiased}
header,li a{display:flex;align-items:center;gap:12px}header{justify-content:space-between;margin-bottom:64px}
header a:first-child,h1{font:520 clamp(36px,6vw,60px)/1.06 var(--display);letter-spacing:-.042em;margin-bottom:12px;text-wrap:balance}
header a:first-child{font-size:26px;letter-spacing:-.035em;display:flex;gap:8px;align-items:center;margin:0}
.on-light{display:var(--on-light)}.on-dark{display:var(--on-dark)}
a{color:inherit;text-decoration:none}a:hover,a:focus-visible{text-decoration:underline}
a:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
p{max-width:60ch;color:var(--muted)}p a{color:var(--ink)}
ul{list-style:none;padding:0;margin-top:32px}li{border-top:1px solid var(--line);padding:16px 0}li a{font-weight:550}li small{font-weight:400;color:var(--muted)}
li a:after{content:"↗";color:var(--accent);margin-left:auto}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--surface);border:1px solid var(--line);padding:24px;border-radius:12px;font:15px/1.7 var(--mono);font-variant-ligatures:none}
.use{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;max-width:none}
.use a{display:inline-flex;align-items:center;min-height:44px}
.use button{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:var(--ink);color:var(--bg);font:550 15px var(--ui);cursor:pointer}
.use button:hover{background:color-mix(in srgb,var(--ink) 86%,var(--surface))}
.use button[hidden]{display:none}.use [role=status]{font-size:14px}.use [role=status]:not(:empty){flex-basis:100%}
footer{margin-top:56px;padding-top:24px;border-top:1px solid var(--line);font-size:14px}
p a,footer a{text-decoration:underline;text-underline-offset:3px}
.portrait{border-radius:50%;object-fit:cover;background:#fff;outline:1px solid var(--edge);outline-offset:-1px;vertical-align:middle;margin-right:6px}
h1 .portrait{margin-right:16px}
aside{border-left:3px solid var(--accent);padding:8px 18px}
`
const stylesheet = 'assets/pages-' + createHash('sha256').update(styles).digest('hex').slice(0, 10) + '.css'

// The button stays hidden until this runs, because it can do nothing without JavaScript.
const copyScript = `<script>
document.querySelectorAll('button[data-copy]').forEach(function(button) {
  var pre = document.querySelector('pre'), status = document.querySelector('[role=status]')
  button.hidden = false
  button.onclick = function() {
    var text = (button.dataset.prefix || '') + pre.textContent
    new Promise(function(done) { done(navigator.clipboard.writeText(text)) }).then(function() {
      status.textContent = 'Copied. Paste it into your AI app.'
    }, function() {
      getSelection().selectAllChildren(pre)
      status.textContent = 'Clipboard unavailable. The prompt is selected below, so you can copy it yourself.'
    })
  }
})
</script>`
const link = (href, text) => `<a href="${escape(href)}">${escape(text)}</a>`
const noteHtml = note => noteParts(note).map(part => part.href ? link(part.href, part.text) : escape(part.text)).join('')

export function discovery(data, base, emit, contact) {
  if (!data.meta.publicRelease) {
    emit('robots.txt', 'User-agent: *\nDisallow: /\n')
    return
  }
  const report = /^https:\/\//.test(contact) ? contact : /^[^@\s]+@[^@\s]+$/.test(contact) ? 'mailto:' + contact : ''
  const paths = ['']
  const portraits = new Map(data.engineers.map(p => [p.account, p.avatar]))
  function portrait(src, root, size, backup = src?.replace('assets/avatars/', 'assets/backup/avatars/')) {
    if (!src) return ''
    return `<img class="portrait" loading="lazy" src="${root}${escape(src)}" data-backup="${root}${escape(backup)}" width="${size}" height="${size}" alt="">`
  }
  emit(stylesheet, styles)
  function publish(path, name, summary, body, root, work) {
    if (!/^(creators|playbooks|prompts)\/(?:[\w-][\w.-]*\/)?$/.test(path)) throw Error('Invalid directory path')
    paths.push(path)
    emit(path + 'index.html', document(metadata(base, true, path, name + ' · Dadhichi', summarize(summary), work), body, root))
  }
  function document(head, body, root) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<link rel="icon" href="${root}brand/favicon.svg?v=relay-d">
<script>try{if(localStorage.getItem('dadhichi.mode')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}</script>
<link rel="stylesheet" href="${root}${stylesheet}">
<script>
document.addEventListener('error', function(event) {
  const img = event.target
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('portrait')) return
  const backup = img.dataset.backup
  delete img.dataset.backup
  if (backup) img.src = backup
  else img.remove()
}, true)
</script></head><body><header><a href="${root}">${['light', 'dark'].map(mode =>
  `<img class="on-${mode}" src="${root}brand/dadhichi-mark-plain-${mode}.svg?v=relay-d" width="32" height="32" alt="">`).join('')}Dadhichi</a>
<a href="${root}#/verify">Verify a change ↗</a></header><main>${body}</main>
<footer>Curated by <a href="${escape(curator.github.source)}">${portrait(curator.x.src, root, 22, curator.github.src)}@0xReso</a>${report ? ` · <a href="${escape(report)}">Enquiries, corrections and removal requests</a>` : ''}</footer></body></html>`
  }
  const people = new Map(data.engineers.map(p => [p.account, p]))
  const entries = new Map(data.prompts.filter(p => p.status === 'current').map(p => [p.id, p]))
  for (const p of entries.values()) {
    const { licence, reason, label } = p.provenance
    const local = /^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(licence.url)
    if (!/^https:\/\//.test(p.source) || !(local || /^https:\/\//.test(licence.url)) ||
        !['MIT', 'Apache 2.0'].includes(licence.name)) throw Error('Unreviewed source ' + p.id)
    const caution = p.export?.caution?.text
    const person = people.get(p.account)
    const licenceUrl = new URL(licence.url, base).href
    publish('prompts/' + p.id + '/', p.title + ' — ' + p.author,
      `${p.title} by ${p.author}. ${opening(p.prompt) || reason}`,
      `<a href="../../creators/${encodeURIComponent(p.account)}/">← ${portrait(portraits.get(p.account), '../../', 28)}${escape(p.author)}</a>
      <h1>${escape(p.title)}</h1>
      <p>By ${escape(p.author)} · ${escape(label)} · <a href="${escape(p.source)}">Original source</a> · <a href="${local ? '../../' : ''}${escape(licence.url)}">${escape(licence.name)}</a></p>
      <p>${escape(reason)}</p>${p.note ? `<p>${noteHtml(p.note)}</p>` : ''}
      ${caution ? `<aside><strong>Caution</strong> ${escape(caution)}</aside>` : ''}
      <p class="use"><button type="button" hidden data-copy data-prefix="${escape(cautionPrefix({ caution }))}">${copyLabel({ caution, provenance: p.provenance })}</button>
      <a href="../../#/library?id=${encodeURIComponent(p.id)}">Open in the reader →</a><span role="status"></span></p>
      <pre>\n${escape(p.prompt)}</pre>${copyScript}`, '../../', {
        '@type': 'CreativeWork', name: p.title, isBasedOn: p.source, license: licenceUrl,
        author: { '@type': person.tier === 'lab' ? 'Organization' : 'Person', name: p.author, url: base + 'creators/' + p.account + '/' },
      })
  }
  const books = []
  for (const book of data.playbooks) {
    books.push(`<li><a href="./${book.id}/">${escape(book.problem)}</a></li>`)
    const advice = book.entries.map(e => {
      const href = entries.has(e.promptId) ? '../../prompts/' + encodeURIComponent(e.promptId) + '/' :
        '../../#/library?view=originals&amp;id=' + encodeURIComponent(e.promptId)
      return `<li><a href="${href}">${escape(e.angle)} · ${escape(e.engineerName)}</a><p>${escape(e.takeaway)}</p></li>`
    })
    publish('playbooks/' + book.id + '/', book.problem, book.symptom,
      `<a href="../">← Playbooks</a><h1>${escape(book.problem)}</h1><p>${escape(book.symptom)}</p>
      <aside>${escape(book.consensusRule)}</aside><ul>${advice.join('')}</ul>`, '../../')
  }
  publish('playbooks/', 'Coding agent playbooks', 'Compare approaches to common coding agent problems.',
    `<h1>Coding agent playbooks</h1><ul>${books.join('')}</ul>`, '../')
  publish('prompts/', 'Prompt index', 'Every current prompt and agent skill in Dadhichi, with its author.',
    `<h1>Prompt index</h1><ul>${Array.from(entries.values(), p =>
      `<li><a href="./${encodeURIComponent(p.id)}/"><span>${escape(p.title)}<br><small>${escape(p.author)}</small></span></a></li>`).join('')}</ul>`, '../')
  const rows = []
  for (const person of data.engineers) {
    const id = person.account
    if (!/^[\w-][\w.-]*$/.test(id)) throw Error('Invalid profile path')
    const prompts = person.promptIds.map(i => entries.get(i)).filter(Boolean)
    const linked = (person.linkedPrompts ?? []).map(item => {
      if (!/^https:\/\/x\.com\/\w+\/status\/\d+$/.test(item.url)) throw Error('Invalid post URL')
      return `<li><a href="${escape(item.url)}">${escape(item.title)} ↗</a><p>${escape(item.summary)}</p></li>`
    }).join('')
    if (!prompts.length && !linked) continue
    const name = escape(person.name)
    const bio = person.bio || person.role
    rows.push(`<li><a href="./${id}/">${portrait(person.avatar, '../', 36)}${name}</a></li>`)
    publish('creators/' + id + '/', person.name + ' — AI prompts and workflows',
      person.name + ' — ' + bio,
      `<a href="../">← Creator directory</a><h1>${portrait(person.avatar, '../../', 60)}${name}</h1><p>${escape(bio)}</p>
      <ul>${linked}${prompts.map(p => `<li><a href="../../prompts/${encodeURIComponent(p.id)}/">${escape(p.title)}</a></li>`).join('')}</ul>
      <a href="../../#/library?creator=${id}">Open in Creator Studio →</a>`, '../../')
  }
  const intro = 'Browse AI prompts and agent workflows by the people and teams who shared them.'
  publish('creators/', 'Creator directory', intro, `<h1>Creator directory</h1><p>${intro} <a href="../prompts/">Browse prompts →</a> <a href="../playbooks/">Browse playbooks →</a></p><ul>${rows.join('')}</ul>`, '../')
  // GitHub Pages serves this for any missing address at any depth, so its links start at the site root.
  const home = new URL(base).pathname
  emit('404.html', document(metadata(base, false, '404.html', 'Page not found · Dadhichi', 'This page isn’t in the library.'),
    `<h1>This page isn’t in the library</h1><p>The link may be old, or the entry may have been removed.</p>
    <ul>${[['prompts/', 'Browse prompts'], ['creators/', 'Browse creators'], ['playbooks/', 'Browse playbooks'], ['', 'Search from the home page']]
      .map(([path, text]) => `<li><a href="${home}${path}">${text}</a></li>`).join('')}</ul>`, home))
  emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map(path => '<url><loc>' + escape(base + path) + '</loc></url>').join('\n') + '</urlset>')
  emit('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + base + 'sitemap.xml\n')
}
