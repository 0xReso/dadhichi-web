// Automated SEO, GEO & Creator-First Discovery Regression Suite.
// Validates the full generated dist/ inventory against HTTP, metadata, canonical,
// structured data, link-graph, attribution, and crawler-policy invariants.

import { HOME_COPY } from '../src/home-copy.ts'
import { OPEN_SOURCE } from '../src/open-source.ts'
import { publicRepo } from '../src/provenance.ts'
import { hasRetiredId, siteCopy } from './catalog-checks.mjs'
import { brandDefinition, description as homeDescription, isProfileUrl, title as homeTitle } from './discovery.mjs'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { isTheoPost } from './theo.mjs'
import { COLLECTIONS, GUIDES } from './editorial.mjs'

const dist = resolve(process.argv[2] || 'dist')
const data = JSON.parse(readFileSync(join(dist, 'data/library.json'), 'utf8'))
assert.equal(data.meta.publicRelease, true, 'dist/data/library.json must be a public release')

const currentPrompts = data.prompts.filter((p) => p.status === 'current')
const currentPromptById = new Map(currentPrompts.map((p) => [p.id, p]))
const creatorsWithPrompts = data.engineers.filter((e) =>
  e.promptIds.some((id) => currentPromptById.has(id)),
)
const peopleByAccount = new Map(data.engineers.map((e) => [e.account, e]))
const guidesBySlug = new Map(GUIDES.map((g) => [g.slug, g]))
const newGuideSlugs = new Set(['garry-tan-ai-workflow', 'addy-osmani-ai-workflow', 'ai-prompts-used-by-founders'])
const decodeHtml = (s) =>
  s
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")

const failures = {}
const check = (rule, where, ok) => {
  failures[rule] ??= []
  if (!ok) failures[rule].push(where)
}

// Walk all generated files and HTML files
const allFiles = []
const htmlFiles = []
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else {
      const rel = relative(dist, full)
      allFiles.push(rel)
      if (entry.name.endsWith('.html')) htmlFiles.push(rel)
    }
  }
}
walk(dist)

// 0. Guard against curator credits, old repo labels, removed SVG share card, and removed portraits anywhere in dist
const curatedCreditRe = /curated\s+by\s+(?:<[^>]+>\s*)*@?0xreso/i
const staleRepoLabelRe = /open\s+source\s+on\s+github|give\s+a\s+star/i
for (const rel of allFiles) {
  if (/\.(html|xml|txt|json|js)$/.test(rel)) {
    const content = readFileSync(join(dist, rel), 'utf8')
    check('dist artifacts contain no curator credit', rel, !curatedCreditRe.test(content))
    check('dist artifacts contain no stale open-source or star label', rel, !staleRepoLabelRe.test(content))
  }
}
const forbiddenAssets = allFiles.filter((rel) => rel.endsWith('dadhichi-og.svg') || /0xReso-/i.test(rel))
check('dist excludes dadhichi-og.svg and 0xReso portraits', forbiddenAssets.join(', ') || 'clean', forbiddenAssets.length === 0)

// 1. Validate robots.txt
const robotsPath = join(dist, 'robots.txt')
check('robots.txt exists', 'robots.txt', existsSync(robotsPath))
const robots = existsSync(robotsPath) ? readFileSync(robotsPath, 'utf8') : ''
for (const bot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot']) {
  check(
    'robots.txt explicitly allows AI & web search crawlers',
    bot,
    new RegExp(`User-agent:\\s*${bot}\\r?\\nAllow:\\s*/`, 'm').test(robots),
  )
}
for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended']) {
  check(
    'robots.txt opts out of model training scrapers',
    bot,
    new RegExp(`User-agent:\\s*${bot}\\r?\\nDisallow:\\s*/`, 'm').test(robots),
  )
}
check('robots.txt declares canonical sitemap', 'robots.txt', /Sitemap:\s*https:\/\/dadhichi\.works\/sitemap\.xml/.test(robots))

// 2. Validate sitemap.xml
const sitemapPath = join(dist, 'sitemap.xml')
check('sitemap.xml exists', 'sitemap.xml', existsSync(sitemapPath))
const sitemapXml = existsSync(sitemapPath) ? readFileSync(sitemapPath, 'utf8') : ''
const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const sitemapUrlBlocks = [...sitemapXml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1])
check('sitemap.xml has no duplicate URLs', 'duplicates', new Set(sitemapLocs).size === sitemapLocs.length)
check('sitemap.xml excludes 404.html', '404', !sitemapLocs.some((u) => u.includes('404')))
check(
  'every sitemap URL includes a valid ISO lastmod date',
  'lastmod',
  sitemapUrlBlocks.every((b) => /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(b)),
)

