import { useId, type ReactNode } from 'react'

/**
 * Player avatars: the friendly background blobs, dressed up.
 *
 * A look travels as a short code, one base-36 character per slot in
 * `AVATAR_SLOTS` order. Unknown or missing codes fall back to a look derived
 * from a seed (the player id), so every client draws the same character.
 */

const INK = '#1d2b33'
const GOLD = '#f5b82e'
const GOLD_DEEP = '#d99a12'

type Tone = { light: string; tone: string; deep: string }

const BODY_TONES: Tone[] = [
  { light: '#e8ffee', tone: '#a9ecbd', deep: '#7fd99b' }, // mint
  { light: '#fffbe0', tone: '#ffe48a', deep: '#ffcf52' }, // sun
  { light: '#f0f9ff', tone: '#bfe3ff', deep: '#93cdfb' }, // sky
  { light: '#fff3ec', tone: '#ffcdb5', deep: '#ffb08f' }, // peach
  { light: '#f6f1ff', tone: '#d9cdff', deep: '#bfaefb' }, // lilac
  { light: '#ffeef4', tone: '#ffc2d6', deep: '#ff9dbd' }, // rose
  { light: '#e4fbf7', tone: '#a4e8dc', deep: '#77d3c4' }, // teal
  { light: '#f6ffdc', tone: '#d6f093', deep: '#b9dd5c' }, // lime
  { light: '#ffece7', tone: '#ffb8aa', deep: '#ff9482' }, // coral
  { light: '#f8fafc', tone: '#dbe3ea', deep: '#bcc8d4' }, // cloud
]

const HAIR_TONES = ['#4a3228', '#1d2b33', '#f2c94c', '#e2703a', '#ff6fa5', '#4aa3f0', '#8e6ad8', '#c3ccd6']

/** Slot order is the wire order of the avatar code. Never reorder. */
export const AVATAR_SLOTS = [
  'color', 'eyes', 'mouth', 'hair', 'hairColor', 'hat', 'glasses', 'earrings', 'face', 'neck',
] as const
export type AvatarSlot = (typeof AVATAR_SLOTS)[number]
export type AvatarLook = Record<AvatarSlot, number>

/** How many choices each slot offers; index 0 is "none" except for colours and eyes. */
export const AVATAR_CHOICES: Record<AvatarSlot, number> = {
  color: BODY_TONES.length,
  eyes: 8,
  mouth: 9,
  hair: 10,
  hairColor: HAIR_TONES.length,
  hat: 22,
  glasses: 10,
  earrings: 7,
  face: 10,
  neck: 9,
}

/** Chance that a random look leaves an optional slot empty. */
const EMPTY_CHANCE: Partial<Record<AvatarSlot, number>> = {
  mouth: 0.2, hair: 0.25, hat: 0.45, glasses: 0.6, earrings: 0.75, face: 0.7, neck: 0.65,
}

