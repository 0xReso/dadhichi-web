import { HOME_COPY } from '../src/home-copy.ts'
import { OPEN_SOURCE } from '../src/open-source.ts'
import { isTheoPost } from './theo.mjs'
import { COLLECTIONS, GUIDES, collectionForRegime } from './editorial.mjs'
import { escapeHtml as escape, renderMarkdown } from './markdown.mjs'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { cautionPrefix, copyLabel, noteParts, opening, publicRepo, showDate } from '../src/provenance.ts'

export const title = 'AI Prompt Library by Creator — Prompts & Workflows | Dadhichi'
export const brandDefinition =
  'Dadhichi is a free AI prompt library organized by creator, with an open-source app. Every entry links to its original source.'
export function description(prompts, creators) {
  return `Browse ${prompts} AI prompts and workflows by creator. Source-linked entries from Garry Tan, Addy Osmani, Paul Bakaus, Daniel Miessler and ${creators - 4} more creators.`
}

// Hand-edited dates of last meaningful template change per page family (never use the build clock).
export const TEMPLATE_DATES = {
  home: '2026-12-29',
  about: '2026-12-29',
  creatorsIndex: '2026-12-29',
  creatorProfile: '2026-12-29',
  guidesIndex: '2026-12-29',
  guide: '2026-12-29',
}

function maxDate(...dates) {
  return dates.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().at(-1) || '2026-12-27'
}

const ORG_ID = (base) => base + '#organization'
const SITE_ID = (base) => base + '#website'

const organizationRef = (base) => ({
  '@type': 'Organization',
  '@id': ORG_ID(base),
  name: 'Dadhichi',
  url: base,
  logo: {
    '@type': 'ImageObject',
    url: base + 'brand/icon-512.png',
    width: 512,
    height: 512,
  },
  sameAs: [publicRepo],
})

function ogAsset(base, ogKey, altText) {
  const rel = ogKey && existsSync(new URL(`../public/brand/og/${ogKey}.png`, import.meta.url))
    ? `brand/og/${ogKey}.png${ogKey === 'home' ? '?v=2' : ''}`
    : 'brand/dadhichi-og.png?v=2'
  return {
    url: base + rel,
    alt: altText || 'Dadhichi. Discover AI prompts by creator.',
  }
}

// Stop at a sentence when one fits. Otherwise stop at a word and show that the text continues.
export function summarize(text, limit = 160) {
  text = noteParts(text)
    .map((part) => part.text)
    .join('')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (/[:;,]$/.test(text)) text = text.slice(0, -1) + '…'
  else if (!/[.!?…]["”')]?$/.test(text)) text += '.'
  if (text.length <= limit) return text
  const sentence = text.slice(0, limit).match(/^.{90,}[.!?](?= )/)
  return sentence ? sentence[0] : text.slice(0, limit - 1).replace(/\W*\s\S*$/, '') + '…'
}

function fitTitle(primary, suffix = ' | Dadhichi', max = 68) {
  const full = primary + suffix
  if (full.length <= max) return full
  const cut = primary.slice(0, Math.max(24, max - suffix.length - 1)).replace(/\s+\S*$/, '')
  return cut.replace(/[\s—–,:;-]+$/, '') + '…' + suffix
}

function breadcrumbSchema(base, items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: base + path,
    })),
  }
}

function breadcrumbHtml(root, items) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items
    .map(([name, path], i) =>
      i === items.length - 1
        ? `<li aria-current="page">${escape(name)}</li>`
        : `<li><a href="${root}${escape(path)}">${escape(name)}</a></li>`,
    )
    .join('')}</ol></nav>`
}

export function metadata(base, indexable, path = '', heading = title, summary = brandDefinition, options = {}) {
  const url = escape(base + path)
  const og = ogAsset(base, options.ogKey, options.ogAlt)
  const ogType = options.ogType || 'website'
  const schema = options.schema || {
    '@context': 'https://schema.org',
    '@type': path ? 'WebPage' : 'WebSite',
    '@id': path ? base + path + '#webpage' : SITE_ID(base),
    name: path ? heading : 'Dadhichi',
    url: base + path,
    description: summary,
    inLanguage: 'en',
    publisher: organizationRef(base),
    ...(path ? { isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base } } : {}),
  }
  const extra = (options.extraSchemas || [])
    .map((s) => `\n    <script type="application/ld+json">${JSON.stringify(s).replaceAll('<', '\\u003c')}</script>`)
    .join('')
  return `<title>${escape(heading)}</title>
    <meta name="description" content="${escape(summary)}" />
    <meta name="robots" content="${indexable ? 'index,follow,max-image-preview:large' : 'noindex,nofollow'}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="${escape(ogType)}" />
    <meta property="og:site_name" content="Dadhichi" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escape(heading)}" />
    <meta property="og:description" content="${escape(summary)}" />
    <meta property="og:image" content="${escape(og.url)}" />
    <meta property="og:image:alt" content="${escape(og.alt)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escape(heading)}" />
    <meta name="twitter:description" content="${escape(summary)}" />
    <meta name="twitter:image" content="${escape(og.url)}" />
    <meta name="twitter:image:alt" content="${escape(og.alt)}" />
    <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>${extra}`
}

// Use the app's own typefaces and colours, so a change to the theme reaches these pages too.
const theme = readFileSync(new URL('../src/theme.css', import.meta.url), 'utf8')
function rule(pattern) {
  const match = theme.match(pattern)
  if (!match) throw Error('theme.css no longer has ' + pattern)
  return match[1]
}
const styles =
  theme
    .match(/@font-face \{[^}]+\}/g)
    .join('\n')
    .replaceAll("url('/fonts/", "url('../fonts/") +
  `
:root{${rule(/:root \{([^}]+)\}/)}${rule(/\[data-theme='light'\] \{([^}]+)\}/)}${rule(/:root,\n\[data-theme\] \{([^}]+)\}/)}}
[data-theme=dark]{${rule(/\[data-theme='dark'\] \{([^}]+)\}/)}}
` + readFileSync(new URL('./pages.css', import.meta.url), 'utf8')
const stylesheet = 'assets/pages-' + createHash('sha256').update(styles).digest('hex').slice(0, 10) + '.css'

/** Opens every page's body. Text laid out before Manrope arrives wraps differently, then moves when it does,
 * so the first frame waits for the preloaded file. After three seconds it shows the page regardless. */
export const fontWait = `<script>
if (document.fonts && !document.fonts.check('1em Manrope')) {
  document.documentElement.style.background = 'var(--bg)'
  document.body.hidden = true
  var show = function() { document.body.hidden = false; document.documentElement.style.background = '' }
  document.fonts.load('1em Manrope').then(show, show)
  setTimeout(show, 3000)
}
</script>`

// The button stays hidden until this runs, because it can do nothing without JavaScript.
const copyScript = `<script>
document.querySelectorAll('button[data-copy]').forEach(function(button) {
  var scope = button.closest('details') || document
  var pre = scope.querySelector('pre[data-raw-prompt]') || scope.querySelector('pre')
  var status = scope.querySelector('[role=status]')
  button.hidden = false
  button.onclick = function() {
    var text = (button.dataset.prefix || '') + pre.textContent
    new Promise(function(done) { done(navigator.clipboard.writeText(text)) }).then(function() {
      status.textContent = 'Copied. Paste it into your AI app.'
    }, function() {
      var details = pre.closest('details')
      if (details) details.open = true
      getSelection().selectAllChildren(pre)
      status.textContent = 'Clipboard unavailable. The prompt is selected below, so you can copy it yourself.'
    })
  }
})
</script>`

const link = (href, text) => `<a href="${escape(href)}" rel="noopener noreferrer">${escape(text)}</a>`
function kitHtml(book) {
  const { kit } = book
  if (!kit) return ''
  return `<section aria-labelledby="kit-title" class="vault-kit">
    <h2 id="kit-title">${escape(kit.title)}</h2>
    <p>${escape(kit.intro)}</p>
    <p class="use"><a download href="../../kits/${encodeURIComponent(book.id)}.zip">Download vault (.zip)</a></p>
    <p class="eyebrow">Adapted practice prompts</p>
    ${kit.resources.map((r, i) => `<details class="raw-source">
      <summary>${String(i + 1).padStart(2, '0')} · ${escape(r.name)}</summary>
      <p>${escape(r.summary)}</p>
      <pre>${escape(r.prompt)}</pre>
      <p class="use"><button type="button" hidden data-copy>Copy instructions</button>
        ${link(r.url, r.reference)}<span role="status"></span></p>
    </details>`).join('')}
  </section>${copyScript}`
}

const noteHtml = (note) => noteParts(note).map((part) => (part.href ? link(part.href, part.text) : escape(part.text))).join('')

const provenanceExplanation = {
  'Exact text': 'Verbatim creator-authored text from the original public source.',
  Excerpt: 'Verified excerpt from a longer creator-authored source.',
  Composite: 'Verified composite assembled from the creator’s original source files.',
  Adaptation: 'Adapted workflow referencing the creator’s original source.',
}

function isoDate(value, fallback = '2026-12-27') {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  return fallback
}

export function isProfileUrl(val) {
  if (typeof val !== 'string' || !/^https:\/\//.test(val)) return false
  let url
  try {
    url = new URL(val)
  } catch {
    return false
  }
  if (url.search || url.hash) return false
  const host = url.hostname.replace(/^www\./, '').toLowerCase()
  const segments = url.pathname.split('/').filter(Boolean)
  if (host === 'github.com' || host === 'x.com' || host === 'twitter.com') {
    return segments.length === 1
  }
  return segments.length === 0
}

function sameAsLinks(person) {
  const urls = []
  for (const val of Object.values(person.links || {})) {
    if (isProfileUrl(val) && !urls.includes(val)) urls.push(val)
  }
  return urls
}

export function validateGuideQuotes(guides, entries) {
  for (const guide of guides) {
    const quotes = [
      ...(guide.quotes || []),
      ...(guide.sections || []).flatMap((sec) => sec.quotes || []),
    ]
    for (const q of quotes) {
      const p = entries.get(q.promptId)
      if (!p) throw Error(`Guide ${guide.slug} quotes missing prompt ${q.promptId}`)
      if (typeof q.text !== 'string' || !q.text.trim()) {
        throw Error(`Guide ${guide.slug} has empty quote for ${q.promptId}`)
      }
      if (/[`]|\*\*|\btested\b/i.test(q.text)) {
        throw Error(`Guide ${guide.slug} quote contains forbidden syntax or wording: ${q.text}`)
      }
      if (!p.prompt.includes(q.text)) {
        throw Error(`Guide ${guide.slug} quote is not an exact substring of ${q.promptId}: ${q.text}`)
      }
    }
  }
}

