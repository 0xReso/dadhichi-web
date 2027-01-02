import { discovery, fontWait, homeMetadata, homeStaticHtml } from './discovery.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { renderToString } from 'react-dom/server'
import { build } from 'vite'
import { kitPath, obsidianZip } from './obsidian-kit.mjs'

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

/** Renders Home with the app's own components, so the first paint and the running app are the same page. */
async function prerender(library, { root, mode }) {
  const outDir = 'node_modules/.prerender'
  // The markup only needs class names, so the styles stay with the main build.
  const skipStyles = { name: 'skip-styles', enforce: 'pre', load: (id) => (id.endsWith('.css') ? '' : undefined) }
  await build({
    root, mode, configFile: false, logLevel: 'warn', plugins: [skipStyles, react()],
    build: { ssr: 'src/main.tsx', outDir, emptyOutDir: true, copyPublicDir: false, minify: false,
      rolldownOptions: { output: { entryFileNames: 'main.mjs' } } },
  })
  globalThis.prerenderLibrary = library
  const { app } = await import(pathToFileURL(root + '/' + outDir + '/main.mjs').href + '?' + Date.now())
  // React puts image preloads first. The images are right there in the markup.
  return renderToString(app).replace(/^(<link[^>]*>)+/, '')
}

/** Puts the build id, the prerendered Home and the real size of the library in the HTML. */
export function page() {
  let base, contact, home, site
  const catalog = () => JSON.parse(readFileSync(file('data/library.json'), 'utf8'))
  return {
    name: 'dadhichi-page',
    configResolved(config) {
      site = config
      contact = config.env.VITE_PROBLEM_CONTACT || 'https://github.com/0xReso/dadhichi-web/issues/new'
      const url = new URL(config.env.VITE_SITE_URL || 'https://dadhichi.works/')
      if (!/^https?:$/.test(url.protocol) || url.search || url.hash || url.username || url.password)
        throw Error('VITE_SITE_URL must be a site base URL')
      base = url.href.replace(/\/?$/, '/')
    },
    // The dev server starts without a prerendered Home and mounts the app instead.
    async buildStart() {
      home = site.command === 'build' ? await prerender(catalog(), site) : ''
    },
    configureServer(server) {
      server.middlewares.use('/' + kitPath, (_req, res) => {
        res.setHeader('Content-Type', 'application/zip')
        res.end(Buffer.from(obsidianZip(catalog())))
      })
    },
    generateBundle() {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      emit('favicon.ico', readFileSync(file('brand/favicon.ico')))
      const data = catalog()
      if (data.meta.publicRelease) emit(kitPath, obsidianZip(data))
      discovery(data, base, emit, contact)
    },
    transformIndexHtml: (html) => {
      const data = catalog()
      return {
        html: html
          .replace('<!--DISCOVERY-->', () => homeMetadata(base, data))
          .replace('<!--FONT_WAIT-->', () => fontWait)
          .replace('<!--HOME_APP-->', () => home)
          .replace('<!--HOME_STATIC-->', () => homeStaticHtml(data))
          .replace('__LIBRARY_BYTES__', String(statSync(file('data/library.json')).size)),
        tags: [{ tag: 'meta', attrs: { name: 'dadhichi-build', content: buildId() }, injectTo: 'head' }],
      }
    },
  }
}
