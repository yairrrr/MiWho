import type { ReactNode } from 'react'
import { CheckIcon, SparklesIcon } from './Icons'
import { HostArt, JoinArt, TrophyArt } from './Illustrations'

export type ArtName = 'crown' | 'join' | 'trophy' | 'medal-1' | 'medal-2' | 'medal-3' | 'celebrate' | 'success'

// Any image dropped into assets/art under a slot name replaces the built-in drawing.
const files = import.meta.glob<string>('../assets/art/*.{png,webp,svg}', { eager: true, query: '?url', import: 'default' })
const supplied = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]))

const medal = (rank: number) => () => <span className={`rank-badge rank-${rank}`}>{rank}</span>

const BUILT_IN: Record<ArtName, () => ReactNode> = {
  crown: HostArt,
  join: JoinArt,
  trophy: TrophyArt,
  'medal-1': medal(1),
  'medal-2': medal(2),
  'medal-3': medal(3),
  celebrate: () => <span className="art-disc"><SparklesIcon /></span>,
  success: () => <span className="art-disc"><CheckIcon /></span>,
}

/** Decorative artwork: the supplied image when there is one, else a vector drawing. */
export function Art({ name, className }: { name: ArtName; className: string }) {
  const src = supplied[name]
  return (
    <span className={`art ${className}`} aria-hidden="true">
      {src ? <img src={src} alt="" /> : BUILT_IN[name]()}
    </span>
  )
}
