// Preferences saved before the rename live under the old key. Move one to its
// new key the first time it is read, so the choice survives and the old key
// does not linger.
export function adoptLegacyKey(store: Storage, legacyKey: string, key: string): void {
  const legacy = store.getItem(legacyKey)
  if (legacy === null) return
  if (store.getItem(key) === null) store.setItem(key, legacy)
  store.removeItem(legacyKey)
}
