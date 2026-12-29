import { useRef, useState } from 'react'
import { Share } from 'lucide-react'
import { useDesk, useReady } from './state'
import { BrandMark } from './ui'

const chats = [
  ['ChatGPT', 'https://chatgpt.com/'],
  ['Claude', 'https://claude.ai/new'],
  ['Gemini', 'https://gemini.google.com/app'],
] as const

// Keep private edits out of URLs. Only offer a deeplink for short published text.
export function Launch({ text, edited = false }: { text: string; edited?: boolean }) {
  const { toast } = useDesk()
  const ready = useReady()
  const [status, setStatus] = useState<{
    text: string
    copied: boolean
    destination?: string[]
  }>()
  const recovery = useRef<HTMLTextAreaElement>(null)
  const current = status?.text === text ? status : undefined
  const cursor = !edited && text.length < 1800 ? 'https://cursor.com/link/prompt?text=' + encodeURIComponent(text) : ''
  async function openChat(name: string, url: string) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      recovery.current?.focus()
      recovery.current?.select()
      setStatus({ text, copied: false, destination: [name, url] })
      return
    }
    // Some browsers consume user activation while waiting for the clipboard.
    // Keep a normal link available if they suppress the new tab.
    setStatus({ text, copied: true, destination: [name, url] })
    window.open(url, '_blank', 'noopener,noreferrer')
    toast('Copied · Paste into ' + name)
  }
  async function share() {
    try {
      await navigator.share({ text })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setStatus({ text, copied: false })
    }
  }
  return (
    <div className="launch">
      <div className="launch-label"><strong>Use this prompt</strong> Copy, open and paste into chat.</div>
      <div className="destinations">
        {chats.map(([name, url]) => (
          <a key={name} href={url} target="_blank" rel="noopener noreferrer" onClick={event => {
            event.preventDefault()
            void openChat(name, url)
          }}>
            <BrandMark brand={name.toLowerCase()} /> {name}
          </a>
        ))}
        {cursor && cursor.length <= 2000 && (
          <a href={cursor} target="_blank" rel="noopener noreferrer" title="Open with prompt prefilled in Cursor"><BrandMark brand="cursor" /> Fill Cursor</a>
        )}
        {(!ready || typeof navigator.share === 'function') && (
          <button data-needs="share" onClick={share} aria-label="Share prompt to another app"><Share /></button>
        )}
      </div>
      {current && (
        <div className="launch-recovery">
          {!current.copied && (
            <label role="alert">
              {current.destination ? 'Clipboard unavailable.' : 'Sharing unavailable.'} Copy the selected text manually.
              <textarea ref={recovery} autoFocus readOnly value={text} onFocus={e => e.target.select()} />
            </label>
          )}
          {current.destination && (
            <a href={current.destination[1]} target="_blank" rel="noopener noreferrer">
              {current.copied ? 'If the tab didn’t open, open ' : 'After copying, open '}{current.destination[0]}
            </a>
          )}
        </div>
      )}
    </div>
  )
}
