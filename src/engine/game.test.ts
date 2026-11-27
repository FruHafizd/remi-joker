import { describe, expect, it } from 'vitest'
import { createDeck, isJoker } from './cards'
import { BotBrain } from './bot'
import {
  GameState,
  Mode,
  PlayerConfig,
  allowedSides,
  findPair,
  jokerHolder,
  layPair,
  legalTargets,
  newGame,
  takeCard,
} from './game'
import { Rng, mulberry32 } from './rng'

const cfg = (n: number): PlayerConfig[] =>
  Array.from({ length: n }, (_, i) => ({ name: `P${i}`, avatar: '🙂', isBot: true, level: 'hard' as const }))

const totalCards = (s: GameState) => s.players.reduce((t, p) => t + p.hand.length, 0) + s.pairs.length * 2

/** Semua pemain menaruh semua pasangan mereka (fase start). */
function layAllStart(s: GameState, rng: Rng): GameState {
  let guard = 0
  while (s.phase === 'start') {
    if (++guard > 200) throw new Error('fase start tidak selesai')
    const seat = s.players.findIndex((p) => !p.out && findPair(p.hand))
    const [a, b] = findPair(s.players[seat].hand)!
    s = layPair(s, seat, a.id, b.id, rng).state
  }
  return s
}

describe('dek', () => {
  it('berisi 53 kartu dengan 1 Joker', () => {
    const deck = createDeck()
    expect(deck).toHaveLength(53)
    expect(deck.filter(isJoker)).toHaveLength(1)
    expect(new Set(deck.map((c) => c.id)).size).toBe(53)
  })
})

describe('pembagian', () => {
  for (const n of [2, 3, 4]) {
    it(`${n} pemain: semua kartu terbagi dan pasangan TIDAK otomatis dibuang`, () => {
      const s = newGame(cfg(n), mulberry32(n))
      expect(totalCards(s)).toBe(53)
      expect(s.pairs).toHaveLength(0)
      expect(s.phase).toBe('start')
      expect(s.goldRank).toBeNull()
    })
  }
})

describe('menaruh pasangan', () => {
  it('menolak kartu yang bukan pasangan, Joker, atau kartu bukan miliknya', () => {
    const rng = mulberry32(3)
    const s = newGame(cfg(4), rng)
    const hand = s.players[0].hand
    const x = hand[0]
    const diff = hand.find((c) => !isJoker(c) && !isJoker(x) && c.rank !== x.rank)!
    expect(() => layPair(s, 0, x.id, diff.id, rng)).toThrow()
    expect(() => layPair(s, 0, x.id, x.id, rng)).toThrow()
    expect(() => layPair(s, 0, x.id, s.players[1].hand[0].id, rng)).toThrow()
    const owner = jokerHolder(s)!
    const joker = s.players[owner].hand.find(isJoker)!
    const other = s.players[owner].hand.find((c) => !isJoker(c))!
    expect(() => layPair(s, owner, joker.id, other.id, rng)).toThrow()
  })

  it('fase start berakhir hanya setelah semua pasangan ditaruh', () => {
    for (const n of [2, 3, 4]) {
      const rng = mulberry32(100 + n)
      let s = newGame(cfg(n), rng)
      expect(s.phase).toBe('start')
      s = layAllStart(s, rng)
      expect(s.phase === 'take' || s.over).toBe(true)
      expect(totalCards(s)).toBe(53)
      for (const p of s.players) expect(findPair(p.hand)).toBeNull()
    }
  })

  it('belum boleh mengambil kartu selama fase start', () => {
    const rng = mulberry32(8)
    const s = newGame(cfg(3), rng)
    expect(() => takeCard(s, 'left', 0, rng)).toThrow()
  })
})

for (const mode of ['klasik', 'seru'] as Mode[]) {
  describe(`simulasi permainan penuh (${mode})`, () => {
    for (const n of [2, 3, 4]) {
      it(`${n} pemain selesai, kartu terakhir adalah Joker`, () => {
        for (let seed = 1; seed <= 200; seed++) {
          const rng = mulberry32(seed * 7919 + n)
          let s = layAllStart(newGame(cfg(n), rng, mode), rng)
          const brains = s.players.map((_, i) => new BotBrain(i, (['easy', 'medium', 'hard'] as const)[i % 3], s, [0]))
          let guard = 0
          while (!s.over) {
            if (++guard > 5000) throw new Error(`tidak selesai, seed ${seed}`)
            if (s.phase === 'lay') {
              const [a, b] = findPair(s.players[s.turn].hand)!
              s = layPair(s, s.turn, a.id, b.id, rng).state
            } else {
              const { side, index } = brains[s.turn].choose(s, rng)
              expect(allowedSides(s)).toContain(side)
              const res = takeCard(s, side, index, rng)
              brains.forEach((b) => b.observe(res.event))
              const fired = res.event.fired
              if (fired?.kind === 'reveal') brains.forEach((b) => b.learnJoker(fired.holder))
              expect(res.state.phase === 'lay').toBe(res.event.paired && !res.state.over)
              s = res.state
            }
            expect(totalCards(s)).toBe(53)
            if (s.phase === 'take') for (const p of s.players) expect(findPair(p.hand)).toBeNull()
          }
          expect(s.loser).not.toBeNull()
          const loser = s.players[s.loser!]
          expect(loser.hand).toHaveLength(1)
          expect(isJoker(loser.hand[0])).toBe(true)
          expect(s.finishOrder).toHaveLength(n)
          expect(s.finishOrder[n - 1]).toBe(s.loser)
          expect(new Set(s.finishOrder).size).toBe(n)
        }
      })
    }
  })
}

