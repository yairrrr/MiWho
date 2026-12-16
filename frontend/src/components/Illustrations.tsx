/** Decorative card artwork, drawn as vectors so it stays sharp and weighs nothing. */

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-bright`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c6ff6b" /><stop offset="1" stopColor="#2fd343" />
      </linearGradient>
      <linearGradient id={`${id}-deep`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5fe04f" /><stop offset="1" stopColor="#12893a" />
      </linearGradient>
      <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3ddc5a" stopOpacity=".55" /><stop offset="1" stopColor="#0f5a33" stopOpacity=".35" />
      </linearGradient>
      <radialGradient id={`${id}-glow`}>
        <stop offset="0" stopColor="#7dff5a" stopOpacity=".75" /><stop offset="1" stopColor="#7dff5a" stopOpacity="0" />
      </radialGradient>
    </defs>
  )
}

/** Three figures under a question bubble: the players joining a room. */
export function JoinArt() {
  return (
    <svg viewBox="0 0 240 220" aria-hidden="true" focusable="false">
      <Defs id="join-art" />
      <ellipse cx="120" cy="186" rx="112" ry="26" fill="url(#join-art-glow)" />
      <ellipse cx="120" cy="184" rx="96" ry="19" fill="none" stroke="#7dff5a" strokeWidth="2" opacity=".8" />
      <ellipse cx="120" cy="184" rx="78" ry="14" fill="#0c3a25" opacity=".7" />
      <rect x="34" y="52" width="84" height="104" rx="14" fill="url(#join-art-glass)" stroke="#6dff7a" strokeOpacity=".45" transform="rotate(-14 76 104)" />
      <rect x="130" y="64" width="80" height="98" rx="14" fill="url(#join-art-glass)" stroke="#6dff7a" strokeOpacity=".35" transform="rotate(13 170 113)" />
      <rect x="50" y="78" width="46" height="8" rx="4" fill="#9dff8a" opacity=".35" transform="rotate(-14 76 104)" />
      <rect x="50" y="94" width="30" height="8" rx="4" fill="#9dff8a" opacity=".25" transform="rotate(-14 76 104)" />
      <path d="M96 22h74a16 16 0 0 1 16 16v38a16 16 0 0 1-16 16h-22l-16 18 1-18H96a16 16 0 0 1-16-16V38a16 16 0 0 1 16-16Z"
        fill="url(#join-art-deep)" stroke="#b6ff8a" strokeOpacity=".7" strokeWidth="1.5" />
      <path d="M121 47c1-8 7-12 13-12 7 0 12 4 12 11 0 9-11 9-11 18" fill="none" stroke="#f4fff2" strokeWidth="8" strokeLinecap="round" />
      <circle cx="135" cy="78" r="5" fill="#f4fff2" />
      <g fill="url(#join-art-deep)">
        <circle cx="78" cy="138" r="14" /><path d="M56 182c0-17 10-25 22-25s22 8 22 25q0 4-4 4H60q-4 0-4-4Z" />
        <circle cx="162" cy="138" r="14" /><path d="M140 182c0-17 10-25 22-25s22 8 22 25q0 4-4 4h-36q-4 0-4-4Z" />
      </g>
      <g fill="url(#join-art-bright)" stroke="#0a3221" strokeWidth="5" paintOrder="stroke">
        <circle cx="120" cy="128" r="18" /><path d="M92 186c0-22 13-33 28-33s28 11 28 33q0 6-6 6H98q-6 0-6-6Z" />
      </g>
    </svg>
  )
}

/** A crown on a lit pedestal: the host opening a room. */
export function HostArt() {
  return (
    <svg viewBox="0 0 240 220" aria-hidden="true" focusable="false">
      <Defs id="host-art" />
      <ellipse cx="120" cy="176" rx="112" ry="30" fill="url(#host-art-glow)" />
      <path d="M36 172v14c0 12 38 22 84 22s84-10 84-22v-14Z" fill="#0b3a26" />
      <ellipse cx="120" cy="172" rx="84" ry="22" fill="#0f5233" stroke="#3ddc5a" strokeOpacity=".5" />
      <path d="M62 156v10c0 9 26 16 58 16s58-7 58-16v-10Z" fill="#12703d" />
      <ellipse cx="120" cy="156" rx="58" ry="15" fill="#1c9a4a" stroke="#9dff8a" strokeOpacity=".7" />
      <ellipse cx="120" cy="156" rx="40" ry="9" fill="#c6ff6b" opacity=".85" />
      <ellipse cx="120" cy="150" rx="52" ry="30" fill="url(#host-art-glow)" />
      <g stroke="#0a3221" strokeWidth="3" strokeLinejoin="round">
        <path d="M70 68l22 30 28-48 28 48 22-30-12 72H82Z" fill="url(#host-art-bright)" />
        <path d="M82 140h76l-3 14a60 20 0 0 1-70 0Z" fill="url(#host-art-deep)" />
        <circle cx="120" cy="44" r="10" fill="url(#host-art-bright)" />
        <circle cx="66" cy="62" r="8" fill="url(#host-art-bright)" />
        <circle cx="174" cy="62" r="8" fill="url(#host-art-bright)" />
      </g>
      <path d="M96 104l24-40" stroke="#f4fff2" strokeOpacity=".55" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

/** A cup for the winner banner, dark enough to sit on bright green. */
export function TrophyArt() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M18 8h28v14c0 9-6 16-14 16s-14-7-14-16Z" fill="#03210f" />
      <path d="M18 12H8v4c0 7 5 12 12 12M46 12h10v4c0 7-5 12-12 12" fill="none" stroke="#03210f" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 38h8v8h-8zM20 50c0-3 3-5 6-5h12c3 0 6 2 6 5v6H20Z" fill="#03210f" />
      <path d="M25 14v8c0 4 2 7 5 9" fill="none" stroke="#c6ff6b" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
