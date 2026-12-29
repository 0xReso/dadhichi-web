import type { Library } from './types'

type Problem = 'offline' | 'http' | 'damaged' | 'slow' | 'network' | 'outdated' | 'crash'
type Request = { response: Promise<Response>; stop: AbortController }
declare global {
  // Defined by the plain script in index.html, so it also works when this bundle is missing.
  var boot: {
    first: Request
    request: (cache: RequestCache) => Request
    problem: (
      host: Element,
      kind: Problem,
      action?: () => boolean | void,
      code?: number,
    ) => HTMLButtonElement
  }
}

const stall = 20_000
class LoadError extends Error {
  kind: Problem
  code?: number
  constructor(kind: Problem, code?: number) {
    super(kind)
    this.kind = kind
    this.code = code
  }
}

async function read({ response, stop }: Request, onBytes: (n: number) => void): Promise<Library> {
  let timer = 0
  let stalled = false
  // Measures silence rather than total time, so a slow connection that is still moving can finish.
  const alive = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      stalled = true
      stop.abort()
    }, stall)
  }
  alive()
  try {
    const r = await response
    if (!r.ok) throw new LoadError('http', r.status)
    const reader = r.body!.getReader()
    const decoder = new TextDecoder()
    let text = ''
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      alive()
      size += value.length
      text += decoder.decode(value, { stream: true })
      onBytes(size)
    }
    try {
      const library = JSON.parse(text + decoder.decode())
      if (!library.meta || !library.prompts?.length || !library.trending?.items) throw Error()
      return library
    } catch {
      throw new LoadError('damaged')
    }
  } catch (error) {
    if (error instanceof LoadError) throw error
    throw new LoadError(stalled ? 'slow' : navigator.onLine ? 'network' : 'offline')
  } finally {
    clearTimeout(timer)
  }
}

/** Resolves only with a usable library. Until then the visitor sees progress, or a problem with a retry. */
export async function loadLibrary(): Promise<Library> {
  // Home already uses the reading face. Other views would only ask for it once they show, then rewrap.
  if (document.documentElement.dataset.route !== undefined) document.fonts.load("1em 'Source Serif 4'").catch(() => {})
  const host = document.querySelector('#boot .boot-status')!
  const loading = [...host.children]
  const bar = host.querySelector('progress')!
  const label = host.querySelector('[role=status]')!
  for (let request = boot.first; ; request = boot.request('reload')) {
    const slow = window.setTimeout(() => {
      host.classList.add('slow')
      label.textContent = 'Still loading the library. It is a large file, so a slow connection needs a little longer.'
    }, 6000)
    try {
      return await read(request, (n) => {
        if (n <= bar.max) bar.value = n
      })
    } catch (error) {
      const { kind, code } = error as LoadError
      await new Promise<void>((retry) => boot.problem(host, kind, retry, code))
      host.classList.remove('slow')
      bar.removeAttribute('value')
      label.textContent = 'Trying again…'
      host.replaceChildren(...loading)
    } finally {
      clearTimeout(slow)
    }
  }
}