function externalLinkLabel(key, url) {
  if (key === 'github') return 'GitHub'
  if (key === 'x') return 'X (Twitter)'
  if (key === 'web' || key === 'website') return 'Website / Source'
  if (key === 'skills') return 'Skills repository'
  if (key === 'superpowers') return 'Superpowers repository'
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return key
  }
}

/** What the interactive parts of Home hold, for readers and crawlers without JavaScript. The page itself is prerendered. */
export function homeStaticHtml(data) {
  const entries = new Map(data.prompts.filter((p) => p.status === 'current').map((p) => [p.id, p]))
  const activeCreators = data.engineers.filter((e) => e.promptIds.some((id) => entries.has(id)))
  const people = new Map(activeCreators.map((e) => [e.account, e]))
  const featuredAccounts = ['poteto', 'mattpocockuk', 'obra', 'emilkowalski_', 'pbakaus', 'garrytan', 'steipete', 'addyosmani', 'theo', 'steveklabnik']
    .map((id) => people.get(id))
    .filter(Boolean)
  const { picks } = HOME_COPY
  return `<section class="boot-overview" aria-label="Dadhichi creator-first workflow library">
  <div class="boot-grid">
    <div>
      <h2>Featured workflows</h2>
      <ul>${picks.map(({ id, reason }) => {
        const p = entries.get(id)
        if (!p) throw Error('Missing Home pick ' + id)
        return `<li><a href="./prompts/${encodeURIComponent(id)}/"><strong>${escape(p.title)}</strong> · ${escape(p.author)}</a> — ${escape(p.export?.caution?.text || reason)}</li>`
      }).join('')}</ul>
    </div>
    <div>
      <h2>Featured creators</h2>
      <ul>${featuredAccounts.map(e =>
        `<li><a href="./creators/${encodeURIComponent(e.account)}/"><strong>${escape(e.name)}</strong> (${escape(e.handle)}) — ${escape(e.role)}</a></li>`
      ).join('')}</ul>
    </div>
  </div>
</section>`
}

function navigation(root, activeSection = '') {
  const items = [['playbooks/', 'Playbooks'], ['creators/', 'Creators'], ['prompts/', 'Library']]
  const links = items.map(([href, label]) =>
    `<a href="${root}${href}"${activeSection === href ? ' aria-current="page"' : ''}>${label}</a>`,
  )
  return `<nav aria-label="Main">${links.join('')}<a href="${root}#/search">Search</a></nav>`
}

function footerLinks(root) {
  return `<a href="${root}collections/">Collections</a><a href="${root}guides/">Guides</a><a href="${root}about/">About</a>`
}

export function homeMetadata(base, data) {
  const indexable = Boolean(data.meta.publicRelease)
  const currentEntries = new Map(data.prompts.filter((p) => p.status === 'current').map((p) => [p.id, p]))
  const activeCreators = data.engineers.filter((e) => e.promptIds.some((id) => currentEntries.has(id)))
  const summary = description(currentEntries.size, activeCreators.length)
  const homeDate = maxDate(
    ...Array.from(currentEntries.values(), (p) => isoDate(p.provenance?.date, '')),
    ...activeCreators.map((e) => isoDate(e.latestDate, '')),
    ...data.playbooks.map(b => b.updated),
    ...GUIDES.map((g) => isoDate(g.updated || g.published, '')),
    isoDate(data.meta.builtAt, '2026-12-27'),
    TEMPLATE_DATES.home,
  )
  const siteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': SITE_ID(base),
    name: 'Dadhichi',
    alternateName: 'Dadhichi AI Workflow Library',
    url: base,
    description: brandDefinition,
    inLanguage: 'en',
    dateModified: homeDate,
    publisher: organizationRef(base),
    about: {
      '@type': 'Thing',
      name: 'Creator AI workflows, prompts and developer techniques',
    },
  }
  return metadata(base, indexable, '', title, summary, {
    ogKey: 'home',
    schema: siteSchema,
  })
}