describe('takeCard', () => {
  it('kartu cocok masuk fase lay dan giliran tetap di pengambil', () => {
    let found = false
    for (let seed = 0; seed < 300 && !found; seed++) {
      const rng = mulberry32(seed)
      const s = layAllStart(newGame(cfg(3), rng), rng)
      if (s.over) continue
      const t = legalTargets(s)
      const before = s.turn
      for (let k = 0; k < s.players[t.left].hand.length; k++) {
        const res = takeCard(s, 'left', k, rng)
        expect(res.event.victim).toBe(t.left)
        if (res.event.paired) {
          expect(res.state.phase).toBe('lay')
          expect(res.state.turn).toBe(before)
          const other = (before + 1) % 3
          const pr = findPair(res.state.players[before].hand)!
          expect(() => layPair(res.state, other, pr[0].id, pr[1].id, rng)).toThrow()
          const laid = layPair(res.state, before, pr[0].id, pr[1].id, rng).state
          expect(laid.phase === 'take' || laid.over).toBe(true)
          expect(laid.turn).not.toBe(before)
          found = true
          break
        } else {
          expect(res.state.phase).toBe('take')
          expect(res.state.turn).not.toBe(before)
        }
      }
    }
    expect(found).toBe(true)
  })

  it('Joker tidak pernah memicu pasangan', () => {
    const rng = mulberry32(5)
    for (let seed = 0; seed < 50; seed++) {
      let s = layAllStart(newGame(cfg(4), mulberry32(seed)), rng)
      // semua pemain sengaja merebut Joker, jadi game ini bisa berputar terus: cukup 300 langkah
      for (let step = 0; step < 300 && !s.over; step++) {
        if (s.phase === 'lay') {
          const [a, b] = findPair(s.players[s.turn].hand)!
          s = layPair(s, s.turn, a.id, b.id, rng).state
          continue
        }
        const t = legalTargets(s)
        const v = s.players[t.left]
        const idx = v.hand.findIndex(isJoker)
        const res = takeCard(s, 'left', idx >= 0 ? idx : Math.floor(rng() * v.hand.length), rng)
        if (idx >= 0) expect(res.event.paired).toBe(false)
        s = res.state
      }
    }
  })
})

describe('mode seru', () => {
  it('menentukan Angka Emas dan memberi bintang untuk pasangan emas', () => {
    const rng = mulberry32(11)
    let s = newGame(cfg(4), rng, 'seru')
    expect(s.goldRank).toBeGreaterThanOrEqual(1)
    expect(s.goldRank).toBeLessThanOrEqual(13)
    let guard = 0
    while (s.phase === 'start') {
      if (++guard > 200) throw new Error('fase start tidak selesai')
      const seat = s.players.findIndex((p) => !p.out && findPair(p.hand))
      const [a, b] = findPair(s.players[seat].hand)!
      const before = s.stars[seat]
      const res = layPair(s, seat, a.id, b.id, rng)
      expect(res.event.golden).toBe(a.rank === s.goldRank)
      expect(res.state.stars[seat]).toBe(before + (res.event.golden ? 1 : 0))
      s = res.state
    }
    // tiap angka punya 4 kartu, jadi total bintang di akhir fase start tidak lebih dari 2
    expect(s.stars.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(2)
  })

  it('perisai menutup satu sisi, tapi diabaikan kalau tidak ada sisi lain', () => {
    const rng = mulberry32(21)
    const s = layAllStart(newGame(cfg(4), rng, 'seru'), rng)
    const t = legalTargets(s)
    const shielded = { ...s, shield: { seat: t.left, left: 3 } }
    expect(allowedSides(shielded)).toEqual(['right'])
    expect(() => takeCard(shielded, 'left', 0, rng)).toThrow()

    const dua = layAllStart(newGame(cfg(2), rng, 'seru'), rng)
    const t2 = legalTargets(dua)
    const sh2 = { ...dua, shield: { seat: t2.left, left: 3 } }
    expect(allowedSides(sh2)).toEqual(['left', 'right'])
  })

  it('event muncul tiap 6 pengambilan dan Joker Terbongkar menunjuk pemegang yang benar', () => {
    let reveals = 0
    let shields = 0
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed)
      let s = layAllStart(newGame(cfg(4), rng, 'seru'), rng)
      const brains = s.players.map((_, i) => new BotBrain(i, 'medium', s, [0]))
      let guard = 0
      while (!s.over && guard++ < 3000) {
        if (s.phase === 'lay') {
          const [a, b] = findPair(s.players[s.turn].hand)!
          s = layPair(s, s.turn, a.id, b.id, rng).state
          continue
        }
        const { side, index } = brains[s.turn].choose(s, rng)
        const res = takeCard(s, side, index, rng)
        const f = res.event.fired
        if (f) {
          expect(res.state.takeCount % 6).toBe(0)
          if (f.kind === 'reveal') {
            reveals++
            expect(jokerHolder(res.state)).toBe(f.holder)
          } else {
            shields++
            expect(res.state.shield?.seat).toBe(f.seat)
          }
        }
        s = res.state
      }
    }
    expect(reveals).toBeGreaterThan(0)
    expect(shields).toBeGreaterThan(0)
  })
})
