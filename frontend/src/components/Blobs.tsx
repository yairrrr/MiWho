import { useEffect, useRef } from 'react'

/**
 * Friendly pastel blobs that drift behind every screen. Decoration only.
 * Poke one and it reacts: a surprised gasp with raised brows, or a giggle.
 */
const BLOBS = ['mint', 'sun', 'sky', 'peach', 'lilac'] as const
const REACTIONS = ['is-surprised', 'is-giggling'] as const
const REACTION_MS = 1300
/** Taps that land on real UI belong to that UI, never to a blob behind it. */
const UI_SURFACES = 'button, a, input, select, textarea, label, summary, [role="dialog"], .card, section, form'

export function Blobs() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timers = new Map<HTMLElement, number>()
    const turns = new Map<HTMLElement, number>()

    // The blobs sit behind the page, so they never receive pointer events
    // themselves; the tap is matched against their position instead.
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Element && event.target.closest(UI_SURFACES)) return
      const blobs = root.current?.querySelectorAll<HTMLElement>('.blob') ?? []
      for (const blob of blobs) {
        const box = blob.getBoundingClientRect()
        if (box.width === 0) continue
        const inside = event.clientX >= box.left && event.clientX <= box.right
          && event.clientY >= box.top && event.clientY <= box.bottom
        if (!inside) continue
        const turn = turns.get(blob) ?? Math.floor(Math.random() * REACTIONS.length)
        turns.set(blob, turn + 1)
        blob.classList.remove(...REACTIONS)
        void blob.offsetWidth // restart the animation on rapid taps
        blob.classList.add(REACTIONS[turn % REACTIONS.length])
        window.clearTimeout(timers.get(blob))
        timers.set(blob, window.setTimeout(() => blob.classList.remove(...REACTIONS), REACTION_MS))
        return
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  return (
    <div className="blobs" aria-hidden="true" ref={root}>
      {BLOBS.map((name) => (
        <span key={name} className={`blob blob-${name}`}>
          <b /><b /><i /><i /><s />
        </span>
      ))}
    </div>
  )
}
