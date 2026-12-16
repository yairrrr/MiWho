/** Friendly pastel blobs that drift behind every screen. Decoration only. */
const BLOBS = ['mint', 'sun', 'sky', 'peach', 'lilac'] as const

export function Blobs() {
  return (
    <div className="blobs" aria-hidden="true">
      {BLOBS.map((name) => (
        <span key={name} className={`blob blob-${name}`}><i /><i /></span>
      ))}
    </div>
  )
}
