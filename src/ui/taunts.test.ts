import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../engine/rng'
import { TAUNT_COUNT, TauntKind, createTaunter } from './taunts'

const KINDS: TauntKind[] = [
  'start', 'steal', 'jokerGrabbed', 'jokerDumped', 'botPair', 'humanPair',
  'botOut', 'humanOut', 'humanTook', 'botLoses', 'humanLoses', 'idle',
  'gold', 'humanGold', 'shield', 'reveal',
]

describe('omongan bot', () => {
  it('punya lebih dari 250 kalimat unik', () => {
    expect(TAUNT_COUNT).toBeGreaterThan(250)
  })

  it('semua karakter dan jenis kejadian menghasilkan kalimat, placeholder terisi', () => {
    const t = createTaunter(mulberry32(1))
    for (const persona of ['haji', 'dewi', 'jago', undefined]) {
      for (const kind of KINDS) {
        for (let i = 0; i < 30; i++) {
          const line = t.say(persona, kind, { kamu: 'Budi', kartu: '7♠' })
          expect(line.length).toBeGreaterThan(3)
          expect(line).not.toMatch(/[{}]/)
        }
      }
    }
  })

  it('tidak ngulang kalimat yang sama berturut-turut', () => {
    const t = createTaunter(mulberry32(2))
    const seen: string[] = []
    for (let i = 0; i < 200; i++) seen.push(t.say('jago', 'idle', { kamu: 'Budi' }))
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1])
    for (let i = 0; i + 4 <= seen.length; i++) expect(new Set(seen.slice(i, i + 4)).size).toBe(4)
  })
})
