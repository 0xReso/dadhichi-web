// Automated SEO, GEO & Creator-First Discovery Regression Suite.
// Validates the full generated dist/ inventory against HTTP, metadata, canonical,
// structured data, link-graph, attribution, and crawler-policy invariants.

import { HOME_COPY } from '../src/home-copy.ts'
import { hasRetiredId, siteCopy } from './catalog-checks.mjs'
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
const creatorsWithPrompts = data.engineers.filter((e) =>
  e.promptIds.some((id) => currentPrompts.some((p) => p.id === id)),
)
const peopleByAccount = new Map(data.engineers.map((e) => [e.account, e]))

const failures = {}
const check = (rule, where, ok) => {
  failures[rule] ??= []
  if (!ok) failures[rule].push(where)
}

// Walk all generated HTML files
const htmlFiles = []
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.endsWith('.html')) htmlFiles.push(relative(dist, full))
  }
}
walk(dist)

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
  sitemapLocs.length === expectedSitemapCount,
)

// 3. Validate machine-readable discovery files
for (const file of ['llms.txt', 'feed.xml', 'discovery-index.json', '_headers']) {
  check('discovery artifact exists', file, existsSync(join(dist, file)))
}
const manifest = JSON.parse(readFileSync(join(dist, 'discovery-index.json'), 'utf8'))
check(
  'discovery-index.json counts match live catalog',
  'discovery-index.json',
  manifest.counts.creators === creatorsWithPrompts.length &&
    manifest.counts.workflows === currentPrompts.length &&
    manifest.counts.collections === COLLECTIONS.length &&
    manifest.counts.playbooks === data.playbooks.length &&
    manifest.counts.guides === GUIDES.length,
)
const feedXml = readFileSync(join(dist, 'feed.xml'), 'utf8')
check('feed.xml is valid Atom with entries', 'feed.xml', feedXml.includes('<feed xmlns="http://www.w3.org/2005/Atom">') && feedXml.includes('<entry>'))

// 4. Parse every HTML page for metadata, headings, schema, links, attribution, noindex
const titles = new Map()
const descriptions = new Map()
const canonicals = new Map()
const linkGraph = new Map()

for (const rel of htmlFiles) {
  const html = readFileSync(join(dist, rel), 'utf8')
  const urlPath = rel === 'index.html' ? '/' : rel === '404.html' ? '/404.html' : '/' + rel.replace(/index\.html$/, '')
  const expectedCanonical = 'https://dadhichi.works' + urlPath
  const is404 = urlPath === '/404.html'

  check('generated pages contain no retired IDs', urlPath, !hasRetiredId(html))
  check('site copy makes no tested claim', urlPath, !/\btested\b/i.test(siteCopy(html, urlPath)))
  const linksIn = section => [...(section || '').matchAll(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g)]
    .map(([, href, label]) => [label, new URL(href, expectedCanonical).href.replace('https://dadhichi.works', '')])
  const menu = linksIn(html.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)?.[1])
  const footer = new Map(linksIn(html.match(/<footer>([\s\S]*?)<\/footer>/)?.[1]))
  check('static menu links to Playbooks, Creators, Library and app Search', urlPath,
    JSON.stringify(menu) === JSON.stringify([['Playbooks', '/playbooks/'], ['Creators', '/creators/'],
      ['Library', '/prompts/'], ['Search', '/#/search']]))
  check('footer links to Collections, Guides and About', urlPath,
    ['Collections', 'Guides', 'About'].every(name => footer.get(name) === '/' + name.toLowerCase() + '/'))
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
  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)

  const titleText = titleMatch?.[1] || ''
  const descText = descMatch?.[1] || ''
  const robotsText = robotsMatch?.[1] || ''
  const canonText = canonMatch?.[1] || ''

  check('every page has a non-empty title', urlPath, titleText.length >= 15 && titleText.length <= 75)
  check('every page has a clean meta description (<=160 chars)', urlPath, descText.length >= 40 && descText.length <= 160)
  check('every page has Open Graph title & image', urlPath, Boolean(ogTitle?.[1]) && /^https:\/\/dadhichi\.works\//.test(ogImage?.[1] || ''))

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
  let schema = null
  try {
    schema = schemaMatch ? JSON.parse(schemaMatch[1]) : null
  } catch {
    schema = null
  }
  check('valid JSON-LD script present', urlPath, Boolean(schema && schema['@context'] === 'https://schema.org'))
  if (schema && !is404) {
    if (urlPath === '/') {
      check('homepage schema is WebSite with Organization publisher', urlPath, schema['@type'] === 'WebSite' && schema.publisher?.['@type'] === 'Organization')
    } else if (urlPath.startsWith('/creators/') && urlPath !== '/creators/') {
      const account = urlPath.replace(/^\/creators\/|\/$/g, '')
      const person = peopleByAccount.get(account)
      const expectedType = person.tier === 'lab' ? 'Organization' : 'Person'
      check(
        'creator page uses ProfilePage with mainEntity and verified sameAs',
        urlPath,
        schema['@type'] === 'ProfilePage' &&
          schema.mainEntity?.['@type'] === expectedType &&
          schema.mainEntity?.name === person.name &&
          Array.isArray(schema.mainEntity?.sameAs) &&
          schema.mainEntity.sameAs.length > 0 &&
          schema.breadcrumb?.['@type'] === 'BreadcrumbList',
      )
    } else if (urlPath.startsWith('/prompts/') && urlPath !== '/prompts/') {
      const id = urlPath.replace(/^\/prompts\/|\/$/g, '')
      const p = currentPrompts.find((x) => x.id === id)
      const person = peopleByAccount.get(p.account)
      const work = schema.mainEntity
      check(
        'workflow page uses CreativeWork linked to creator and source',
        urlPath,
        schema['@type'] === 'WebPage' &&
          work?.['@type'] === 'CreativeWork' &&
          work.author?.name === p.author &&
          work.author?.['@type'] === (person.tier === 'lab' ? 'Organization' : 'Person') &&
          work.isBasedOn === p.source &&
          (isTheoPost(p) ? !('license' in work) : /^https:\/\//.test(work.license || '')) &&
          schema.breadcrumb?.['@type'] === 'BreadcrumbList',
      )
    } else if (urlPath.startsWith('/guides/') && urlPath !== '/guides/') {
      check(
        'editorial guide uses Article schema with citations and mentions',
        urlPath,
        schema['@type'] === 'Article' && Array.isArray(schema.citation) && schema.citation.length > 0 && Array.isArray(schema.mentions),
      )
    } else if (urlPath === '/about/') {
      check('about page uses AboutPage schema', urlPath, schema['@type'] === 'AboutPage')
    } else {
      check('collection/index pages use CollectionPage with ItemList', urlPath, schema['@type'] === 'CollectionPage' && schema.mainEntity?.['@type'] === 'ItemList')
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
