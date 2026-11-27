import { describe, expect, it } from 'vitest'
import { findPair, layPair, newGame, takeCard } from '../engine/game'
import { mulberry32 } from '../engine/rng'
import { CODE_LENGTH, makeRoomCode, normalizeCode, peerIdFor, redactState, redactTake } from './protocol'

const humans = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, avatar: '🙂', isBot: false }))

describe('kode room', () => {
  it('5 karakter tanpa huruf/angka yang mirip', () => {
    for (let i = 0; i < 500; i++) {
      const code = makeRoomCode()
      expect(code).toHaveLength(CODE_LENGTH)
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/)
    }
  })

  it('normalisasi: huruf besar, buang simbol, potong ke 5', () => {
    expect(normalizeCode(' ab-c d2 e9z ')).toBe('ABCD2')
    expect(peerIdFor('abcd2')).toBe('remijoker-ABCD2')
  })
})

describe('penyembunyian informasi', () => {
  it('tangan lawan tidak bocor, tangan sendiri utuh, jumlah kartu tetap', () => {
    const s = newGame(humans(4), mulberry32(7), 'seru')
    for (let seat = 0; seat < 4; seat++) {
      const v = redactState(s, seat)
      v.players.forEach((p, i) => {
        expect(p.hand).toHaveLength(s.players[i].hand.length)
        if (i === seat) expect(p.hand).toEqual(s.players[i].hand)
        else {
          p.hand.forEach((c) => {
            expect(c.rank).toBe(-1)
            expect(c.suit).toBeNull()
            expect(c.id).toMatch(/^x/)
          })
        }
      })
      // yang publik tetap ikut: meja, angka emas, bintang
      expect(v.goldRank).toBe(s.goldRank)
      expect(v.pairs).toEqual(s.pairs)
      // seluruh hasil serialisasi tidak boleh memuat kartu asli lawan
      const json = JSON.stringify(v)
      s.players.forEach((p, i) => {
        if (i !== seat) p.hand.forEach((c) => expect(json.includes(`"id":"${c.id}"`)).toBe(false))
      })
    }
  })

  it('kartu yang diambil hanya terlihat oleh pengambil dan korban', () => {
    const rng = mulberry32(21)
    let s = newGame(humans(4), rng)
    while (s.phase === 'start') {
      const seat = s.players.findIndex((p) => !p.out && findPair(p.hand))
      const [a, b] = findPair(s.players[seat].hand)!
      s = layPair(s, seat, a.id, b.id, rng).state
    }
    const { event } = takeCard(s, 'left', 0, rng)
    for (let seat = 0; seat < 4; seat++) {
      const view = redactTake(event, seat)
      const involved = seat === event.taker || seat === event.victim
      if (involved) expect(view.card).toEqual(event.card)
      else expect(view.card).toBeNull()
    }
  })
})
