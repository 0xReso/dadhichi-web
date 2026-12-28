import type { ComponentPropsWithRef, MouseEvent } from 'react'
import { cleanHref } from './data'

type Props = Omit<ComponentPropsWithRef<'a'>, 'href'> & { to: string }

export function isPlainClick(event: MouseEvent<HTMLAnchorElement>) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}

export function AppLink({ to, onClick, ...props }: Props) {
  return (
    <a
      {...props}
      href={cleanHref(to)}
      onClick={(event) => {
        onClick?.(event)
        const { target } = event.currentTarget
        if (event.defaultPrevented || !isPlainClick(event) || (target && target !== '_self')) return
        event.preventDefault()
        if (location.hash !== to) location.hash = to
      }}
    />
  )
}
