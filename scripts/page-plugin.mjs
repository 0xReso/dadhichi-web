import { discovery, homeMetadata, homeStaticHtml } from './discovery.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'

// CI passes the commit it built. Local builds say so, because the tree may hold uncommitted work.
export function buildId() {
  if (process.env.CF_PAGES_COMMIT_SHA) return process.env.CF_PAGES_COMMIT_SHA
  if (process.env.DADHICHI_BUILD_ID) return process.env.DADHICHI_BUILD_ID
  try {
    const head = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] })
    return 'local-' + head.toString().trim()
  } catch {
    return 'local'
  }
}

const file = (path) => new URL('../public/' + path, import.meta.url)
const mark = (theme) =>
  'data:image/svg+xml;base64,' + readFileSync(file(`brand/dadhichi-mark-plain-${theme}.svg`)).toString('base64')

/** Puts the build id, the marks, initial semantic home HTML and the real size of the library in the HTML. */
export function page() {
  let base, contact
  const catalog = () => JSON.parse(readFileSync(file('data/library.json'), 'utf8'))
  return {
    name: 'dadhichi-page',
    configResolved(config) {
      contact = config.env.VITE_PROBLEM_CONTACT || 'https://github.com/0xReso/dadhichi-web/issues/new'
      const site = new URL(config.env.VITE_SITE_URL || 'https://dadhichi.works/')
      if (!/^https?:$/.test(site.protocol) || site.search || site.hash || site.username || site.password)
        throw Error('VITE_SITE_URL must be a site base URL')
      base = site.href.replace(/\/?$/, '/')
    },
    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      emit('favicon.ico', readFileSync(file('brand/favicon.ico')))
      discovery(catalog(), base, emit, contact)
    },
    transformIndexHtml: (html) => {
      const data = catalog()
      return {
        html: html
          .replace('<!--DISCOVERY-->', () => homeMetadata(base, data))
          .replace('<!--HOME_STATIC-->', () => homeStaticHtml(data))
          .replace('__LIBRARY_BYTES__', String(statSync(file('data/library.json')).size))
          .replace('__MARK_LIGHT__', mark('light'))
          .replace('__MARK_DARK__', mark('dark')),
        tags: [{ tag: 'meta', attrs: { name: 'dadhichi-build', content: buildId() }, injectTo: 'head' }],
      }
    },
  }
}
