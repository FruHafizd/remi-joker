import { Card, createDeck, isJoker } from './cards'
import { Rng, shuffle } from './rng'

export type Side = 'left' | 'right'
export type BotLevel = 'easy' | 'medium' | 'hard'
/** klasik = aturan murni; seru = ditambah Angka Emas dan event acak */
export type Mode = 'klasik' | 'seru'
/**
 * start: semua pemain mencari dan menaruh pasangan dari kartu pembagian (serentak)
 * take:  pemain yang giliran mengambil 1 kartu buta dari tetangga
 * lay:   pemain yang baru mengambil kartu wajib menaruh pasangannya (hanya ada kalau kartu barunya cocok)
 */
export type Phase = 'start' | 'take' | 'lay'

/** Event acak mode Seru muncul tiap sekian kali ambil kartu. */
export const EVENT_EVERY = 6
/** Lama efek event, dihitung dalam jumlah pengambilan kartu. */
export const EVENT_LENGTH = 4

export interface PlayerConfig {
  name: string
  avatar: string
  isBot: boolean
  level?: BotLevel
  persona?: string
}

export interface Player extends PlayerConfig {
  hand: Card[]
  out: boolean
}

export interface Pair {
  by: number
  cards: [Card, Card]
}

export interface GameState {
  players: Player[]
  turn: number
  phase: Phase
  mode: Mode
  pairs: Pair[]
  /** urutan pemain yang kartunya habis (juara 1 lebih dulu); pemegang Joker ditaruh paling akhir */
  finishOrder: number[]
  loser: number | null
  over: boolean
  /** angka kartu yang jadi Emas (hanya mode seru) */
  goldRank: number | null
  /** bintang yang dikumpulkan tiap pemain dari pasangan Angka Emas */
  stars: number[]
  /** pemain yang kartunya tidak bisa diambil untuk sementara */
  shield: { seat: number; left: number } | null
  /** > 0: Joker sedang dibongkar, semua orang tahu siapa pemegangnya */
  reveal: number
  takeCount: number
}

export type FiredEvent = { kind: 'shield'; seat: number } | { kind: 'reveal'; holder: number }

export interface TakeEvent {
  taker: number
  victim: number
  card: Card
  victimHandBefore: number
  /** kartu yang baru diambil cocok dengan kartu di tangan taker (wajib ditaruh sebagai pasangan) */
  paired: boolean
  victimOut: boolean
  /** event acak yang baru muncul setelah pengambilan ini (mode seru) */
  fired: FiredEvent | null
}

export interface LayEvent {
  seat: number
  cards: [Card, Card]
  out: boolean
  /** pasangan ini memakai Angka Emas dan memberi bintang */
  golden: boolean
}

const clone = <T>(x: T): T => structuredClone(x)

/** Cari 2 kartu angka sama (Joker tidak punya pasangan). */
export function findPair(hand: readonly Card[]): [Card, Card] | null {
  const seen = new Map<number, Card>()
  for (const c of hand) {
    if (isJoker(c)) continue
    const other = seen.get(c.rank)
    if (other) return [other, c]
    seen.set(c.rank, c)
  }
  return null
}

export function activeSeats(state: GameState): number[] {
  return state.players.flatMap((p, i) => (p.out ? [] : [i]))
}

export function jokerHolder(state: GameState): number | null {
  const i = state.players.findIndex((p) => p.hand.some(isJoker))
  return i >= 0 ? i : null
}

/** Tetangga aktif terdekat. 'left' = pemain berikutnya (searah jarum jam), 'right' = sebelumnya. */
export function neighbor(state: GameState, seat: number, side: Side): number {
  const n = state.players.length
  const step = side === 'left' ? 1 : n - 1
  for (let k = 1; k < n; k++) {
    const i = (seat + step * k) % n
    if (!state.players[i].out) return i
  }
  return seat
}

export function legalTargets(state: GameState): { left: number; right: number } {
  return { left: neighbor(state, state.turn, 'left'), right: neighbor(state, state.turn, 'right') }
}

/** Sisi yang boleh diambil. Perisai hanya berlaku kalau masih ada sisi lain; kalau tidak, diabaikan. */
export function allowedSides(state: GameState): Side[] {
  const t = legalTargets(state)
  const all: Side[] = ['left', 'right']
  const sh = state.shield?.seat
  if (sh === undefined) return all
  const ok = all.filter((s) => (s === 'left' ? t.left : t.right) !== sh)
  return ok.length ? ok : all
}

function checkOver(state: GameState) {
  const active = activeSeats(state)
  if (active.length <= 1) {
    state.over = true
    state.loser = active.length === 1 ? active[0] : null
    if (state.loser !== null) state.finishOrder.push(state.loser)
  }
}

/** Giliran selesai: cek tamat, lalu serahkan ke pemain aktif berikutnya. */
function endTurn(state: GameState) {
  checkOver(state)
  if (!state.over) {
    state.turn = neighbor(state, state.turn, 'left')
    state.phase = 'take'
  }
}

/** Fase awal selesai kalau tidak ada lagi yang memegang pasangan. */
function maybeEndStart(state: GameState, rng: Rng) {
  if (state.phase !== 'start') return
  if (!state.players.every((p) => p.out || !findPair(p.hand))) return
  state.phase = 'take'
  checkOver(state)
  if (!state.over) {
    const active = activeSeats(state)
    state.turn = active[Math.floor(rng() * active.length)]
  }
}