function seededRandom(seed: string): () => number {
  let state = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export function randomLook(random: () => number = Math.random): AvatarLook {
  const look = {} as AvatarLook
  for (const slot of AVATAR_SLOTS) {
    const empty = EMPTY_CHANCE[slot]
    if (empty !== undefined && random() < empty) {
      look[slot] = 0
    } else {
      const first = empty === undefined ? 0 : 1
      look[slot] = first + Math.floor(random() * (AVATAR_CHOICES[slot] - first))
    }
  }
  return look
}

export function encodeLook(look: AvatarLook): string {
  return AVATAR_SLOTS.map((slot) => look[slot].toString(36)).join('')
}

/** Decode a wire code; anything malformed yields the seed's own look. */
export function decodeLook(code: string | undefined | null, seed = ''): AvatarLook {
  if (typeof code !== 'string' || !/^[0-9a-z]+$/.test(code) || code.length !== AVATAR_SLOTS.length) {
    return randomLook(seededRandom(seed))
  }
  const look = {} as AvatarLook
  AVATAR_SLOTS.forEach((slot, index) => {
    look[slot] = parseInt(code[index], 36) % AVATAR_CHOICES[slot]
  })
  return look
}

const line = { fill: 'none', stroke: INK, strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function star(cx: number, cy: number, outer: number, inner = outer * 0.45): string {
  const points: string[] = []
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner
    const angle = (Math.PI / 5) * index - Math.PI / 2
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`)
  }
  return points.join(' ')
}

function heart(cx: number, cy: number, size: number): string {
  const s = size
  return `M${cx} ${cy + s * 0.9} C${cx - s * 1.5} ${cy - s * 0.2} ${cx - s * 0.7} ${cy - s * 1.2} ${cx} ${cy - s * 0.35} C${cx + s * 0.7} ${cy - s * 1.2} ${cx + s * 1.5} ${cy - s * 0.2} ${cx} ${cy + s * 0.9} Z`
}

const EYE_Y = 64
const EYE_X = [47, 73] as const

function Eyes({ kind }: { kind: number }) {
  const each = (draw: (x: number, side: number) => ReactNode) => <>{EYE_X.map((x, side) => <g key={x}>{draw(x, side)}</g>)}</>
  const round = (x: number, radius = 5.5) => (
    <>
      <circle cx={x} cy={EYE_Y} r={radius} fill={INK} />
      <circle cx={x - radius * 0.33} cy={EYE_Y - radius * 0.36} r={radius * 0.33} fill="#fff" />
    </>
  )
  switch (kind) {
    case 1: // happy arcs
      return each((x) => <path d={`M${x - 5.5} ${EYE_Y + 2} Q${x} ${EYE_Y - 6} ${x + 5.5} ${EYE_Y + 2}`} {...line} />)
    case 2: // wink
      return each((x, side) => side === 0 ? round(x) : <path d={`M${x - 5.5} ${EYE_Y - 1} Q${x} ${EYE_Y + 4.5} ${x + 5.5} ${EYE_Y - 1}`} {...line} />)
    case 3: // sleepy
      return each((x) => (
        <>
          <path d={`M${x - 5.5} ${EYE_Y} A5.5 5.5 0 0 0 ${x + 5.5} ${EYE_Y} Z`} fill={INK} />
          <path d={`M${x - 6.5} ${EYE_Y} H${x + 6.5}`} {...line} strokeWidth={2.2} />
        </>
      ))
    case 4: // wide
      return each((x) => (
        <>
          <circle cx={x} cy={EYE_Y} r={7.5} fill="#fff" stroke={INK} strokeWidth={1.8} />
          <circle cx={x} cy={EYE_Y + 0.5} r={3.4} fill={INK} />
          <circle cx={x - 1.2} cy={EYE_Y - 0.9} r={1.1} fill="#fff" />
        </>
      ))
    case 5: // sparkly
      return each((x) => (
        <>
          <circle cx={x} cy={EYE_Y} r={6.8} fill={INK} />
          <circle cx={x - 2.2} cy={EYE_Y - 2.4} r={2.4} fill="#fff" />
          <circle cx={x + 2.4} cy={EYE_Y + 2.2} r={1.2} fill="#fff" />
        </>
      ))
    case 6: // lashes
      return each((x, side) => {
        const out = side === 0 ? -1 : 1
        return (
          <>
            {round(x)}
            <path d={`M${x + out * 4.5} ${EYE_Y - 4} l${out * 3.5} -3.5 M${x + out * 1.2} ${EYE_Y - 5.6} l${out * 1.4} -4.2 M${x - out * 2.4} ${EYE_Y - 5.2} l${-out * 0.6} -4`} {...line} strokeWidth={1.8} />
          </>
        )
      })
    case 7: // dizzy crosses
      return each((x) => <path d={`M${x - 4.5} ${EYE_Y - 4.5} l9 9 M${x + 4.5} ${EYE_Y - 4.5} l-9 9`} {...line} />)
    default:
      return each((x) => round(x))
  }
}

function Mouth({ kind }: { kind: number }) {
  const y = 82
  switch (kind) {
    case 1: return <path d={`M52 ${y - 1} Q60 ${y + 8} 68 ${y - 1}`} {...line} />
    case 2: // open grin
      return (
        <>
          <path d={`M50 ${y - 2} H70 A10 10 0 0 1 50 ${y - 2} Z`} fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d={`M55 ${y + 5.2} Q60 ${y + 1.6} 65 ${y + 5.2} Q60 ${y + 8.6} 55 ${y + 5.2} Z`} fill="#ff7a8f" />
        </>
      )
    case 3: return <ellipse cx={60} cy={y + 1} rx={3.8} ry={4.8} fill={INK} />
    case 4: // tongue out
      return (
        <>
          <path d={`M59 ${y + 2} h8 v4.5 a4 4 0 0 1 -8 0 Z`} fill="#ff7a8f" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
          <path d={`M52 ${y - 1} Q60 ${y + 7} 68 ${y - 1}`} {...line} />
        </>
      )
    case 5: return <path d={`M51 ${y} Q55.5 ${y + 6} 60 ${y} Q64.5 ${y + 6} 69 ${y}`} {...line} />
    case 6: // toothy
      return (
        <>
          <rect x={50} y={y - 3} width={20} height={9} rx={4.5} fill="#fff" stroke={INK} strokeWidth={2.2} />
          <path d={`M56.6 ${y - 3} v9 M63.4 ${y - 3} v9`} stroke={INK} strokeWidth={1.4} />
        </>
      )
    case 7: return <path d={`M53 ${y + 2} Q62 ${y + 5} 69 ${y - 3}`} {...line} />
    case 8: return <path d={`M54 ${y + 1} H66`} {...line} />
    default: return null
  }
}

/** Hair that hangs behind the body. */
function HairBack({ kind, fill }: { kind: number; fill: string }) {
  switch (kind) {
    case 4: return <path d="M16 94 C6 46 30 16 60 16 C90 16 114 46 104 94 C100 100 90 100 88 94 L32 94 C30 100 20 100 16 94 Z" fill={fill} />
    case 5: return <><circle cx={20} cy={46} r={12} fill={fill} /><circle cx={100} cy={46} r={12} fill={fill} /></>
    case 9: return <path d="M84 34 C108 30 118 54 108 82 C106 88 100 86 100 80 C102 64 98 52 86 46 Z" fill={fill} />
    default: return null
  }
}

function Hair({ kind, fill }: { kind: number; fill: string }) {
  const fringe = <path d="M27 52 C27 26 93 26 93 52 C82 38 38 38 27 52 Z" fill={fill} />
  switch (kind) {
    case 1: // sprout
      return <path d="M60 32 C58 22 52 16 45 15 M60 32 C60 20 61 13 65 8 M60 32 C63 23 70 18 77 18" fill="none" stroke={fill} strokeWidth={4} strokeLinecap="round" />
    case 2: // spiky
      return <path d="M27 50 L32 27 L42 38 L47 19 L56 33 L62 14 L69 33 L78 19 L82 38 L92 28 L93 50 C82 37 38 37 27 50 Z" fill={fill} strokeLinejoin="round" stroke={fill} strokeWidth={2} />
    case 3: // curly
      return (
        <g fill={fill}>
          <circle cx={32} cy={42} r={11} /><circle cx={44} cy={30} r={12} /><circle cx={60} cy={25} r={13} />
          <circle cx={76} cy={30} r={12} /><circle cx={88} cy={42} r={11} />
        </g>
      )
    case 4: return fringe
    case 5: return fringe
    case 6: return <>{fringe}<circle cx={60} cy={19} r={11} fill={fill} /></>
    case 7: // mohawk
      return <path d="M49 38 L51 17 L56 26 L60 7 L64 26 L69 17 L71 38 Z" fill={fill} stroke={fill} strokeWidth={2} strokeLinejoin="round" />
    case 8: // side sweep
      return <path d="M24 56 C24 32 46 22 68 24 C86 26 97 38 96 52 C86 42 68 37 54 41 C42 44 32 50 24 56 Z" fill={fill} />
    case 9: return fringe
    default: return null
  }
}

/** Hats that cover the crown, so styled hair on top would poke through them. */
const COVERING_HATS = new Set([1, 2, 3, 6, 7, 8, 10, 11, 20, 21])

/** Ears that grow out from behind the body. */
function HatBack({ kind, tone }: { kind: number; tone: Tone }) {
  switch (kind) {
    case 18: // cat ears
      return (
        <>
          <path d="M26 52 L28 16 L54 34 Z M94 52 L92 16 L66 34 Z" fill={tone.deep} stroke={tone.deep} strokeWidth={3} strokeLinejoin="round" />
          <path d="M32 38 L33 24 L44 33 Z M88 38 L87 24 L76 33 Z" fill="#ff9dbd" />
        </>
      )
    case 19: // bunny ears
      return (
        <>
          <ellipse cx={45} cy={22} rx={8.5} ry={21} transform="rotate(-10 45 22)" fill={tone.deep} />
          <ellipse cx={75} cy={22} rx={8.5} ry={21} transform="rotate(10 75 22)" fill={tone.deep} />
          <ellipse cx={45} cy={22} rx={4} ry={14} transform="rotate(-10 45 22)" fill="#ff9dbd" />
          <ellipse cx={75} cy={22} rx={4} ry={14} transform="rotate(10 75 22)" fill="#ff9dbd" />
        </>
      )
    default: return null
  }
}

function Hat({ kind }: { kind: number }) {
  switch (kind) {
    case 1: // baseball cap
      return (
        <>
          <path d="M84 37 C100 34 114 38 116 44 C106 47 92 46 84 43 Z" fill="#c62f3b" />
          <path d="M29 43 C29 12 91 12 91 43 C76 36 44 36 29 43 Z" fill="#ef4755" />
          <circle cx={60} cy={20} r={3} fill="#c62f3b" />
        </>
      )
    case 2: // beanie
      return (
        <>
          <path d="M29 42 C29 10 91 10 91 42 Z" fill="#3f7fe0" />
          <rect x={26} y={36} width={68} height={10} rx={5} fill="#2c62b8" />
          <circle cx={60} cy={13} r={7} fill="#f4f4f0" />
        </>
      )
    case 3: // top hat
      return (
        <>
          <rect x={39} y={3} width={42} height={32} rx={3} fill={INK} />
          <rect x={39} y={24} width={42} height={6} fill="#e0445a" />
          <ellipse cx={60} cy={35} rx={36} ry={5.5} fill={INK} />
        </>
      )
    case 4: // crown
      return (
        <>
          <path d="M35 38 L30 12 L46 25 L60 6 L74 25 L90 12 L85 38 Z" fill={GOLD} stroke={GOLD_DEEP} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={60} cy={28} r={3.4} fill="#e0445a" /><circle cx={45} cy={31} r={2.4} fill="#3f7fe0" /><circle cx={75} cy={31} r={2.4} fill="#22a35a" />
        </>
      )
    case 5: // party hat
      return (
        <g transform="rotate(-10 60 36)">
          <path d="M42 38 L60 4 L78 38 Z" fill="#8e6ad8" />
          <path d="M50.5 22 L69.5 22 L72.7 28 L47.3 28 Z M55.8 12 L64.2 12 L66 15.4 L54 15.4 Z" fill="#ffd24a" />
          <circle cx={60} cy={4} r={5} fill="#ff6fa5" />
        </g>
      )
    case 6: // cowboy
      return (
        <>
          <path d="M10 36 C22 26 34 32 42 34 C40 10 52 8 60 14 C68 8 80 10 78 34 C86 32 98 26 110 36 C92 46 28 46 10 36 Z" fill="#9a6235" />
          <path d="M42 30 C52 34 68 34 78 30 L78 35 C68 39 52 39 42 35 Z" fill="#5d3718" />
        </>
      )
    case 7: // chef
      return (
        <g fill="#fff" stroke="#c9d3da" strokeWidth={1.6}>
          <circle cx={45} cy={19} r={10} /><circle cx={75} cy={19} r={10} /><circle cx={60} cy={15} r={12} />
          <path d="M42 22 H78 V39 C68 35 52 35 42 39 Z" strokeLinejoin="round" />
          <path d="M43.2 22 H76.8" stroke="#fff" strokeWidth={3.4} />
        </g>
      )
    case 8: // wizard
      return (
        <>
          <path d="M36 38 C44 22 52 8 70 1 C66 8 70 10 74 12 C68 16 78 28 84 38 Z" fill="#5b45b0" />
          <ellipse cx={60} cy={38} rx={36} ry={5.5} fill="#4a3796" />
          <polygon points={star(58, 24, 4.5)} fill="#ffd24a" /><polygon points={star(70, 31, 2.6)} fill="#ffd24a" /><circle cx={49} cy={32} r={1.6} fill="#ffd24a" />
        </>
      )
    case 9: // headphones
      return (
        <>
          <path d="M21 66 C17 18 103 18 99 66" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <rect x={12} y={56} width={13} height={26} rx={6.5} fill="#ef4755" stroke={INK} strokeWidth={2} />
          <rect x={95} y={56} width={13} height={26} rx={6.5} fill="#ef4755" stroke={INK} strokeWidth={2} />
        </>
      )
    case 10: // propeller cap
      return (
        <>
          <path d="M31 42 C31 14 89 14 89 42 C76 36 44 36 31 42 Z" fill="#3f7fe0" />
          <path d="M60 18 C50 20 46 30 45 38 C55 36 65 36 75 38 C74 30 70 20 60 18 Z" fill="#ffd24a" />
          <path d="M60 19 V9" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
          <ellipse cx={49} cy={8} rx={11} ry={3.6} fill="#ef4755" /><ellipse cx={71} cy={8} rx={11} ry={3.6} fill="#22a35a" />
          <circle cx={60} cy={8} r={2.6} fill={INK} />
        </>
      )
    case 11: // pirate
      return (
        <>
          <path d="M16 40 C26 30 34 6 60 6 C86 6 94 30 104 40 C84 31 36 31 16 40 Z" fill={INK} />
          <circle cx={60} cy={20} r={5} fill="#fff" />
          <path d="M52 27 L68 33 M68 27 L52 33" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />
          <circle cx={58} cy={19.5} r={1.1} fill={INK} /><circle cx={62} cy={19.5} r={1.1} fill={INK} />
        </>
      )
    case 12: // halo
      return <ellipse cx={60} cy={14} rx={22} ry={6} fill="none" stroke={GOLD} strokeWidth={4.5} />
    case 13: // flower
      return (
        <g>
          {[0, 72, 144, 216, 288].map((angle) => <circle key={angle} cx={84} cy={24} r={6} fill="#ff6fa5" transform={`rotate(${angle} 84 33)`} />)}
          <circle cx={84} cy={33} r={5} fill="#ffd24a" />
        </g>
      )
    case 14: // bow
      return (
        <>
          <path d="M60 27 L40 15 C38 22 38 32 40 39 Z M60 27 L80 15 C82 22 82 32 80 39 Z" fill="#ef4755" stroke="#c62f3b" strokeWidth={1.6} strokeLinejoin="round" />
          <rect x={55} y={21.5} width={10} height={11} rx={3.5} fill="#c62f3b" />
        </>
      )
    case 15: // unicorn horn
      return (
        <>
          <path d="M52 35 L60 2 L68 35 Z" fill="#ffe08a" stroke={GOLD_DEEP} strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M54.5 26 L66 21 M56.5 17.5 L64 14 M58.5 9.5 L61.8 8" stroke={GOLD_DEEP} strokeWidth={1.6} strokeLinecap="round" />
        </>
      )
    case 16: // antennae
      return (
        <>
          <path d="M48 33 C46 24 42 17 38 12 M72 33 C74 24 78 17 82 12" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
          <circle cx={37} cy={10} r={5} fill="#ef4755" /><circle cx={83} cy={10} r={5} fill="#ef4755" />
        </>
      )
    case 17: // devil horns
      return <path d="M34 42 C24 30 26 16 34 9 C34 21 40 28 48 33 Z M86 42 C96 30 94 16 86 9 C86 21 80 28 72 33 Z" fill="#e0344a" stroke="#b3223a" strokeWidth={1.6} strokeLinejoin="round" />
    case 20: // viking helmet
      return (
        <>
          <path d="M32 36 C18 34 12 22 16 8 C22 18 30 22 38 24 Z M88 36 C102 34 108 22 104 8 C98 18 90 22 82 24 Z" fill="#f4f1e6" stroke="#cfc8b4" strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M30 43 C30 13 90 13 90 43 C76 37 44 37 30 43 Z" fill="#9aa7b4" />
          <path d="M60 20 V38" stroke="#6f7c89" strokeWidth={5} />
          <path d="M30 43 C44 37 76 37 90 43" fill="none" stroke="#6f7c89" strokeWidth={5} strokeLinecap="round" />
        </>
      )
    case 21: // graduation cap
      return (
        <>
          <path d="M40 30 C40 40 80 40 80 30 V24 H40 Z" fill="#2b3a44" />
          <path d="M22 22 L60 8 L98 22 L60 36 Z" fill={INK} />
          <path d="M60 22 L88 26 V38" fill="none" stroke={GOLD} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={88} cy={40} r={3} fill={GOLD} />
        </>
      )
    default: return null
  }
}

function Glasses({ kind }: { kind: number }) {
  const temples = <path d={`M33 ${EYE_Y - 1} L22 ${EYE_Y - 4} M87 ${EYE_Y - 1} L98 ${EYE_Y - 4}`} {...line} strokeWidth={2.2} />
  const bridge = <path d={`M56.5 ${EYE_Y - 1} Q60 ${EYE_Y - 4} 63.5 ${EYE_Y - 1}`} {...line} strokeWidth={2.2} />
  switch (kind) {
    case 1: // round
      return (
        <>
          {temples}{bridge}
          {EYE_X.map((x) => <circle key={x} cx={x} cy={EYE_Y} r={10} fill="#fff" fillOpacity={0.28} stroke={INK} strokeWidth={2.4} />)}
        </>
      )
    case 2: // square
      return (
        <>
          {temples}{bridge}
          {EYE_X.map((x) => <rect key={x} x={x - 10.5} y={EYE_Y - 8.5} width={21} height={17} rx={4} fill="#fff" fillOpacity={0.28} stroke={INK} strokeWidth={2.4} />)}
        </>
      )
    case 3: // sunglasses
      return (
        <>
          {temples}
          <path d={`M34 ${EYE_Y - 8} H86 V${EYE_Y - 1} C86 ${EYE_Y + 8} 66 ${EYE_Y + 10} 63 ${EYE_Y} H57 C54 ${EYE_Y + 10} 34 ${EYE_Y + 8} 34 ${EYE_Y - 1} Z`} fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d={`M39 ${EYE_Y - 4} l6 0 M69 ${EYE_Y - 4} l6 0`} stroke="#fff" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" />
        </>
      )
    case 4: // heart shades
      return (
        <>
          {temples}{bridge}
          {EYE_X.map((x) => <path key={x} d={heart(x, EYE_Y, 8.5)} fill="#ff5d8f" stroke="#c9326a" strokeWidth={2} strokeLinejoin="round" />)}
        </>
      )
    case 5: // star shades
      return (
        <>
          {temples}{bridge}
          {EYE_X.map((x) => <polygon key={x} points={star(x, EYE_Y + 0.5, 12.5, 6.4)} fill="#ffd24a" stroke={GOLD_DEEP} strokeWidth={2} strokeLinejoin="round" />)}
        </>
      )
    case 6: // monocle
      return (
        <>
          <circle cx={73} cy={EYE_Y} r={10.5} fill="#fff" fillOpacity={0.28} stroke={GOLD_DEEP} strokeWidth={2.6} />
          <path d={`M83 ${EYE_Y + 3} C90 ${EYE_Y + 12} 90 ${EYE_Y + 22} 86 ${EYE_Y + 30}`} fill="none" stroke={GOLD_DEEP} strokeWidth={1.6} strokeDasharray="2.4 2" strokeLinecap="round" />
        </>
      )
    case 7: // 3D glasses
      return (
        <>
          {temples}
          <rect x={33} y={EYE_Y - 9} width={54} height={18} rx={4} fill="#fff" stroke={INK} strokeWidth={2.2} />
          <rect x={37} y={EYE_Y - 5.5} width={19} height={11} rx={2.5} fill="#ef4755" /><rect x={64} y={EYE_Y - 5.5} width={19} height={11} rx={2.5} fill="#31b6e6" />
        </>
      )
    case 8: // eye patch
      return (
        <>
          <path d={`M22 ${EYE_Y - 12} L98 ${EYE_Y - 6}`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
          <path d={`M37 ${EYE_Y - 9} H57 V${EYE_Y} C57 ${EYE_Y + 10} 37 ${EYE_Y + 10} 37 ${EYE_Y} Z`} fill={INK} />
        </>
      )
    case 9: // ski goggles
      return (
        <>
          <path d={`M20 ${EYE_Y - 2} H100`} stroke="#2c62b8" strokeWidth={7} />
          <rect x={31} y={EYE_Y - 11} width={58} height={22} rx={11} fill="#ffa53b" stroke={INK} strokeWidth={2.4} />
          <path d={`M39 ${EYE_Y - 5} q8 -4 16 -1`} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2.4} strokeLinecap="round" />
        </>
      )
    default: return null
  }
}

function Earrings({ kind }: { kind: number }) {
  const both = (draw: (x: number) => ReactNode) => <>{[21.5, 98.5].map((x) => <g key={x}>{draw(x)}</g>)}</>
  switch (kind) {
    case 1: return both((x) => <circle cx={x} cy={79} r={3} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1} />)
    case 2: return both((x) => <circle cx={x} cy={84} r={5.5} fill="none" stroke={GOLD} strokeWidth={2.4} />)
    case 3: return both((x) => <><path d={`M${x} 79 V85`} stroke={GOLD_DEEP} strokeWidth={1.4} /><circle cx={x} cy={88.5} r={3.6} fill="#f6f7fb" stroke="#c9ced8" strokeWidth={1} /></>)
    case 4: return both((x) => <polygon points={star(x, 82, 5.5)} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1} strokeLinejoin="round" />)
    case 5: return <circle cx={21.5} cy={86} r={7} fill="none" stroke={GOLD} strokeWidth={2.8} />
    case 6: return both((x) => <path d={heart(x, 83, 4)} fill="#ef4755" />)
    default: return null
  }
}

function Face({ kind, hair, tone }: { kind: number; hair: string; tone: Tone }) {
  switch (kind) {
    case 1: // moustache
      return <path d="M60 75 C55 70 45 72 41 79 C48 80 55 80 60 77 C65 80 72 80 79 79 C75 72 65 70 60 75 Z" fill={hair} />
    case 2: // curly moustache
      return <path d="M60 76 C54 80 45 79 42 73 C41 70 44 68 46 70 M60 76 C66 80 75 79 78 73 C79 70 76 68 74 70" fill="none" stroke={hair} strokeWidth={3.4} strokeLinecap="round" />
    case 3: // beard
      return <path d="M23 76 C26 100 44 108 60 108 C76 108 94 100 97 76 C90 90 76 95 60 95 C44 95 30 90 23 76 Z" fill={hair} />
    case 4: // freckles
      return (
        <g fill="#b9683f" fillOpacity={0.75}>
          <circle cx={33} cy={74} r={1.5} /><circle cx={38} cy={77.5} r={1.5} /><circle cx={40} cy={72.5} r={1.5} />
          <circle cx={87} cy={74} r={1.5} /><circle cx={82} cy={77.5} r={1.5} /><circle cx={80} cy={72.5} r={1.5} />
        </g>
      )
    case 5: // plaster
      return (
        <g transform="rotate(-28 84 48)">
          <rect x={74} y={44} width={20} height={8} rx={4} fill="#f3cfa5" stroke="#d6a875" strokeWidth={1} />
          <rect x={80.5} y={44.5} width={7} height={7} fill="#e9bd8c" />
        </g>
      )
    case 6: // clown nose
      return <><circle cx={60} cy={73} r={5.5} fill="#ef4755" /><circle cx={58.2} cy={71.2} r={1.6} fill="#fff" fillOpacity={0.8} /></>
    case 7: // whiskers
      return <path d="M36 74 L20 70 M36 78 L19 79 M36 82 L21 88 M84 74 L100 70 M84 78 L101 79 M84 82 L99 88" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
    case 8: // bushy brows
      return <path d={`M39 ${EYE_Y - 11} L54 ${EYE_Y - 8.5} M81 ${EYE_Y - 11} L66 ${EYE_Y - 8.5}`} stroke={hair} strokeWidth={4.4} strokeLinecap="round" />
    case 9: // goatee
      return <path d="M52 92 C54 98 57 104 60 107 C63 104 66 98 68 92 C63 94 57 94 52 92 Z" fill={hair} stroke={tone.deep} strokeWidth={0} />
    default: return null
  }
}

function Neck({ kind }: { kind: number }) {
  switch (kind) {
    case 1: // bow tie
      return (
        <>
          <path d="M60 104 L45 96 V112 Z M60 104 L75 96 V112 Z" fill="#ef4755" stroke="#c62f3b" strokeWidth={1.4} strokeLinejoin="round" />
          <rect x={56} y={100} width={8} height={8} rx={2.6} fill="#c62f3b" />
        </>
      )
    case 2: // tie
      return (
        <>
          <path d="M55 97 H65 L63 103 H57 Z" fill="#2c62b8" />
          <path d="M57 103 H63 L66 114 L60 119 L54 114 Z" fill="#3f7fe0" />
        </>
      )
    case 3: // scarf
      return (
        <>
          <path d="M70 100 L80 100 L82 117 L72 115 Z" fill="#e0445a" />
          <path d="M25 90 C40 103 80 103 95 90 C97 95 96 99 94 101 C78 112 42 112 26 101 C24 99 23 95 25 90 Z" fill="#ef4755" />
          <path d="M40 101.5 l-1.5 6 M52 104.5 l-.6 6 M64 105 l.4 6" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" />
        </>
      )
    case 4: // pearls
      return (
        <g fill="#f6f7fb" stroke="#c9ced8" strokeWidth={1}>
          {[[31, 93], [38, 98], [46, 101.5], [55, 103.2], [65, 103.2], [74, 101.5], [82, 98], [89, 93]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={3.4} />)}
        </g>
      )
    case 5: // medal
      return (
        <>
          <path d="M44 92 L57 106 M76 92 L63 106" stroke="#3f7fe0" strokeWidth={5} strokeLinecap="round" />
          <circle cx={60} cy={109} r={7.5} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1.6} />
          <polygon points={star(60, 109, 4)} fill="#fff6d1" />
        </>
      )
    case 6: // gold chain
      return (
        <>
          <path d="M30 91 C42 106 78 106 90 91" fill="none" stroke={GOLD} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 5.4" />
          <rect x={54} y={102} width={12} height={12} rx={2.5} fill={GOLD} stroke={GOLD_DEEP} strokeWidth={1.4} transform="rotate(45 60 108)" />
        </>
      )
    case 7: // lollipop
      return (
        <>
          <path d="M70 86 L88 100" stroke="#f4f4f0" strokeWidth={3} strokeLinecap="round" />
          <circle cx={92} cy={103} r={9} fill="#ff6fa5" stroke="#d9457f" strokeWidth={1.4} />
          <path d="M92 103 m-5 0 a5 5 0 1 1 5 5 a2.6 2.6 0 1 1 -2.6 -2.6" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
        </>
      )
    case 8: // flower garland
      return (
        <>
          {[[31, 93], [39, 98.5], [49, 102], [60, 103.4], [71, 102], [81, 98.5], [89, 93]].map(([x, y], index) => (
            <circle key={x} cx={x} cy={y} r={4.6} fill={['#ff6fa5', '#ffd24a', '#8e6ad8', '#3f7fe0'][index % 4]} />
          ))}
        </>
      )
    default: return null
  }
}

export function AvatarFigure({ look, className = '', title }: { look: AvatarLook; className?: string; title?: string }) {
  const gradient = useId()
  const tone = BODY_TONES[look.color % BODY_TONES.length]
  const hair = HAIR_TONES[look.hairColor % HAIR_TONES.length]
  return (
    <svg className={`avatar ${className}`} viewBox="0 0 120 120" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <defs>
        <radialGradient id={gradient} cx="34%" cy="26%" r="78%">
          <stop offset="0%" stopColor={tone.light} /><stop offset="62%" stopColor={tone.tone} /><stop offset="100%" stopColor={tone.deep} />
        </radialGradient>
      </defs>
      <HairBack kind={look.hair} fill={hair} />
      <HatBack kind={look.hat} tone={tone} />
      <path d="M60 30 C84 29 101 46 100 69 C99 92 82 106 60 106 C37 106 20 91 20 68 C20 46 36 31 60 30 Z" fill={`url(#${gradient})`} />
      {!COVERING_HATS.has(look.hat) && <Hair kind={look.hair} fill={hair} />}
      <Face kind={look.face === 3 || look.face === 9 ? look.face : 0} hair={hair} tone={tone} />
      <Eyes kind={look.eyes} />
      <Mouth kind={look.mouth} />
      <Face kind={look.face === 3 || look.face === 9 ? 0 : look.face} hair={hair} tone={tone} />
      <Earrings kind={look.earrings} />
      <Neck kind={look.neck} />
      <Glasses kind={look.glasses} />
      <Hat kind={look.hat} />
    </svg>
  )
}

/** A player's avatar from its wire code, falling back to a look seeded by `seed`. */
export function Avatar({ code, seed, className, title }: { code?: string | null; seed?: string; className?: string; title?: string }) {
  return <AvatarFigure look={decodeLook(code, seed)} className={className} title={title} />
}
