import { motion, useReducedMotion } from 'motion/react'

// Draw once as the phrase comes into view, keeping the text readable throughout.
export function Ink({ children, highlight = false }: { children: string; highlight?: boolean }) {
  const reduced = useReducedMotion()
  return (
    <span className={highlight ? 'ink mark' : 'ink'}>
      {children}
      <svg viewBox="0 0 240 20" preserveAspectRatio="none" aria-hidden="true">
        <motion.path
          d={highlight ? 'M5 11 L235 9' : 'M3 14 Q105 -3 236 9 Q207 9 170 16'}
          initial={reduced ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: reduced ? 0 : 0.72, ease: [0.22, 0.6, 0.25, 1], delay: reduced ? 0 : 0.14 }}
        />
      </svg>
    </span>
  )
}
