import { Component, type ReactNode } from 'react'

const missingFile = /dynamically imported module|module script|preload CSS/i
type Props = {
  children: ReactNode
  /** A failure clears when this changes, so choosing another page is a way out. */
  view: string
  /** Set for a view that covers the app. */
  close?: () => void
}

/** Keeps the rest of the app usable when one view fails, including a file removed by a new deploy. */
export class Recovery extends Component<Props, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : Error(String(error)) }
  }
  componentDidUpdate(before: Props) {
    if (this.state.error && before.view !== this.props.view) this.setState({ error: undefined })
  }
  show = (host: HTMLElement | null) => {
    if (!host) return
    const missing = missingFile.test(this.state.error!.message)
    const button = boot.problem(host, missing ? 'outdated' : 'crash')
    if (this.props.close) button.focus()
  }
  render() {
    const { children, close } = this.props
    if (!this.state.error) return children
    if (!close) return <main className="problem-page" ref={this.show} />
    return (
      <div className="problem-page over" role="dialog" aria-modal="true" aria-label="Reader">
        <div ref={this.show} className="contents" />
        <button className="problem-close btn" onClick={close}>
          Close
        </button>
      </div>
    )
  }
}
