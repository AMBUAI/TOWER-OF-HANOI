import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** Tracks which box a element occupies, re-measuring on resize. */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const measure = () => {
      const rect = element.getBoundingClientRect()
      setSize((previous) =>
        Math.abs(previous.width - rect.width) < 0.5 && Math.abs(previous.height - rect.height) < 0.5
          ? previous
          : { width: rect.width, height: rect.height },
      )
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, ...size }
}

/** True when the visitor asked the OS to reduce motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return reduced
}

/**
 * Session clock. Ticks locally so the board never re-renders because of the
 * timer, and freezes on the exact millisecond the puzzle is solved.
 */
export function useElapsed(startedAt: number | null, running: boolean, frozenMs: number): number {
  const [displayed, setDisplayed] = useState(frozenMs)

  useEffect(() => {
    if (startedAt === null) return

    setDisplayed(Math.max(0, performance.now() - startedAt))
    if (!running) return

    const id = window.setInterval(() => setDisplayed(Math.max(0, performance.now() - startedAt)), 200)
    return () => window.clearInterval(id)
  }, [startedAt, running])

  if (startedAt === null) return 0
  if (running) return displayed
  return frozenMs > 0 ? frozenMs : displayed
}
