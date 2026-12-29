import { ArrowUpRight, GitPullRequest, Keyboard } from 'lucide-react'
import { problemContact, publicRepo } from './provenance'
import { meta } from './data'
import { useDesk } from './state'
import { OPEN_SOURCE } from './open-source'
import { BrandMark } from './ui'
import { Landing } from './Landing'
import { Spotlight } from './Spotlight'

const contactHref = problemContact.startsWith('https://') ? problemContact : 'mailto:' + problemContact

export function Desk() {
  const { show } = useDesk()
  return (
    <main className="desk">
      <Landing />
      <Spotlight />
      <section className="shelves">
        <section className="origin">
          <h2>Why Dadhichi?</h2>
          <p>
            I built Dadhichi because I wanted one place to find useful prompts, instructions, and workflows.
            I was tired of jumping between tabs, digging through bookmarks, and trying to remember
            where I’d seen the one I needed.
          </p>
        </section>
        <section className="origin contribute" aria-labelledby="contribute-heading">
          <h2 id="contribute-heading">{OPEN_SOURCE.heading}</h2>
          <div>
            <dl>
              {OPEN_SOURCE.rows.map(([label, text]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {label === 'App code' ? (
                      <>
                        <a href={publicRepo + '/blob/main/LICENSE'}>MIT license</a>
                        {text.slice('MIT license'.length)}
                      </>
                    ) : text}
                  </dd>
                </div>
              ))}
            </dl>
            <a className="contribute-link" href={publicRepo + '/blob/main/CONTRIBUTING.md'}>
              <GitPullRequest aria-hidden="true" /> How to contribute <ArrowUpRight aria-hidden="true" />
            </a>
            {problemContact && (
              <a className="contribute-link" href={contactHref}>Report a problem or request removal</a>
            )}
          </div>
        </section>
        <footer>
          <a
            className="footer-source"
            href={publicRepo}
            title={OPEN_SOURCE.linkTitle}
            aria-label={`${OPEN_SOURCE.label} — ${OPEN_SOURCE.linkTitle}`}
          >
            <BrandMark brand="github" size={18} /> {OPEN_SOURCE.label} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
          {problemContact && (
            <a data-enquiries="" href={contactHref}>
              {problemContact.startsWith('https://') ? 'Contact us' : problemContact}
            </a>
          )}
          {meta.publicRelease && (
            <>
              <a href="./creators/">Creators</a>
              <a href="./collections/">Collections</a>
              <a href="./playbooks/">Playbooks</a>
              <a href="./guides/">Guides</a>
              <a href="./prompts/">Prompts</a>
              <a href="./about/">About</a>
            </>
          )}
          <a href="#/brand">
            Brand Kit <ArrowUpRight />
          </a>
          <button onClick={() => show({ kind: 'help' })}>
            <Keyboard /> Shortcuts <kbd>?</kbd>
          </button>
        </footer>
      </section>
    </main>
  )
}