export function newGame(configs: PlayerConfig[], rng: Rng, mode: Mode = 'klasik'): GameState {
  if (configs.length < 2 || configs.length > 4) throw new Error('Pemain harus 2-4')
  const deck = shuffle(createDeck(), rng)
  const state: GameState = {
    players: configs.map((cfg) => ({ ...cfg, hand: [], out: false })),
    turn: 0,
    phase: 'start',
    mode,
    pairs: [],
    finishOrder: [],
    loser: null,
    over: false,
    goldRank: mode === 'seru' ? 1 + Math.floor(rng() * 13) : null,
    stars: configs.map(() => 0),
    shield: null,
    reveal: 0,
    takeCount: 0,
  }
  deck.forEach((c, i) => state.players[i % configs.length].hand.push(c))
  maybeEndStart(state, rng)
  return state
}

/** Menaruh 2 kartu angka sama ke meja. Boleh di fase start (semua pemain) atau fase lay (pemain yang giliran). */
export function layPair(
  prev: GameState,
  seat: number,
  idA: string,
  idB: string,
  rng: Rng,
): { state: GameState; event: LayEvent } {
  if (prev.over) throw new Error('Game sudah selesai')
  const allowed = prev.phase === 'start' || (prev.phase === 'lay' && prev.turn === seat)
  if (!allowed) throw new Error('Belum boleh menaruh kartu')
  if (idA === idB) throw new Error('Pilih dua kartu berbeda')

  const state = clone(prev)
  const p = state.players[seat]
  if (p.out) throw new Error('Pemain sudah keluar')
  const a = p.hand.find((c) => c.id === idA)
  const b = p.hand.find((c) => c.id === idB)
  if (!a || !b) throw new Error('Kartu tidak ada di tangan')
  if (isJoker(a) || isJoker(b) || a.rank !== b.rank) throw new Error('Bukan pasangan')

  p.hand = p.hand.filter((c) => c.id !== idA && c.id !== idB)
  state.pairs.push({ by: seat, cards: [a, b] })

  const golden = state.goldRank !== null && a.rank === state.goldRank
  if (golden) state.stars[seat] += 1

  const out = p.hand.length === 0
  if (out) {
    p.out = true
    state.finishOrder.push(seat)
    if (state.shield?.seat === seat) state.shield = null
  }

  if (state.phase === 'start') maybeEndStart(state, rng)
  else if (!findPair(p.hand)) endTurn(state)

  return { state, event: { seat, cards: [a, b], out, golden } }
}

/** Efek event berjalan tiap pengambilan kartu, lalu event baru bisa muncul tiap EVENT_EVERY pengambilan. */
function tickEvents(state: GameState, rng: Rng): FiredEvent | null {
  if (state.mode !== 'seru') return null
  if (state.shield) {
    state.shield.left -= 1
    if (state.shield.left <= 0 || state.players[state.shield.seat].out) state.shield = null
  }
  if (state.reveal > 0) state.reveal -= 1

  if (state.takeCount % EVENT_EVERY !== 0) return null
  const active = activeSeats(state)
  if (active.length < 2) return null
  const holder = jokerHolder(state)
  const kind = rng() < 0.5 && active.length >= 3 ? 'shield' : 'reveal'
  if (kind === 'shield') {
    const seat = active[Math.floor(rng() * active.length)]
    state.shield = { seat, left: EVENT_LENGTH }
    return { kind: 'shield', seat }
  }
  if (holder === null || state.players[holder].out) return null
  state.reveal = EVENT_LENGTH
  return { kind: 'reveal', holder }
}

export function takeCard(
  prev: GameState,
  side: Side,
  cardIndex: number,
  rng: Rng,
): { state: GameState; event: TakeEvent } {
  if (prev.over) throw new Error('Game sudah selesai')
  if (prev.phase !== 'take') throw new Error('Belum waktunya mengambil kartu')
  if (!allowedSides(prev).includes(side)) throw new Error('Kartu pemain itu sedang dilindungi perisai')
  const state = clone(prev)
  const takerSeat = state.turn
  const victimSeat = neighbor(state, takerSeat, side)
  const taker = state.players[takerSeat]
  const victim = state.players[victimSeat]
  if (victimSeat === takerSeat) throw new Error('Tidak ada tetangga')
  if (cardIndex < 0 || cardIndex >= victim.hand.length) throw new Error('Kartu tidak ada')

  const victimHandBefore = victim.hand.length
  const [card] = victim.hand.splice(cardIndex, 1)
  taker.hand.push(card)
  state.takeCount += 1

  // tangan korban diacak supaya posisi kartu tidak bisa dihafal
  victim.hand = shuffle(victim.hand, rng)

  const victimOut = victim.hand.length === 0
  if (victimOut) {
    victim.out = true
    state.finishOrder.push(victimSeat)
  }

  const fired = tickEvents(state, rng)

  // tangan taker tidak punya pasangan sebelum ini, jadi pasangan apa pun pasti memakai kartu baru
  const paired = findPair(taker.hand) !== null
  if (paired) state.phase = 'lay'
  else endTurn(state)

  return {
    state,
    event: { taker: takerSeat, victim: victimSeat, card, victimHandBefore, paired, victimOut, fired },
  }
}
