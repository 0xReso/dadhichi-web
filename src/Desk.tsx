import { ArrowUpRight, GitPullRequest, Keyboard } from 'lucide-react'
import { problemContact, publicRepo } from './provenance'
import { meta } from './data'
import { useDesk } from './state'
import { Landing, LibraryCredit } from './Landing'
import { Spotlight } from './Spotlight'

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
          <h2 id="contribute-heading">Open source</h2>
          <div>
            <p>
              You can run Dadhichi locally or build on the app under the{' '}
              <a href={publicRepo + '/blob/main/LICENSE'}>MIT license</a>.
              Each creator’s work keeps its own terms.
            </p>
            <a className="contribute-link" href={publicRepo + '/blob/main/CONTRIBUTING.md'}>
              <GitPullRequest aria-hidden="true" /> How to contribute <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </section>
        <footer>
          <LibraryCredit />
          {problemContact && (
            <a data-enquiries="" href={problemContact.startsWith('https://') ? problemContact : 'mailto:' + problemContact}>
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
