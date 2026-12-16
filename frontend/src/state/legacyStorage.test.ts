import { beforeEach, describe, expect, it } from 'vitest'
import { adoptLegacyKey } from './legacyStorage'

describe('adoptLegacyKey', () => {
  beforeEach(() => window.localStorage.clear())

  it('moves a value saved under the old key to the new key', () => {
    window.localStorage.setItem('old', 'he')
    adoptLegacyKey(window.localStorage, 'old', 'new')
    expect(window.localStorage.getItem('new')).toBe('he')
    expect(window.localStorage.getItem('old')).toBeNull()
  })

  it('keeps a value already saved under the new key', () => {
    window.localStorage.setItem('old', 'he')
    window.localStorage.setItem('new', 'en')
    adoptLegacyKey(window.localStorage, 'old', 'new')
    expect(window.localStorage.getItem('new')).toBe('en')
    expect(window.localStorage.getItem('old')).toBeNull()
  })

  it('does nothing when the old key was never set', () => {
    adoptLegacyKey(window.localStorage, 'old', 'new')
    expect(window.localStorage.getItem('new')).toBeNull()
  })
})