export function discovery(data, base, emit, contact) {
  if (!data.meta.publicRelease) {
    emit('robots.txt', 'User-agent: *\nDisallow: /\n')
    return
  }

  const report = /^https:\/\//.test(contact) ? contact : /^[^@\s]+@[^@\s]+$/.test(contact) ? 'mailto:' + contact : ''
  const defaultDate = isoDate(data.meta.builtAt, '2026-12-27')
  const people = new Map(data.engineers.map((p) => [p.account, p]))
  const entries = new Map(data.prompts.filter((p) => p.status === 'current').map((p) => [p.id, p]))
  const activeCreatorCount = data.engineers.filter((e) => e.promptIds.some((id) => entries.has(id))).length
  const playbooksById = new Map(data.playbooks.map((b) => [b.id, b]))
  const latestPromptDate = maxDate(
    ...Array.from(entries.values(), (p) => isoDate(p.provenance?.date, '')),
    ...data.engineers.map((e) => isoDate(e.latestDate, '')),
    defaultDate,
  )
  const latestPlaybookDate = maxDate(latestPromptDate, ...data.playbooks.map(b => b.updated))
  const latestCatalogDate = maxDate(
    latestPlaybookDate,
    ...GUIDES.map((g) => isoDate(g.updated || g.published, '')),
  )
  const homeDate = maxDate(latestCatalogDate, TEMPLATE_DATES.home)

  // Map promptId -> playbook appearances, and creatorAccount -> playbook appearances
  const promptPlaybooks = new Map()
  const creatorPlaybooks = new Map()
  for (const book of data.playbooks) {
    for (const item of book.entries) {
      if (!promptPlaybooks.has(item.promptId)) promptPlaybooks.set(item.promptId, [])
      promptPlaybooks.get(item.promptId).push({ book, item })
      if (item.account) {
        if (!creatorPlaybooks.has(item.account)) creatorPlaybooks.set(item.account, [])
        if (!creatorPlaybooks.get(item.account).some((x) => x.book.id === book.id)) {
          creatorPlaybooks.get(item.account).push({ book, item })
        }
      }
    }
  }

  const sitemapEntries = [{ path: '', lastmod: homeDate }]

  function portrait({ avatar: src, tier }, root, size, backup = src?.replace('assets/avatars/', 'assets/backup/avatars/')) {
    if (!src) return ''
    return `<img class="portrait${tier === 'lab' ? ' org' : ''}" loading="lazy" decoding="async" src="${root}${escape(src)}" data-backup="${root}${escape(backup)}" width="${size}" height="${size}" alt="">`
  }

  emit(stylesheet, styles)

  function document(head, body, root, activeSection = '') {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${head}
<link rel="icon" href="${root}brand/favicon.svg?v=relay-d">
<link rel="alternate" type="application/atom+xml" title="Dadhichi — Creator AI Workflows" href="${root}feed.xml">
<meta name="color-scheme" content="light">
<script>try{if(localStorage.getItem('dadhichi.mode')!=='light'){document.documentElement.dataset.theme='dark';document.querySelector('meta[name=color-scheme]').content='dark'}}catch(e){}</script>
<script>if(location.hostname==='dadhichi.works'||location.hostname==='www.dadhichi.works'){(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script','zzroq5x194');}</script>
<link rel="preload" href="${root}fonts/manrope.woff2" as="font" type="font/woff2" crossorigin>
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
</script></head><body>${fontWait}<header><a class="brand" href="${root}">${['light', 'dark']
      .map(
        (mode) =>
          `<img class="on-${mode}" src="${root}brand/dadhichi-mark-plain-${mode}.svg?v=relay-d" width="30" height="30" alt="">`,
      )
      .join('')}Dadhichi</a>
${navigation(root, activeSection)}</header><main>${body}</main>
<footer><a href="${escape(publicRepo)}" rel="noopener noreferrer" title="${escape(OPEN_SOURCE.linkTitle)}" aria-label="${escape(`${OPEN_SOURCE.label} — ${OPEN_SOURCE.linkTitle}`)}">${escape(OPEN_SOURCE.label)}</a>${footerLinks(root)}${report ? `<a href="${escape(report)}" rel="noopener noreferrer">Corrections &amp; removals</a>` : ''}</footer></body></html>`
  }

  function publish(path, heading, summary, body, root, options = {}) {
    if (!/^(creators|playbooks|prompts|collections|guides|about)\/(?:[\w-][\w.-]*\/)?$/.test(path)) {
      throw Error('Invalid directory path: ' + path)
    }
    const section = path.split('/')[0] + '/'
    sitemapEntries.push({ path, lastmod: options.lastmod || defaultDate })
    emit(
      path + 'index.html',
      document(
        metadata(base, true, path, heading, summarize(summary), {
          ogKey: options.ogKey,
          ogAlt: options.ogAlt,
          ogType: options.ogType,
          schema: options.schema,
          extraSchemas: options.extraSchemas,
        }),
        body,
        root,
        section,
      ),
    )
  }

  // Group creators & prompts by discipline collection
  const collectionCreators = new Map(COLLECTIONS.map((c) => [c.slug, []]))
  const collectionPrompts = new Map(COLLECTIONS.map((c) => [c.slug, []]))
  for (const person of data.engineers) {
    const col = collectionForRegime(person.regime)
    collectionCreators.get(col.slug).push(person)
  }
  for (const p of entries.values()) {
    const col = collectionForRegime(p.regime)
    collectionPrompts.get(col.slug).push(p)
  }

  // 1. Individual Workflow / Prompt Pages (/prompts/<id>/)
  for (const p of entries.values()) {
    const { licence, reason, label } = p.provenance
    const local = /^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(licence.url)
    const social = isTheoPost(p)
    if (
      !social &&
      (!/^https:\/\//.test(p.source) ||
        !(local || /^https:\/\//.test(licence.url)) ||
        !['MIT', 'Apache 2.0'].includes(licence.name))
    ) {
      throw Error('Unreviewed source ' + p.id)
    }
    const person = people.get(p.account)
    if (!person) throw Error('Missing creator for prompt ' + p.id)
    const caution = p.export?.caution?.text
    const licenceUrl = social ? undefined : new URL(licence.url, base).href
    const verifiedDate = isoDate(p.provenance.date, defaultDate)
    const col = collectionForRegime(p.regime)
    const creatorUrl = base + 'creators/' + encodeURIComponent(p.account) + '/'
    const pageUrl = base + 'prompts/' + encodeURIComponent(p.id) + '/'

    const pbLinks = promptPlaybooks.get(p.id) || []
    const siblingPrompts = person.promptIds
      .filter((id) => id !== p.id)
      .map((id) => entries.get(id))
      .filter(Boolean)
      .slice(0, 5)
    const relatedSamePlaybook = pbLinks
      .flatMap(({ book }) => book.entries.map((e) => entries.get(e.promptId)))
      .filter((other) => other && other.id !== p.id && other.account !== p.account)
    const uniqueRelated = [...new Map(relatedSamePlaybook.map((x) => [x.id, x])).values()].slice(0, 4)

    const pageTitle = fitTitle(`${p.title} by ${person.name}`, ' | Dadhichi')
    const descBase = pbLinks.length
      ? `${p.title} by ${p.author}. Addresses: ${pbLinks[0].book.problem}. ${pbLinks[0].item.takeaway}`
      : `${p.title} by ${p.author} (${person.handle}). ${opening(p.prompt) || reason}`
    const summaryText = summarize(descBase)

    const crumbs = [
      ['Home', ''],
      ['Creators', 'creators/'],
      [person.name, `creators/${p.account}/`],
      [p.title, `prompts/${p.id}/`],
    ]

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': pageUrl + '#webpage',
      name: pageTitle,
      url: pageUrl,
      description: summaryText,
      inLanguage: 'en',
      dateModified: verifiedDate,
      isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
      publisher: organizationRef(base),
      breadcrumb: breadcrumbSchema(base, crumbs),
      mainEntity: {
        '@type': 'CreativeWork',
        '@id': pageUrl + '#work',
        name: p.title,
        description: summaryText,
        inLanguage: 'en',
        isBasedOn: p.source,
        dateModified: verifiedDate,
        ...(licenceUrl ? { license: licenceUrl } : {}),
        author: {
          '@type': person.tier === 'lab' ? 'Organization' : 'Person',
          ...(p.author === person.name ? { '@id': creatorUrl + '#creator' } : {}),
          name: p.author,
          url: creatorUrl,
        },
      },
    }

    const provenanceDetail = social
      ? 'Public social post by the creator · License not specified · Linked directly to the original post.'
      : provenanceExplanation[label] || reason

    const playbookBlock = pbLinks.length
      ? `<section class="panel" aria-labelledby="when-to-use">
        <p class="eyebrow">Problem &amp; when to use (Dadhichi editorial context)</p>
        <h2 id="when-to-use" style="margin-top:0">${escape(pbLinks[0].book.problem)}</h2>
        <p><strong>Creator’s angle:</strong> ${escape(pbLinks[0].item.angle)}.</p>
        <p><strong>When to reach for this:</strong> ${escape(pbLinks[0].item.takeaway)}</p>
        <p><a href="../../playbooks/${encodeURIComponent(pbLinks[0].book.id)}/">Compare approaches in the playbook →</a></p>
      </section>`
      : ''

    const editorialNote = p.note
      ? `<section class="panel" aria-label="Editorial notes"><p class="eyebrow">Editorial note (Dadhichi)</p><p>${noteHtml(p.note)}</p></section>`
      : ''

    const renderedBody = renderMarkdown(p.prompt)

    const moreByCreator = siblingPrompts.length
      ? `<h2>More workflows from ${escape(person.name)}</h2>
      <ul class="list">${siblingPrompts
        .map(
          (other) =>
            `<li><a class="row" href="../${encodeURIComponent(other.id)}/"><span>${escape(other.title)}<small>${escape(other.provenance.label)} · ${escape(showDate(other.provenance.date) || other.regime)}</small></span></a></li>`,
        )
        .join('')}</ul>`
      : ''

    const relatedPeers = uniqueRelated.length
      ? `<h2>Related creator approaches</h2>
      <ul class="list">${uniqueRelated
        .map(
          (other) =>
            `<li><a class="row" href="../${encodeURIComponent(other.id)}/"><span>${escape(other.title)}<small>By ${escape(other.author)} · ${escape(other.regime)}</small></span></a></li>`,
        )
        .join('')}</ul>`
      : ''

    publish(
      'prompts/' + p.id + '/',
      pageTitle,
      summaryText,
      `${breadcrumbHtml('../../', crumbs)}
      <a class="creator-byline" href="../../creators/${encodeURIComponent(p.account)}/">${portrait(person, '../../', 28)}${escape(person.name)} (${escape(person.handle)})</a>
      <h1>${escape(p.title)}</h1>
      <p class="meta">By ${escape(p.author)} · ${escape(label)} · <a href="${escape(p.source)}" rel="noopener noreferrer">Original source</a> · ${social ? 'License not specified' : `<a href="${local ? '../../' : ''}${escape(licence.url)}"${local ? '' : ' rel="noopener noreferrer"'}>${escape(licence.name)}</a>`} · ${escape(p.provenance.dateLabel || 'Verified')} ${escape(showDate(verifiedDate) || verifiedDate)} · <a href="../../collections/${col.slug}/">${escape(col.name)}</a></p>
      <p class="use"><button type="button" hidden data-copy data-prefix="${escape(cautionPrefix({ caution }))}">${copyLabel({ caution, provenance: p.provenance })}</button>
      <a href="../../#/library?id=${encodeURIComponent(p.id)}">Open in interactive reader →</a><span role="status"></span></p>
      ${caution ? `<aside><strong>Caution (added by Dadhichi):</strong> ${escape(caution)}</aside>` : ''}
      <p>${escape(provenanceDetail)} ${escape(reason)}</p>
      ${playbookBlock}
      ${editorialNote}
      <h2>${social ? 'Documented prompt' : 'Workflow content'}</h2>
      <article class="workflow-body" aria-label="Formatted workflow content">${renderedBody}</article>
      <details class="raw-source"><summary>View raw verbatim copyable text</summary><pre data-raw-prompt>\n${escape(p.prompt)}</pre></details>
      ${moreByCreator}
      ${relatedPeers}
      ${copyScript}`,
      '../../',
      {
        lastmod: verifiedDate,
        ogKey: `creator-${p.account}`,
        ogAlt: `${p.title} by ${person.name} — documented AI workflow on Dadhichi`,
        ogType: 'article',
        schema,
      },
    )
  }

  // 2. Cross-Creator Playbooks (/playbooks/ and /playbooks/<id>/)
  const playbookRows = []
  for (const book of data.playbooks) {
    playbookRows.push(
      `<li><a class="row" href="./${encodeURIComponent(book.id)}/"><span>${escape(book.problem)}<small>${book.entries.length} creator approaches compared</small></span></a><p>${escape(book.symptom)}</p></li>`,
    )
    const bookUrl = base + 'playbooks/' + encodeURIComponent(book.id) + '/'
    const crumbs = [
      ['Home', ''],
      ['Playbooks', 'playbooks/'],
      [book.problem, `playbooks/${book.id}/`],
    ]
    const advice = book.entries.map((e) => {
      if (!entries.has(e.promptId)) throw Error(`Missing prompt ${e.promptId} in playbook ${book.id}`)
      const href = '../../prompts/' + encodeURIComponent(e.promptId) + '/'
      const creatorLink = e.account && people.has(e.account)
        ? ` · <a href="../../creators/${encodeURIComponent(e.account)}/">${escape(e.engineerName)}</a>`
        : ` · ${escape(e.engineerName)}`
      return `<li><a class="row" href="${href}">${escape(e.angle)}</a><p><strong>${escape(e.title || e.angle)}</strong>${creatorLink} — ${escape(e.takeaway)}</p></li>`
    })

    const bookDates = book.entries
      .map((e) => isoDate(entries.get(e.promptId)?.provenance?.date, ''))
      .filter(Boolean)
      .sort()
    const bookLastmod = maxDate(bookDates.at(-1) || defaultDate, book.updated)
    const bookTitle = fitTitle(book.problem, ' | Dadhichi')
    const bookDesc = book.kit ? summarize(`${book.kit.title} with ${book.kit.resources.length} adapted prompts. ${book.kit.intro}`)
      : summarize(`${book.symptom} Compare ${book.entries.length} documented creator approaches on Dadhichi.`)

    const relatedGuides = GUIDES.filter((g) => g.playbookIds.includes(book.id))
    const relatedGuideHtml = relatedGuides.length
      ? `<h2>Related editorial guides</h2><ul class="list">${relatedGuides
          .map((g) => `<li><a class="row" href="../../guides/${g.slug}/">${escape(g.title)}</a></li>`)
          .join('')}</ul>`
      : ''

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': bookUrl + '#webpage',
      name: bookTitle,
      url: bookUrl,
      description: bookDesc,
      inLanguage: 'en',
      dateModified: bookLastmod,
      isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
      publisher: organizationRef(base),
      breadcrumb: breadcrumbSchema(base, crumbs),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: book.entries.length,
        itemListElement: book.entries
          .filter((e) => entries.has(e.promptId))
          .map((e, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: `${e.angle} — ${e.engineerName}`,
            url: base + 'prompts/' + encodeURIComponent(e.promptId) + '/',
          })),
      },
    }

    publish(
      'playbooks/' + book.id + '/',
      bookTitle,
      bookDesc,
      `${breadcrumbHtml('../../', crumbs)}
      <p class="eyebrow">Cross-creator playbook</p>
      <h1>${escape(book.problem)}</h1>
      <p class="lede">${escape(book.symptom)}</p>
      <aside><strong>Dadhichi cross-creator synthesis:</strong> ${escape(book.consensusRule)}</aside>
      ${kitHtml(book)}
      <h2>${book.kit ? 'Related creator prompts' : 'How creators approach this'}</h2>
      <ul class="list">${advice.join('')}</ul>
      ${relatedGuideHtml}`,
      '../../',
      { lastmod: bookLastmod, schema },
    )
  }

  const playbooksIndexUrl = base + 'playbooks/'
  const playbooksDesc = summarize(
    `Compare how experienced developers, designers and founders solve ${data.playbooks.length} recurring coding-agent problems, with attributed workflows and source links.`,
  )
  publish(
    'playbooks/',
    'Coding Agent Playbooks — Creator Comparisons | Dadhichi',
    playbooksDesc,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['Playbooks', 'playbooks/'],
    ])}
    <h1>Coding agent playbooks</h1>
    <p class="lede">Side-by-side comparisons of how different creators solve the same recurring AI engineering, design and writing failures.</p>
    <ul class="list">${playbookRows.join('')}</ul>`,
    '../',
    {
      lastmod: latestPlaybookDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': playbooksIndexUrl + '#webpage',
        name: 'Coding Agent Playbooks — Creator Comparisons | Dadhichi',
        url: playbooksIndexUrl,
        description: playbooksDesc,
        inLanguage: 'en',
        dateModified: latestPlaybookDate,
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['Playbooks', 'playbooks/'],
        ]),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: data.playbooks.length,
          itemListElement: data.playbooks.map((b, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: b.problem,
            url: base + 'playbooks/' + encodeURIComponent(b.id) + '/',
          })),
        },
      },
    },
  )

  // 3. Prompt Index (/prompts/)
  const promptsIndexUrl = base + 'prompts/'
  const promptsIndexDesc = summarize(
    `Browse all ${entries.size} curated, source-attributed AI prompts and agent workflows from ${activeCreatorCount} creators on Dadhichi.`,
  )
  publish(
    'prompts/',
    'AI Prompts & Workflows Index | Dadhichi',
    promptsIndexDesc,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['Prompts', 'prompts/'],
    ])}
    <h1>Prompts &amp; workflows</h1>
    <p class="lede">All ${entries.size} source-linked prompts and agent workflows in Dadhichi, each attributed to its creator and linked to its original source. Looking for a specific person? <a href="../creators/">Browse creators →</a></p>
    <ul class="list">${Array.from(
      entries.values(),
      (p) =>
        `<li><a class="row" href="./${encodeURIComponent(p.id)}/"><span>${escape(p.title)}<small>${escape(p.author)} · ${escape(p.provenance.label)} · ${escape(p.regime)}</small></span></a></li>`,
    ).join('')}</ul>`,
    '../',
    {
      lastmod: latestPromptDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': promptsIndexUrl + '#webpage',
        name: 'AI Prompts & Workflows Index | Dadhichi',
        url: promptsIndexUrl,
        description: promptsIndexDesc,
        inLanguage: 'en',
        dateModified: latestPromptDate,
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['Prompts', 'prompts/'],
        ]),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: entries.size,
          itemListElement: Array.from(entries.values(), (p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: `${p.title} — ${p.author}`,
            url: base + 'prompts/' + encodeURIComponent(p.id) + '/',
          })),
        },
      },
    },
  )

  // 4. Creator Profile Pages (/creators/<account>/) and Creator Directory (/creators/)
  const individualRows = []
  const teamRows = []
  const individualCreators = []
  const teamCreators = []

  for (const person of data.engineers) {
    const id = person.account
    if (!/^[\w-][\w.-]*$/.test(id)) throw Error('Invalid profile path: ' + id)
    const prompts = person.promptIds.map((i) => entries.get(i)).filter(Boolean)
    if (!prompts.length) continue

    const isLab = person.tier === 'lab'
    const col = collectionForRegime(person.regime)
    const verifiedDate = isoDate(person.latestDate, defaultDate)
    const profileDate = maxDate(verifiedDate, TEMPLATE_DATES.creatorProfile)
    const creatorUrl = base + 'creators/' + encodeURIComponent(id) + '/'
    const externalUrls = sameAsLinks(person)
    const bio = person.bio || person.role
    const name = escape(person.name)

    const rowHtml = `<li><a class="row" href="./${encodeURIComponent(id)}/">${portrait(person, '../', 38)}<span>${name} <small>${escape(person.handle)} · ${escape(person.role)} · ${prompts.length} ${prompts.length === 1 ? 'workflow' : 'workflows'}</small></span></a></li>`
    if (isLab) {
      teamRows.push(rowHtml)
      teamCreators.push(person)
    } else {
      individualRows.push(rowHtml)
      individualCreators.push(person)
    }

    const pageTitle = fitTitle(`${person.name} — AI Prompts, Workflows & Techniques`, ' | Dadhichi')
    const desc = summarize(`${person.name} (${person.handle}) — ${bio} Explore ${prompts.length} attributed AI ${prompts.length === 1 ? 'workflow' : 'workflows'} on Dadhichi.`)
    const crumbs = [
      ['Home', ''],
      ['Creators', 'creators/'],
      [person.name, `creators/${id}/`],
    ]

    const pbAppearances = creatorPlaybooks.get(id) || []
    const creatorGuides = GUIDES.filter((g) => g.featuredCreators.includes(id))
    const peerCreators = (collectionCreators.get(col.slug) || [])
      .filter((other) => other.account !== id && other.promptIds.some((pid) => entries.has(pid)))
      .slice(0, 6)

    const externalLinksHtml = Object.entries(person.links || {})
      .filter(([, v]) => typeof v === 'string' && /^https:\/\//.test(v))
      .map(([k, v]) => `<a href="${escape(v)}" rel="noopener noreferrer">${escape(externalLinkLabel(k, v))} ↗</a>`)
      .join('')

    const focusHtml = (person.focus || []).length
      ? `<ul class="tags" aria-label="Documented areas of focus">${person.focus.map((f) => `<li>${escape(f)}</li>`).join('')}</ul>`
      : ''

    const philosophyHtml = person.signature
      ? `<aside><strong>Documented workflow focus (Dadhichi summary):</strong> ${escape(person.signature)}</aside>`
      : ''

    const playbookSection = pbAppearances.length
      ? `<h2>Featured in cross-creator playbooks</h2>
      <ul class="list">${pbAppearances
        .map(
          ({ book, item }) =>
            `<li><a class="row" href="../../playbooks/${encodeURIComponent(book.id)}/"><span>${escape(book.problem)}<small>${escape(item.angle)}</small></span></a><p>${escape(item.takeaway)}</p></li>`,
        )
        .join('')}</ul>`
      : ''

    const guidesSection = creatorGuides.length
      ? `<h2>Guides featuring ${name}</h2>
      <ul class="list">${creatorGuides
        .map(
          (g) =>
            `<li><a class="row" href="../../guides/${encodeURIComponent(g.slug)}/">${escape(g.title)}</a><p>${escape(g.description)}</p></li>`,
        )
        .join('')}</ul>`
      : ''

    const relatedCreatorsSection = peerCreators.length
      ? `<h2>More creators in ${escape(col.name)}</h2>
      <ul class="list">${peerCreators
        .map(
          (other) =>
            `<li><a class="row" href="../${encodeURIComponent(other.account)}/">${portrait(other, '../../', 32)}<span>${escape(other.name)}<small>${escape(other.handle)} · ${escape(other.role)}</small></span></a></li>`,
        )
        .join('')}</ul>`
      : ''

    const entity = {
      '@type': isLab ? 'Organization' : 'Person',
      '@id': creatorUrl + '#creator',
      name: person.name,
      alternateName: person.handle,
      description: bio,
      url: creatorUrl,
      ...(person.avatar ? { image: base + person.avatar } : {}),
      ...(!isLab && person.role ? { jobTitle: person.role } : {}),
      ...((person.focus || []).length ? { knowsAbout: person.focus } : {}),
      ...(externalUrls.length ? { sameAs: externalUrls } : {}),
    }

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      '@id': creatorUrl + '#webpage',
      name: pageTitle,
      url: creatorUrl,
      description: desc,
      inLanguage: 'en',
      dateModified: profileDate,
      isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
      publisher: organizationRef(base),
      breadcrumb: breadcrumbSchema(base, crumbs),
      mainEntity: entity,
      hasPart: {
        '@type': 'ItemList',
        name: `Documented AI workflows by ${person.name}`,
        numberOfItems: prompts.length,
        itemListElement: prompts.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.title,
          url: base + 'prompts/' + encodeURIComponent(p.id) + '/',
        })),
      },
    }

    publish(
      'creators/' + id + '/',
      pageTitle,
      desc,
      `${breadcrumbHtml('../../', crumbs)}
      <p class="eyebrow">${isLab ? 'Engineering team' : 'Creator profile'} · <a href="../../collections/${col.slug}/">${escape(col.name)}</a></p>
      <h1>${portrait(person, '../../', 60)}${name}</h1>
      <p class="meta">${escape(person.handle)} · ${escape(person.title || person.role)} · ${prompts.length} curated ${prompts.length === 1 ? 'workflow' : 'workflows'} · Verified ${escape(showDate(verifiedDate) || verifiedDate)}</p>
      <p class="lede">${escape(bio)}</p>
      ${focusHtml}
      ${philosophyHtml}
      ${externalLinksHtml ? `<div class="pill-links" aria-label="Original creator sources"><strong>Original sources:</strong> ${externalLinksHtml}</div>` : ''}
      <h2>Documented prompts &amp; workflows</h2>
      <ul class="list">${prompts
        .map((p) => {
          const excerptText = summarize(opening(p.prompt) || p.provenance.reason, 130)
          return `<li><a class="row" href="../../prompts/${encodeURIComponent(p.id)}/"><span>${escape(p.title)}<small>${escape(p.provenance.label)} · ${escape(showDate(p.provenance.date) || p.regime)}</small></span></a><p>${escape(excerptText)}</p></li>`
        })
        .join('')}</ul>
      <p class="use"><a href="../../#/library?creator=${encodeURIComponent(id)}">Open ${name} in Creator Studio →</a></p>
      ${playbookSection}
      ${guidesSection}
      ${relatedCreatorsSection}`,
      '../../',
      {
        lastmod: profileDate,
        ogKey: `creator-${id}`,
        ogAlt: `${person.name} (${person.handle}) — AI prompts and workflows on Dadhichi`,
        ogType: 'profile',
        schema,
      },
    )
  }

  const creatorDirectoryItems = [...individualCreators, ...teamCreators]
  const creatorsIndexUrl = base + 'creators/'
  const creatorsIndexDate = maxDate(latestPromptDate, TEMPLATE_DATES.creatorsIndex)
  const creatorsIntro = `Browse documented AI prompts, workflows and techniques from ${individualRows.length} individual developers, designers, researchers and founders, plus ${teamRows.length} engineering teams.`
  publish(
    'creators/',
    'Creators — Developers, Designers & Founders | Dadhichi',
    creatorsIntro,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['Creators', 'creators/'],
    ])}
    <h1>Creator directory</h1>
    <p class="lede">${escape(creatorsIntro)}</p>
    <div class="pill-links"><a href="../collections/">Explore by discipline →</a><a href="../playbooks/">Compare playbooks →</a><a href="../guides/">Read editorial guides →</a></div>
    <h2>Individual creators (${individualRows.length})</h2>
    <ul class="list">${individualRows.join('')}</ul>
    <h2>Engineering teams &amp; labs (${teamRows.length})</h2>
    <ul class="list">${teamRows.join('')}</ul>`,
    '../',
    {
      lastmod: creatorsIndexDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': creatorsIndexUrl + '#webpage',
        name: 'Creators — Developers, Designers & Founders | Dadhichi',
        url: creatorsIndexUrl,
        description: summarize(creatorsIntro),
        inLanguage: 'en',
        dateModified: creatorsIndexDate,
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['Creators', 'creators/'],
        ]),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: creatorDirectoryItems.length,
          itemListElement: creatorDirectoryItems.map((c, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: `${c.name} (${c.handle})`,
            url: base + 'creators/' + encodeURIComponent(c.account) + '/',
          })),
        },
      },
    },
  )

  // 5. Specialty Collections (/collections/ and /collections/<slug>/)
  const collectionRows = []
  for (const col of COLLECTIONS) {
    const colCreators = (collectionCreators.get(col.slug) || []).filter((c) => c.promptIds.some((id) => entries.has(id)))
    const colPrompts = collectionPrompts.get(col.slug) || []
    const colPlaybooks = col.playbookIds.map((id) => playbooksById.get(id)).filter(Boolean)
    const colGuides = col.guideSlugs.map((slug) => GUIDES.find((g) => g.slug === slug)).filter(Boolean)
    const colUrl = base + 'collections/' + col.slug + '/'
    const colLastmod = maxDate(...colPlaybooks.map(b => b.updated),
      colPrompts
        .map((p) => isoDate(p.provenance?.date, ''))
        .filter(Boolean)
        .sort()
        .at(-1) || defaultDate)

    collectionRows.push(
      `<li><a class="row" href="./${col.slug}/"><span>${escape(col.name)}<small>${colCreators.length} creators · ${colPrompts.length} workflows</small></span></a><p>${escape(col.description)}</p></li>`,
    )

    const crumbs = [
      ['Home', ''],
      ['Collections', 'collections/'],
      [col.name, `collections/${col.slug}/`],
    ]
    const colTitle = fitTitle(col.title, ' | Dadhichi')
    const colDesc = summarize(col.description)

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': colUrl + '#webpage',
      name: colTitle,
      url: colUrl,
      description: colDesc,
      inLanguage: 'en',
      dateModified: colLastmod,
      isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
      publisher: organizationRef(base),
      breadcrumb: breadcrumbSchema(base, crumbs),
      mainEntity: {
        '@type': 'ItemList',
        name: col.title,
        numberOfItems: colPrompts.length,
        itemListElement: colPrompts.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `${p.title} by ${p.author}`,
          url: base + 'prompts/' + encodeURIComponent(p.id) + '/',
        })),
      },
    }

    publish(
      'collections/' + col.slug + '/',
      colTitle,
      colDesc,
      `${breadcrumbHtml('../../', crumbs)}
      <p class="eyebrow">Discipline collection</p>
      <h1>${escape(col.title)}</h1>
      <p class="lede">${escape(col.intro)}</p>
      <p class="meta"><strong>Selection criteria:</strong> ${escape(col.criteria)}</p>
      <h2>Creators in ${escape(col.name)} (${colCreators.length})</h2>
      <ul class="list">${colCreators
        .map(
          (c) =>
            `<li><a class="row" href="../../creators/${encodeURIComponent(c.account)}/">${portrait(c, '../../', 34)}<span>${escape(c.name)}<small>${escape(c.handle)} · ${escape(c.role)}</small></span></a></li>`,
        )
        .join('')}</ul>
      <h2>Curated workflows (${colPrompts.length})</h2>
      <ul class="list">${colPrompts
        .map(
          (p) =>
            `<li><a class="row" href="../../prompts/${encodeURIComponent(p.id)}/"><span>${escape(p.title)}<small>By ${escape(p.author)} · ${escape(p.provenance.label)}</small></span></a></li>`,
        )
        .join('')}</ul>
      ${colPlaybooks.length ? `<h2>Related playbooks</h2><ul class="list">${colPlaybooks.map((b) => `<li><a class="row" href="../../playbooks/${encodeURIComponent(b.id)}/">${escape(b.problem)}</a></li>`).join('')}</ul>` : ''}
      ${colGuides.length ? `<h2>Editorial guides</h2><ul class="list">${colGuides.map((g) => `<li><a class="row" href="../../guides/${g.slug}/">${escape(g.title)}</a></li>`).join('')}</ul>` : ''}`,
      '../../',
      { lastmod: colLastmod, schema },
    )
  }

  const collectionsIndexUrl = base + 'collections/'
  const collectionsDesc = summarize(
    'Explore curated AI workflows by discipline: engineering, architecture, design craft, evals, writing and founder strategy.',
  )
  publish(
    'collections/',
    'Workflow Collections by Discipline | Dadhichi',
    collectionsDesc,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['Collections', 'collections/'],
    ])}
    <h1>Workflow collections</h1>
    <p class="lede">Curated creator workflows grouped by craft and discipline, each with explicit selection criteria and source attribution.</p>
    <ul class="list">${collectionRows.join('')}</ul>`,
    '../',
    {
      lastmod: latestCatalogDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': collectionsIndexUrl + '#webpage',
        name: 'Workflow Collections by Discipline | Dadhichi',
        url: collectionsIndexUrl,
        description: collectionsDesc,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['Collections', 'collections/'],
        ]),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: COLLECTIONS.length,
          itemListElement: COLLECTIONS.map((c, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: c.title,
            url: base + 'collections/' + c.slug + '/',
          })),
        },
      },
    },
  )

  // 6. Original Source-Backed Editorial Guides (/guides/ and /guides/<slug>/)
  validateGuideQuotes(GUIDES, entries)
  const guidesBySlug = new Map(GUIDES.map((g) => [g.slug, g]))
  const renderGuideBody = (body, guideSlug, citedSources) => {
    const paragraphs = Array.isArray(body) ? body : [body]
    return paragraphs
      .map((para) => {
        if (typeof para === 'string') return `<p>${escape(para)}</p>`
        if (!Array.isArray(para)) throw Error(`Guide ${guideSlug} has invalid paragraph`)
        return `<p>${para
          .map((seg) => {
            if (typeof seg === 'string') return escape(seg)
            if (seg.guideSlug) {
              if (!guidesBySlug.has(seg.guideSlug)) throw Error(`Guide ${guideSlug} links missing guide ${seg.guideSlug}`)
              return `<a href="../${encodeURIComponent(seg.guideSlug)}/">${escape(seg.label)}</a>`
            }
            if (seg.promptId) {
              const p = entries.get(seg.promptId)
              if (!p) throw Error(`Guide ${guideSlug} links missing prompt ${seg.promptId}`)
              citedSources.add(p.source)
              return `<a href="../../prompts/${encodeURIComponent(p.id)}/">${escape(seg.label)}</a>`
            }
            throw Error(`Guide ${guideSlug} has unknown inline segment`)
          })
          .join('')}</p>`
      })
      .join('')
  }

  const renderCitedPrompt = (p) => {
    const social = isTheoPost(p)
    const { licence, label } = p.provenance
    const local = /^(licenses|data\/notices)\/[\w.-]+\.txt$/.test(licence.url)
    const licenceHtml =
      social || !licence.name
        ? 'No license specified'
        : `<a href="${local ? '../../' : ''}${escape(licence.url)}"${local ? '' : ' rel="noopener noreferrer"'}>${escape(licence.name)}</a>`
    return `<li><a class="row" href="../../prompts/${encodeURIComponent(p.id)}/"><span>${escape(p.title)}<small>By ${escape(p.author)} · ${escape(label)}</small></span></a><p>${escape(summarize(opening(p.prompt) || p.provenance.reason, 140))}</p><p class="cite-meta"><a href="${escape(p.source)}" rel="noopener noreferrer">Original source</a> · ${licenceHtml}</p></li>`
  }

  const renderGuideQuotes = (quotes, citedSources) =>
    (quotes || [])
      .map((q) => {
        const p = entries.get(q.promptId)
        citedSources.add(p.source)
        return `<figure class="guide-quote"><blockquote>“${escape(q.text)}”</blockquote><figcaption>— <a href="../../prompts/${encodeURIComponent(p.id)}/">${escape(p.title)}</a> by ${escape(p.author)} (<a href="${escape(p.source)}" rel="noopener noreferrer">Original source</a>)</figcaption></figure>`
      })
      .join('')

  const renderGuideTable = (table) =>
    table
      ? `<div class="table-wrap" tabindex="0"><table><caption>${escape(table.caption)}</caption><thead><tr>${table.head
          .map((h) => `<th scope="col">${escape(h)}</th>`)
          .join('')}</tr></thead><tbody>${table.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>`
      : ''

  const guideRows = []
  for (const guide of GUIDES) {
    // Strictly validate every referenced creator, prompt, playbook, and related guide exists
    const guideCreators = guide.featuredCreators.map((acc) => {
      const person = people.get(acc)
      if (!person) throw Error(`Guide ${guide.slug} references missing creator ${acc}`)
      return person
    })
    const guidePlaybooks = guide.playbookIds.map((pid) => {
      const book = playbooksById.get(pid)
      if (!book) throw Error(`Guide ${guide.slug} references missing playbook ${pid}`)
      return book
    })
    const guideRelated = (guide.relatedGuides || []).map((slug) => {
      const target = guidesBySlug.get(slug)
      if (!target) throw Error(`Guide ${guide.slug} references missing related guide ${slug}`)
      return target
    })
    const citedSources = new Set()
    const sectionHtml = guide.sections
      .map((sec) => {
        const secPrompts = (sec.promptIds || []).map((pid) => {
          const p = entries.get(pid)
          if (!p) throw Error(`Guide ${guide.slug} references missing prompt ${pid}`)
          citedSources.add(p.source)
          return p
        })
        const promptListHtml = secPrompts.length
          ? `<ul class="list">${secPrompts.map(renderCitedPrompt).join('')}</ul>`
          : ''
        return `<section>
          <h2>${escape(sec.heading)}</h2>
          ${renderGuideBody(sec.body, guide.slug, citedSources)}
          ${renderGuideQuotes(sec.quotes, citedSources)}
          ${promptListHtml}
        </section>`
      })
      .join('')

    const topQuotesHtml = renderGuideQuotes(guide.quotes, citedSources)
    const tableHtml = renderGuideTable(guide.table)
    const closingHtml = guide.closing
      ? `<section><h2>${escape(guide.closing.heading)}</h2>${renderGuideBody(guide.closing.body, guide.slug, citedSources)}</section>`
      : ''
    const relatedGuidesHtml = guideRelated.length
      ? `<h2>Related guides</h2><ul class="list">${guideRelated
          .map(
            (g) =>
              `<li><a class="row" href="../${encodeURIComponent(g.slug)}/">${escape(g.title)}</a><p>${escape(g.description)}</p></li>`,
          )
          .join('')}</ul>`
      : ''

    const guideContentDate = isoDate(guide.updated || guide.published, defaultDate)
    const guideDate = maxDate(guideContentDate, TEMPLATE_DATES.guide)
    const updatedDisplay = guide.updated || guide.published

    guideRows.push(
      `<li><a class="row" href="./${guide.slug}/"><span>${escape(guide.title)}<small>Updated ${escape(showDate(updatedDisplay))} · ${guideCreators.length === 1 ? '1 creator' : `${guideCreators.length} creators compared`}</small></span></a><p>${escape(guide.description)}</p></li>`,
    )

    const guideUrl = base + 'guides/' + guide.slug + '/'
    const guideTitle = fitTitle(guide.shortTitle || guide.title, ' | Dadhichi')
    const guideDesc = summarize(guide.description)
    const crumbs = [
      ['Home', ''],
      ['Guides', 'guides/'],
      [guide.shortTitle || guide.title, `guides/${guide.slug}/`],
    ]

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': guideUrl + '#article',
      headline: guide.title,
      name: guideTitle,
      url: guideUrl,
      description: guideDesc,
      inLanguage: 'en',
      datePublished: guide.published,
      dateModified: guideDate,
      author: organizationRef(base),
      publisher: organizationRef(base),
      isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
      breadcrumb: breadcrumbSchema(base, crumbs),
      mentions: guideCreators.map((c) => ({
        '@type': c.tier === 'lab' ? 'Organization' : 'Person',
        '@id': base + 'creators/' + encodeURIComponent(c.account) + '/#creator',
        name: c.name,
        url: base + 'creators/' + encodeURIComponent(c.account) + '/',
      })),
      citation: [...citedSources],
    }

    const updatedClause =
      guide.updated && guide.updated !== guide.published ? ` · Updated ${escape(showDate(guide.updated))}` : ''
    const creatorCountText = guideCreators.length === 1 ? '1 creator’s' : `${guideCreators.length} creators’`

    publish(
      'guides/' + guide.slug + '/',
      guideTitle,
      guideDesc,
      `${breadcrumbHtml('../../', crumbs)}
      <p class="eyebrow">Dadhichi editorial guide · Source-backed synthesis</p>
      <h1>${escape(guide.title)}</h1>
      <p class="meta">Published ${escape(showDate(guide.published))}${updatedClause} by Dadhichi. Based on ${creatorCountText} public files and posts. Inclusion does not imply endorsement.</p>
      <p class="lede">${escape(guide.intro)}</p>
      ${topQuotesHtml}
      ${sectionHtml}
      ${tableHtml}
      ${closingHtml}
      <h2>Creators featured in this guide</h2>
      <ul class="list">${guideCreators
        .map(
          (c) =>
            `<li><a class="row" href="../../creators/${encodeURIComponent(c.account)}/">${portrait(c, '../../', 34)}<span>${escape(c.name)}<small>${escape(c.handle)} · ${escape(c.role)}</small></span></a></li>`,
        )
        .join('')}</ul>
      <h2>Related playbooks</h2>
      <ul class="list">${guidePlaybooks
        .map((b) => `<li><a class="row" href="../../playbooks/${encodeURIComponent(b.id)}/">${escape(b.problem)}</a></li>`)
        .join('')}</ul>
      ${relatedGuidesHtml}`,
      '../../',
      { lastmod: guideDate, ogKey: guide.ogKey, ogType: 'article', schema },
    )
  }

  const guidesIndexUrl = base + 'guides/'
  const guidesIndexDate = maxDate(
    ...GUIDES.map((g) => isoDate(g.updated || g.published, '')),
    TEMPLATE_DATES.guidesIndex,
  )
  const guidesDesc = summarize(
    'Original cross-creator guides comparing how experienced developers, designers and founders debug, verify code, prevent AI slop, and manage context with AI.',
  )
  publish(
    'guides/',
    'Editorial Guides — How Top Creators Work with AI | Dadhichi',
    guidesDesc,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['Guides', 'guides/'],
    ])}
    <h1>Editorial guides</h1>
    <p class="lede">Source-backed cross-creator analyses synthesized directly from documented public workflows in Dadhichi.</p>
    <ul class="list">${guideRows.join('')}</ul>`,
    '../',
    {
      lastmod: guidesIndexDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': guidesIndexUrl + '#webpage',
        name: 'Editorial Guides — How Top Creators Work with AI | Dadhichi',
        url: guidesIndexUrl,
        description: guidesDesc,
        inLanguage: 'en',
        dateModified: guidesIndexDate,
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['Guides', 'guides/'],
        ]),
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: GUIDES.length,
          itemListElement: GUIDES.map((g, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: g.title,
            url: base + 'guides/' + g.slug + '/',
          })),
        },
      },
    },
  )

  // 7. About, Methodology & Attribution (/about/)
  const aboutUrl = base + 'about/'
  const aboutTitle = 'About Dadhichi: How the AI Prompt Library Works'
  const aboutDesc =
    'A free AI prompt library organized by creator, with an open-source app. How Dadhichi selects, attributes, licenses and removes entries.'
  const aboutDate = maxDate(latestCatalogDate, TEMPLATE_DATES.about)
  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'Dadhichi',
    codeRepository: publicRepo,
    license: publicRepo + '/blob/main/LICENSE',
    programmingLanguage: 'TypeScript',
  }
  const openSourceRowsHtml = OPEN_SOURCE.rows
    .map(([term, text]) => {
      const valueHtml =
        term === 'App code'
          ? `<a href="${escape(publicRepo + '/blob/main/LICENSE')}" rel="noopener noreferrer">MIT license</a>${escape(text.slice('MIT license'.length))}`
          : escape(text)
      return `<div><dt>${escape(term)}</dt><dd>${valueHtml}</dd></div>`
    })
    .join('')
  publish(
    'about/',
    aboutTitle,
    aboutDesc,
    `${breadcrumbHtml('../', [
      ['Home', ''],
      ['About', 'about/'],
    ])}
    <p class="eyebrow">About &amp; editorial standards</p>
    <h1>About Dadhichi</h1>
    <p class="lede">${escape(brandDefinition)} It covers ${entries.size} AI prompts and workflows from ${creatorDirectoryItems.length} creators and teams, including <a href="../creators/garrytan/">Garry Tan</a>, <a href="../creators/addyosmani/">Addy Osmani</a>, <a href="../creators/pbakaus/">Paul Bakaus</a> and <a href="../creators/danielmiessler/">Daniel Miessler</a>.</p>
    <h2>How entries are chosen and labelled</h2>
    <div class="panel">
      <p><strong>Creator-first organization:</strong> Every workflow belongs to a named individual practitioner or engineering team with publicly documented AI practices. We do not aggregate anonymous prompt dumps or generic AI tool lists.</p>
      <p><strong>Clear separation of material:</strong> Each workflow explicitly states whether it is verbatim creator-authored text, a verified excerpt, a composite from source files, or a linked public post—and labels all Dadhichi editorial notes, playbook summaries, and caution notices separately.</p>
      <p><strong>Attribution and licensing:</strong> Every catalog entry links directly to its original public source and states its applicable license (such as MIT or Apache 2.0) or notes when a public post specifies no license. Inclusion never implies endorsement or partnership by the creator.</p>
    </div>
    <h2>${escape(OPEN_SOURCE.heading)}</h2>
    <dl class="open-source">${openSourceRowsHtml}</dl>
    <p>The <a href="${escape(publicRepo + '/blob/main/LICENSE')}" rel="noopener noreferrer">MIT license</a> covers the Dadhichi web application code at <a href="${escape(publicRepo)}" rel="noopener noreferrer">github.com/0xReso/dadhichi-web</a>, not the creators’ prompts. Each prompt keeps its creator’s own terms, noted on every entry.</p>
    <p>Creators or readers can suggest documented workflows, request attribution fixes, or ask for removal at any time via <a href="${escape(report || publicRepo + '/issues/new')}" rel="noopener noreferrer">GitHub Issues</a>.</p>
    <h2>Why the name Dadhichi</h2>
    <p>Our name comes from the sage Dadhichi, who gave his bones to forge the Vajra. To us, the marrow of a craft is knowing what to try first, what to verify, and when to change course.</p>
    <h2>Explore the library</h2>
    <ul class="list">
      <li><a class="row" href="../creators/">Browse all ${creatorDirectoryItems.length} creators</a></li>
      <li><a class="row" href="../collections/">Explore ${COLLECTIONS.length} discipline collections</a></li>
      <li><a class="row" href="../playbooks/">Compare ${data.playbooks.length} cross-creator playbooks</a></li>
      <li><a class="row" href="../guides/">Read ${GUIDES.length} editorial guides</a></li>
      <li><a class="row" href="../prompts/">Browse all ${entries.size} prompts &amp; workflows</a></li>
    </ul>`,
    '../',
    {
      lastmod: aboutDate,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        '@id': aboutUrl + '#webpage',
        name: aboutTitle,
        url: aboutUrl,
        description: aboutDesc,
        inLanguage: 'en',
        dateModified: aboutDate,
        isPartOf: { '@type': 'WebSite', '@id': SITE_ID(base), name: 'Dadhichi', url: base },
        publisher: organizationRef(base),
        mainEntity: organizationRef(base),
        breadcrumb: breadcrumbSchema(base, [
          ['Home', ''],
          ['About', 'about/'],
        ]),
      },
      extraSchemas: [softwareSchema],
    },
  )

  // 8. 404 Page (noindex, excluded from sitemap)
  const home = new URL(base).pathname
  emit(
    '404.html',
    document(
      metadata(base, false, '404.html', 'Page not found | Dadhichi', 'This page isn’t in the Dadhichi creator workflow library.'),
      `<h1>This page isn’t in the library</h1><p>The link may be old, or the entry may have been removed.</p>
      <ul class="list">${[
        ['creators/', 'Browse creators'],
        ['collections/', 'Explore workflow collections'],
        ['playbooks/', 'Compare coding agent playbooks'],
        ['guides/', 'Read editorial guides'],
        ['prompts/', 'Browse all prompts'],
        ['', 'Return to the home page'],
      ]
        .map(([path, text]) => `<li><a class="row" href="${home}${path}">${text}</a></li>`)
        .join('')}</ul>`,
      home,
    ),
  )

  // 9. Sitemap XML (canonical indexable URLs only, with verified lastmod)
  emit(
    'sitemap.xml',
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      sitemapEntries
        .map(
          ({ path, lastmod }) =>
            `  <url><loc>${escape(base + path)}</loc>${lastmod ? `<lastmod>${escape(lastmod)}</lastmod>` : ''}</url>`,
        )
        .join('\n') +
      '\n</urlset>\n',
  )

  // 10. robots.txt — Explicitly permit search & citation crawlers; opt out of model training scrapers.
  emit(
    'robots.txt',
    [
      '# Search & AI citation crawlers: allowed',
      'User-agent: Googlebot',
      'Allow: /',
      '',
      'User-agent: Bingbot',
      'Allow: /',
      '',
      'User-agent: Applebot',
      'Allow: /',
      '',
      'User-agent: OAI-SearchBot',
      'Allow: /',
      '',
      'User-agent: ChatGPT-User',
      'Allow: /',
      '',
      'User-agent: PerplexityBot',
      'Allow: /',
      '',
      'User-agent: Claude-SearchBot',
      'Allow: /',
      '',
      '# Model training crawlers: disallowed to respect third-party creator licensing',
      'User-agent: GPTBot',
      'Disallow: /',
      '',
      'User-agent: ClaudeBot',
      'Disallow: /',
      '',
      'User-agent: Google-Extended',
      'Disallow: /',
      '',
      'User-agent: Applebot-Extended',
      'Disallow: /',
      '',
      'User-agent: CCBot',
      'Disallow: /',
      '',
      'User-agent: *',
      'Allow: /',
      '',
      `Sitemap: ${base}sitemap.xml`,
      '',
    ].join('\n'),
  )

  // 11. Machine-readable discovery artifacts: /llms.txt, /feed.xml (Atom), /discovery-index.json
  const currentPromptCount = (c) => c.promptIds.filter((id) => entries.has(id)).length
  const topCreators = creatorDirectoryItems
    .filter((c) => c.tier !== 'lab')
    .slice()
    .sort((a, b) => currentPromptCount(b) - currentPromptCount(a))
    .slice(0, 20)

  emit(
    'llms.txt',
    [
      '# Dadhichi',
      '',
      `> ${brandDefinition}`,
      '',
      `Canonical site: ${base}`,
      `Open-source app: ${publicRepo}`,
      `Licensing: Application code is MIT-licensed (${publicRepo}/blob/main/LICENSE); prompts keep their creators’ own terms, noted on every entry.`,
      `Catalog snapshot: ${creatorDirectoryItems.length} creators (${individualRows.length} individuals, ${teamRows.length} engineering teams), ${entries.size} source-linked workflows, ${data.playbooks.length} cross-creator playbooks, ${GUIDES.length} editorial guides.`,
      '',
      '## Primary Sections',
      `- [Creator Directory](${base}creators/): All ${creatorDirectoryItems.length} curated creators and their documented AI workflows.`,
      `- [Discipline Collections](${base}collections/): Workflows organized across ${COLLECTIONS.length} craft disciplines.`,
      `- [Cross-Creator Playbooks](${base}playbooks/): Side-by-side comparisons of how creators solve ${data.playbooks.length} recurring AI coding and writing problems.`,
      `- [Editorial Guides](${base}guides/): ${GUIDES.length} original source-backed syntheses across creators.`,
      `- [All Prompts & Workflows](${base}prompts/): Complete attributed workflow index.`,
      `- [About & Methodology](${base}about/): Curation standards, attribution rules, licensing and removal requests.`,
      `- [Compact Discovery Manifest (JSON)](${base}discovery-index.json): Machine-readable index of creators, collections, playbooks, guides and workflows.`,
      `- [Atom Feed](${base}feed.xml): Updates feed for curated workflows and guides.`,
      '',
      '## Featured Individual Creators',
      ...topCreators.map((c) => {
        const n = currentPromptCount(c)
        return `- [${c.name} (${c.handle})](${base}creators/${encodeURIComponent(c.account)}/): ${c.role}. ${n} ${n === 1 ? 'workflow' : 'workflows'}.`
      }),
      '',
      '## Discipline Collections',
      ...COLLECTIONS.map((c) => `- [${c.title}](${base}collections/${c.slug}/): ${c.description}`),
      '',
      '## Cross-Creator Playbooks',
      ...data.playbooks.map((b) => `- [${b.problem}](${base}playbooks/${encodeURIComponent(b.id)}/): ${b.symptom}`),
      '',
      '## Editorial Guides',
      ...GUIDES.map((g) => `- [${g.title}](${base}guides/${g.slug}/): ${g.description}`),
      '',
    ].join('\n'),
  )

  const feedItems = [
    ...GUIDES.map((g) => ({
      id: `${base}guides/${g.slug}/`,
      url: `${base}guides/${g.slug}/`,
      title: g.title,
      author: 'Dadhichi',
      updated: `${isoDate(g.updated || g.published, defaultDate)}T00:00:00Z`,
      summary: g.description,
    })),
    ...Array.from(entries.values())
      .slice()
      .sort((a, b) => isoDate(b.provenance?.date, '').localeCompare(isoDate(a.provenance?.date, '')))
      .slice(0, 40)
      .map((p) => ({
        id: `${base}prompts/${encodeURIComponent(p.id)}/`,
        url: `${base}prompts/${encodeURIComponent(p.id)}/`,
        title: `${p.title} — ${p.author}`,
        author: p.author,
        updated: `${isoDate(p.provenance?.date, defaultDate)}T00:00:00Z`,
        summary: summarize(opening(p.prompt) || p.provenance.reason),
      })),
  ]

  emit(
    'feed.xml',
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<feed xmlns="http://www.w3.org/2005/Atom">',
      `  <title>${escape(title)}</title>`,
      `  <subtitle>${escape(brandDefinition)}</subtitle>`,
      `  <id>${escape(base)}</id>`,
      `  <link href="${escape(base)}feed.xml" rel="self" type="application/atom+xml"/>`,
      `  <link href="${escape(base)}" rel="alternate" type="text/html"/>`,
      `  <updated>${latestCatalogDate}T00:00:00Z</updated>`,
      ...feedItems.map(
        (item) =>
          `  <entry>\n    <id>${escape(item.id)}</id>\n    <title>${escape(item.title)}</title>\n    <link href="${escape(item.url)}" rel="alternate" type="text/html"/>\n    <updated>${escape(item.updated)}</updated>\n    <author><name>${escape(item.author)}</name></author>\n    <summary>${escape(item.summary)}</summary>\n  </entry>`,
      ),
      '</feed>\n',
    ].join('\n'),
  )

  emit(
    'discovery-index.json',
    JSON.stringify(
      {
        name: 'Dadhichi',
        url: base,
        description: brandDefinition,
        updatedAt: latestCatalogDate,
        repository: publicRepo,
        counts: {
          creators: creatorDirectoryItems.length,
          individualCreators: individualRows.length,
          engineeringTeams: teamRows.length,
          workflows: entries.size,
          collections: COLLECTIONS.length,
          playbooks: data.playbooks.length,
          guides: GUIDES.length,
        },
        creators: creatorDirectoryItems.map((c) => ({
          account: c.account,
          name: c.name,
          handle: c.handle,
          kind: c.tier === 'lab' ? 'team' : 'individual',
          role: c.role,
          discipline: collectionForRegime(c.regime).slug,
          focus: c.focus,
          url: `${base}creators/${encodeURIComponent(c.account)}/`,
          sameAs: sameAsLinks(c),
          verifiedAt: isoDate(c.latestDate, defaultDate),
          workflowIds: c.promptIds.filter((id) => entries.has(id)),
        })),
        collections: COLLECTIONS.map((c) => ({
          slug: c.slug,
          name: c.name,
          title: c.title,
          url: `${base}collections/${c.slug}/`,
        })),
        playbooks: data.playbooks.map((b) => ({
          id: b.id,
          problem: b.problem,
          url: `${base}playbooks/${encodeURIComponent(b.id)}/`,
          workflowIds: b.entries.map((e) => e.promptId),
        })),
        guides: GUIDES.map((g) => ({
          slug: g.slug,
          title: g.title,
          published: g.published,
          ...(g.updated ? { updated: g.updated } : {}),
          url: `${base}guides/${g.slug}/`,
        })),
        workflows: Array.from(entries.values(), (p) => ({
          id: p.id,
          title: p.title,
          creatorAccount: p.account,
          author: p.author,
          provenance: p.provenance.label,
          license: p.provenance.licence.name || 'Not specified',
          verifiedAt: isoDate(p.provenance.date, defaultDate),
          url: `${base}prompts/${encodeURIComponent(p.id)}/`,
          creatorUrl: `${base}creators/${encodeURIComponent(p.account)}/`,
          source: p.source,
        })),
      },
      null,
      2,
    ) + '\n',
  )
}
