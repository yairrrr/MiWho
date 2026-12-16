import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AVATAR_CHOICES, AVATAR_SLOTS, Avatar, decodeLook, encodeLook, randomLook } from './Avatar'

describe('avatar looks', () => {
  it('round-trips a random look through its wire code', () => {
    for (let round = 0; round < 50; round += 1) {
      const look = randomLook()
      const code = encodeLook(look)
      expect(code).toMatch(/^[0-9a-z]{10}$/)
      expect(decodeLook(code)).toEqual(look)
    }
  })

  it('gives a player without a code the same look on every client', () => {
    expect(decodeLook('', 'player-1')).toEqual(decodeLook(undefined, 'player-1'))
    expect(decodeLook('<svg onload=1>', 'player-1')).toEqual(decodeLook(null, 'player-1'))
  })

  it('keeps every decoded choice inside its slot, whatever the code says', () => {
    const look = decodeLook('zzzzzzzzzz')
    for (const slot of AVATAR_SLOTS) {
      expect(look[slot]).toBeGreaterThanOrEqual(0)
      expect(look[slot]).toBeLessThan(AVATAR_CHOICES[slot])
    }
  })

  it('draws every choice of every slot without crashing', () => {
    for (const slot of AVATAR_SLOTS) {
      for (let choice = 0; choice < AVATAR_CHOICES[slot]; choice += 1) {
        const look = { ...decodeLook('0000000000'), hair: 3, [slot]: choice }
        const { container, unmount } = render(<Avatar code={encodeLook(look)} />)
        expect(container.querySelector('svg.avatar')).not.toBeNull()
        unmount()
      }
    }
  })
})