const expectedSitemapCount =
  1 + // home
  1 + creatorsWithPrompts.length + // creators
  1 + currentPrompts.length + // prompts
  1 + COLLECTIONS.length + // collections
  1 + data.playbooks.length + // playbooks
  1 + GUIDES.length + // guides
  1 // about
check(
  'sitemap URL count matches exact catalog inventory',
  `${sitemapLocs.length} vs expected ${expectedSitemapCount}`,
  sitemapLocs.length === expectedSitemapCount && sitemapLocs.length === 276,
)

// 3. Validate machine-readable discovery files
for (const file of ['llms.txt', 'feed.xml', 'discovery-index.json', '_headers']) {
  check('discovery artifact exists', file, existsSync(join(dist, file)))
}
const llmsTxt = readFileSync(join(dist, 'llms.txt'), 'utf8')
check(
  'llms.txt includes the shared brand definition and license split',
  'llms.txt',
  llmsTxt.includes(brandDefinition) && /MIT/i.test(llmsTxt) && /creators’ own terms/i.test(llmsTxt),
)
for (const book of data.playbooks) {
  check('llms.txt lists every playbook', book.id, llmsTxt.includes(`https://dadhichi.works/playbooks/${encodeURIComponent(book.id)}/`))
}
for (const g of GUIDES) {
  check('llms.txt lists every guide', g.slug, llmsTxt.includes(`https://dadhichi.works/guides/${g.slug}/`))
}
const manifest = JSON.parse(readFileSync(join(dist, 'discovery-index.json'), 'utf8'))
check(
  'discovery-index.json counts match live catalog',
  'discovery-index.json',
  manifest.counts.creators === creatorsWithPrompts.length &&
    manifest.counts.workflows === currentPrompts.length &&
    manifest.counts.collections === COLLECTIONS.length &&
    manifest.counts.playbooks === data.playbooks.length &&
    manifest.counts.guides === GUIDES.length &&
    manifest.description === brandDefinition &&
    manifest.repository === publicRepo &&
    !('curator' in manifest),
)
const feedXml = readFileSync(join(dist, 'feed.xml'), 'utf8')
check(
  'feed.xml is valid Atom with entries',
  'feed.xml',
  feedXml.includes('<feed xmlns="http://www.w3.org/2005/Atom">') &&
    feedXml.includes('<entry>') &&
    feedXml.includes('<author><name>Dadhichi</name></author>') &&
    feedXml.includes(brandDefinition),
)

// 4. Parse every HTML page for metadata, headings, schema, links, attribution, noindex
const titles = new Map()
const descriptions = new Map()
const canonicals = new Map()
const linkGraph = new Map()
const creatorsWithoutSameAs = new Set()

for (const rel of htmlFiles) {
  const html = readFileSync(join(dist, rel), 'utf8')
  const urlPath = rel === 'index.html' ? '/' : rel === '404.html' ? '/404.html' : '/' + rel.replace(/index\.html$/, '')
  const expectedCanonical = 'https://dadhichi.works' + urlPath
  const is404 = urlPath === '/404.html'

  check('generated pages contain no retired IDs', urlPath, !hasRetiredId(html))
  check('site copy makes no tested claim', urlPath, !/\btested\b/i.test(siteCopy(html, urlPath)))
  // Home is prerendered from the app, so its labels sit among icons and comments.
  const label = markup => markup.replace(/<!--.*?-->|<[^>]*>/gs, '').trim()
  const linksIn = section => [...(section || '').matchAll(/<a href="([^"]+)"[^>]*>(.*?)<\/a>/gs)]
    .map(([, href, markup]) => [label(markup), new URL(href, expectedCanonical).href.replace('https://dadhichi.works', '')])
  const menu = linksIn(html.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)?.[1])
  const footer = new Map(linksIn(html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1]))
  // Home carries the app's own search button instead of a link that opens the app.
  check('static menu links to Playbooks, Creators, Library and app Search', urlPath,
    JSON.stringify(menu) === JSON.stringify([['Playbooks', '/playbooks/'], ['Creators', '/creators/'],
      ['Library', '/prompts/'], ...(urlPath === '/' ? [] : [['Search', '/#/search']])]) &&
    (urlPath !== '/' || /<button[^>]*class="search-trigger"/.test(html)))
  check('footer links to Collections, Guides and About', urlPath,
    ['Collections', 'Guides', 'About'].every(name => footer.get(name) === '/' + name.toLowerCase() + '/'))
  if (urlPath !== '/') {
    check(
      'static footer repo link uses current open-source label and GitHub title',
      urlPath,
      html.includes(`href="${publicRepo}" rel="noopener noreferrer" title="${OPEN_SOURCE.linkTitle}"`) &&
        html.includes(`>${OPEN_SOURCE.label}</a>`),
    )
  } else {
    check(
      'static Home hero repo link uses current open-source label and GitHub title',
      urlPath,
      label(html.match(new RegExp(`<a class="chapter source-link" href="${publicRepo}" title="${OPEN_SOURCE.linkTitle}"[^>]*>(.*?)</a>`, 's'))?.[1] || '') ===
        OPEN_SOURCE.label,
    )
  }
  if (urlPath === '/') {
    const buttons = linksIn(html.match(/<div class="intro-links">([\s\S]*?)<\/div>/)?.[1])
    check('Home has one playbooks action and current counts', urlPath,
      buttons.length === 1 && buttons[0][0] === HOME_COPY.buttonLabel && buttons[0][1] === '/playbooks/' &&
      html.includes(HOME_COPY.smallLine(currentPrompts.length, data.engineers.length)))
    check('Home links to all featured workflows', urlPath,
      HOME_COPY.picks.every(p => html.includes(`href="./prompts/${p.id}/"`)))
  }

  // Extract metadata
  const titleMatch = html.match(/<title>([^<]*)<\/title>/)
  const descMatch = html.match(/<meta name="description" content="([^"]*)"/)
  const robotsMatch = html.match(/<meta name="robots" content="([^"]*)"/)
  const canonMatch = html.match(/<link rel="canonical" href="([^"]*)"/)
  const ogTitle = html.match(/<meta property="og:title" content="([^"]*)"/)
  const ogImage = html.match(/<meta property="og:image" content="([^"]*)"/)
  const schemaMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]

  const titleText = decodeHtml(titleMatch?.[1] || '')
  const descText = decodeHtml(descMatch?.[1] || '')
  const robotsText = robotsMatch?.[1] || ''
  const canonText = canonMatch?.[1] || ''

  check('every page has a non-empty title', urlPath, titleText.length >= 15 && titleText.length <= 75)
  check('every page has a clean meta description (<=160 chars)', urlPath, descText.length >= 40 && descText.length <= 160)
  check('every page has Open Graph title & image', urlPath, Boolean(ogTitle?.[1]) && /^https:\/\/dadhichi\.works\//.test(ogImage?.[1] || ''))

  if (urlPath === '/') {
    const expectedHomeDesc = homeDescription(currentPrompts.length, creatorsWithPrompts.length)
    check(
      'homepage title and description match generator with live counts',
      `${titleText} | ${descText.length}`,
      titleText === homeTitle && descText === expectedHomeDesc && descText.length <= 160,
    )
  }

  if (is404) {
    check('404 page is noindex,nofollow', urlPath, robotsText === 'noindex,nofollow')
  } else {
    check('indexable page has index,follow robots directive', urlPath, robotsText.startsWith('index,follow'))
    check('canonical URL is self-referencing', urlPath, canonText === expectedCanonical)
    check('canonical URL is in sitemap.xml', urlPath, sitemapLocs.includes(canonText))
    check('page titles are unique', `${urlPath} (${titleText})`, !titles.has(titleText))
    check('meta descriptions are unique', `${urlPath}`, !descriptions.has(descText))
    check('canonical URLs are unique', urlPath, !canonicals.has(canonText))
    titles.set(titleText, urlPath)
    descriptions.set(descText, urlPath)
    canonicals.set(canonText, urlPath)
  }

  // Heading structure (single H1, non-empty)
  const h1Matches = [...html.matchAll(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/g)]
  check('every page has exactly one <h1> in initial HTML', urlPath, h1Matches.length === 1)

  // Semantic HTML on prompts with Markdown headings/lists
  if (urlPath.startsWith('/prompts/') && urlPath !== '/prompts/') {
    const id = urlPath.replace(/^\/prompts\/|\/$/g, '')
    const p = currentPrompts.find((x) => x.id === id)
    check('workflow page has semantic workflow-body article', urlPath, html.includes('<article class="workflow-body"'))
    check('workflow page preserves raw verbatim pre', urlPath, html.includes('<pre data-raw-prompt>'))
    check('workflow page links back to its creator profile', urlPath, html.includes(`../../creators/${encodeURIComponent(p.account)}/`))
    check('workflow page links to original source', urlPath, html.includes(`href="${p.source.replaceAll('&', '&amp;')}"`))
    if (/^#{1,4}\s/m.test(p.prompt)) {
      check('markdown headings render as semantic <h2>/<h3>/<h4>', urlPath, /<h[234]>/.test(html))
    }
  }

  // Creator pages link to all their current workflows
  if (urlPath.startsWith('/creators/') && urlPath !== '/creators/') {
    const account = urlPath.replace(/^\/creators\/|\/$/g, '')
    const person = peopleByAccount.get(account)
    const theirPrompts = person.promptIds.filter((id) => currentPrompts.some((p) => p.id === id))
    for (const pid of theirPrompts) {
      check('creator page links to every documented workflow', `${account} -> ${pid}`, html.includes(`../../prompts/${encodeURIComponent(pid)}/`))
    }
    check('creator page states verified date', urlPath, html.includes('Verified '))
  }

  // Validate JSON-LD
  let schemas = []
  try {
    schemas = schemaMatches.map((m) => JSON.parse(m[1]))
  } catch {
    schemas = []
  }
  const schema = schemas[0] || null
  check(
    'valid JSON-LD script present',
    urlPath,
    schemas.length > 0 && schemas.every((s) => s && s['@context'] === 'https://schema.org'),
  )
  const softwareSchemas = schemas.filter((s) => s?.['@type'] === 'SoftwareSourceCode')
  if (urlPath !== '/about/') {
    check('SoftwareSourceCode JSON-LD appears only on /about/', urlPath, softwareSchemas.length === 0)
  }
  if (schema && !is404) {
    if (urlPath === '/') {
      check(
        'homepage schema is WebSite with Organization publisher',
        urlPath,
        schema['@type'] === 'WebSite' &&
          schema.publisher?.['@type'] === 'Organization' &&
          schema.description === brandDefinition &&
          !('license' in schema),
      )
    } else if (urlPath === '/creators/') {
      const mainHtml = html.match(/<main>([\s\S]*?)<\/main>/)?.[1] || ''
      const visibleAccounts = [...mainHtml.matchAll(/<a class="row" href="\.\/([^"/]+)\/">/g)].map((m) =>
        decodeURIComponent(m[1]),
      )
      const schemaAccounts = (schema.mainEntity?.itemListElement || []).map((item) =>
        decodeURIComponent(item.url.replace('https://dadhichi.works/creators/', '').replace(/\/$/, '')),
      )
      check(
        'creator directory ItemList order matches visible order',
        `${visibleAccounts.length} vs ${schemaAccounts.length}`,
        schema['@type'] === 'CollectionPage' &&
          schema.mainEntity?.['@type'] === 'ItemList' &&
          visibleAccounts.length === creatorsWithPrompts.length &&
          JSON.stringify(visibleAccounts) === JSON.stringify(schemaAccounts),
      )
    } else if (urlPath.startsWith('/creators/') && urlPath !== '/creators/') {
      const account = urlPath.replace(/^\/creators\/|\/$/g, '')
      const person = peopleByAccount.get(account)
      const expectedType = person.tier === 'lab' ? 'Organization' : 'Person'
      const sameAs = schema.mainEntity?.sameAs
      if (sameAs === undefined) creatorsWithoutSameAs.add(account)
      const sameAsValid =
        sameAs === undefined || (Array.isArray(sameAs) && sameAs.length > 0 && sameAs.every(isProfileUrl))
      check(
        'creator page uses ProfilePage with mainEntity and profile-level sameAs',
        urlPath,
        schema['@type'] === 'ProfilePage' &&
          schema.mainEntity?.['@type'] === expectedType &&
          schema.mainEntity?.name === person.name &&
          sameAsValid &&
          schema.breadcrumb?.['@type'] === 'BreadcrumbList',
      )
    } else if (urlPath.startsWith('/prompts/') && urlPath !== '/prompts/') {
      const id = urlPath.replace(/^\/prompts\/|\/$/g, '')
      const p = currentPromptById.get(id)
      const person = peopleByAccount.get(p.account)
      const work = schema.mainEntity
      const expectedAuthorId = `https://dadhichi.works/creators/${encodeURIComponent(p.account)}/#creator`
      const authorIdOk = p.author === person.name ? work?.author?.['@id'] === expectedAuthorId : !('@id' in (work?.author || {}))
      check(
        'workflow page uses CreativeWork linked to creator and source',
        urlPath,
        schema['@type'] === 'WebPage' &&
          work?.['@type'] === 'CreativeWork' &&
          work.author?.name === p.author &&
          work.author?.['@type'] === (person.tier === 'lab' ? 'Organization' : 'Person') &&
          authorIdOk &&
          work.isBasedOn === p.source &&
          (isTheoPost(p) ? !('license' in work) : /^https:\/\//.test(work.license || '')) &&
          schema.breadcrumb?.['@type'] === 'BreadcrumbList',
      )
    } else if (urlPath.startsWith('/guides/') && urlPath !== '/guides/') {
      const slug = urlPath.replace(/^\/guides\/|\/$/g, '')
      const guide = guidesBySlug.get(slug)
      check(
        'editorial guide uses Article schema with citations and mentions',
        urlPath,
        schema['@type'] === 'Article' && Array.isArray(schema.citation) && schema.citation.length > 0 && Array.isArray(schema.mentions),
      )
      const citedIds = [...new Set((guide?.sections || []).flatMap((sec) => sec.promptIds || []))]
      for (const pid of citedIds) {
        const p = currentPromptById.get(pid)
        const expectedLicence = isTheoPost(p) || !p.provenance.licence.name ? 'No license specified' : p.provenance.licence.name
        const sourceHref = p.source.replaceAll('&', '&amp;')
        check(
          'every guide shows source link and licence for each cited prompt',
          `${slug} -> ${pid}`,
          html.includes(`href="${sourceHref}" rel="noopener noreferrer">Original source</a>`) &&
            html.includes(`By ${p.author.replaceAll('&', '&amp;')}`) &&
            html.includes(p.provenance.label) &&
            html.includes(expectedLicence),
        )
      }
      if (newGuideSlugs.has(slug)) {
        const mainHtml = html.match(/<main>([\s\S]*?)<\/main>/)?.[1] || ''
        const wordCount = decodeHtml(mainHtml.replace(/<[^>]+>/g, ' ')).trim().split(/\s+/).filter(Boolean).length
        const quoteCount = (mainHtml.match(/<blockquote\b/g) || []).length
        const tableCount = (mainHtml.match(/<table\b/g) || []).length
        check(
          'new guides have >=700 words, >=3 quotes and >=1 table',
          `${slug} (words=${wordCount}, quotes=${quoteCount}, tables=${tableCount})`,
          wordCount >= 700 && quoteCount >= 3 && tableCount >= 1,
        )
      }
    } else if (urlPath === '/about/') {
      const firstPara = html.match(/<h1[^>]*>[\s\S]*?<\/h1>\s*<p[^>]*>([\s\S]*?)<\/p>/)?.[1] || ''
      const firstParaText = decodeHtml(firstPara.replace(/<[^>]+>/g, '')).trim()
      const fourCreatorsLinked = ['garrytan', 'addyosmani', 'pbakaus', 'danielmiessler'].every((acc) =>
        html.includes(`../creators/${acc}/`),
      )
      const sw = softwareSchemas[0]
      check(
        'about page has definition first, four creator links, and one SoftwareSourceCode schema',
        urlPath,
        schema['@type'] === 'AboutPage' &&
          firstParaText.startsWith(brandDefinition) &&
          fourCreatorsLinked &&
          softwareSchemas.length === 1 &&
          sw?.name === 'Dadhichi' &&
          sw?.codeRepository === publicRepo &&
          sw?.license === publicRepo + '/blob/main/LICENSE' &&
          sw?.programmingLanguage === 'TypeScript',
      )
    } else {
      check(
        'collection/index pages use CollectionPage with ItemList',
        urlPath,
        schema['@type'] === 'CollectionPage' && schema.mainEntity?.['@type'] === 'ItemList' && !('license' in schema),
      )
    }
  }

  // Internal link graph & broken link verification
  const hrefs = [...html.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map((m) => m[1])
  const targets = new Set()
  for (const h of hrefs) {
    if (h.startsWith('http://') || h.startsWith('https://') || h.startsWith('mailto:') || h.startsWith('#')) continue
    const clean = h.split('#')[0].split('?')[0]
    const resolved = new URL(clean, 'https://dadhichi.works' + urlPath).pathname
    targets.add(resolved)
    const targetFile = resolved.endsWith('/') ? join(dist, resolved.slice(1), 'index.html') : join(dist, resolved.slice(1))
    check('no broken internal links', `${urlPath} -> ${h}`, existsSync(targetFile))
  }
  linkGraph.set(urlPath, [...targets])
}

const expectedNoSameAs = ['danielmiessler', 'github', 'google-labs-code', 'notion', 'alirezarezvani', 'coreyhaines31', 'openai', 'damien-xai']
check(
  'creators without profile-level URLs omit sameAs',
  `count=${creatorsWithoutSameAs.size}`,
  creatorsWithoutSameAs.size >= 8 && expectedNoSameAs.every((acc) => creatorsWithoutSameAs.has(acc)),
)

// 5. Static HTML crawlability & max crawl depth from '/' (without JS)
const depths = new Map([['/', 0]])
const queue = [['/', 0]]
while (queue.length) {
  const [cur, d] = queue.shift()
  for (const nxt of linkGraph.get(cur) || []) {
    if (!depths.has(nxt)) {
      depths.set(nxt, d + 1)
      queue.push([nxt, d + 1])
    }
  }
}
const indexablePaths = htmlFiles
  .filter((f) => f !== '404.html')
  .map((f) => (f === 'index.html' ? '/' : '/' + f.replace(/index\.html$/, '')))
const unreachable = indexablePaths.filter((p) => !depths.has(p))
const maxDepth = Math.max(...[...depths.values()])
check('100% of indexable pages are reachable from / without JavaScript', `unreachable=${unreachable.length} (${unreachable.slice(0, 3).join(', ')})`, unreachable.length === 0)
check('maximum static crawl depth from / is <= 3 clicks', `maxDepth=${maxDepth}`, maxDepth <= 3)

// 6. Live local HTTP check across all sitemap URLs + 404 soft-404 check
const types = { '.html': 'text/html', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  try {
    const file = resolve(dist, '.' + p.replace(/\/$/, '/index.html'))
    if (!file.startsWith(dist + '/') || !statSync(file).isFile()) throw Error()
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(readFileSync(file))
  } catch {
    res.writeHead(404, { 'content-type': 'text/html' }).end(readFileSync(join(dist, '404.html')))
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const localBase = `http://127.0.0.1:${server.address().port}`

try {
  for (const loc of sitemapLocs) {
    const pathname = new URL(loc).pathname
    const r = await fetch(localBase + pathname)
    check('every sitemap URL returns HTTP 200', pathname, r.status === 200)
  }
  for (const missing of ['/creators/not-a-real-creator/', '/prompts/not-a-real-prompt/', '/collections/nope/', '/guides/nope/', '/playbooks/nope/']) {
    const r = await fetch(localBase + missing)
    const body = await r.text()
    check('invalid URLs return genuine HTTP 404 with noindex (no soft 404)', missing, r.status === 404 && body.includes('noindex,nofollow'))
  }
} finally {
  server.close()
}

// Report
const lines = Object.entries(failures).map(
  ([rule, list]) => `${list.length ? 'FAIL' : 'pass'}  ${rule}${list.length ? ` · ${list.length} · ${list.slice(0, 3).join(' | ')}` : ''}`,
)
console.log(lines.join('\n'))
const failedCount = Object.values(failures).filter((l) => l.length > 0).length
console.log(
  `\nSEO audit summary: ${sitemapLocs.length} sitemap URLs, ${creatorsWithPrompts.length} creators, ${currentPrompts.length} workflows, ${COLLECTIONS.length} collections, ${data.playbooks.length} playbooks, ${GUIDES.length} guides, max crawl depth=${maxDepth}, failed rules=${failedCount}`,
)
assert.equal(failedCount, 0, 'SEO regression audit failed')
