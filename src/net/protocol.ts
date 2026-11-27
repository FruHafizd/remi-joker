import { Card } from '../engine/cards'
import { BotLevel, FiredEvent, GameState, LayEvent, Mode, Side, TakeEvent } from '../engine/game'

/** Batas waktu satu aksi di room online; lewat dari ini host menjalankan aksi otomatis untuk pemain yang diam. */
export const TURN_SECONDS = 30
/** Di fase awal (mencari pasangan) waktunya lebih longgar. */
export const START_SECONDS = 90

/* ---------- kode room ---------- */

/** Tanpa huruf/angka yang gampang tertukar (I, O, 0, 1). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5

export function makeRoomCode(rng: () => number = Math.random): string {
  let s = ''
  for (let i = 0; i < CODE_LENGTH; i++) s += ALPHABET[Math.floor(rng() * ALPHABET.length)]
  return s
}

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)
}

/** ID di server perantara PeerJS; diawali nama game supaya tidak tabrakan dengan pengguna lain. */
export const peerIdFor = (code: string) => `remijoker-${normalizeCode(code)}`

/* ---------- pesan ---------- */

export interface LobbyPlayer {
  name: string
  avatar: string
}

export interface LobbySettings {
  mode: Mode
  level: BotLevel
  /** total kursi (manusia + bot) */
  count: number
}

/** Pengambilan kartu seperti yang boleh dilihat satu pemain: kartu aslinya hanya diketahui pengambil dan korban. */
export type TakeEventView = Omit<TakeEvent, 'card'> & { card: Card | null }

export type GuestMsg =
  | { t: 'hello'; name: string; avatar: string }
  | { t: 'lay'; a: string; b: string }
  | { t: 'take'; side: Side; index: number }

export type HostMsg =
  | ({ t: 'lobby'; players: LobbyPlayer[]; you: number } & LobbySettings)
  | { t: 'reject'; reason: string }
  | {
      t: 'update'
      /** kursi si penerima */
      you: number
      state: GameState
      round: number
      caps: Record<string, number>
      stars: Record<string, number>
      /** pemegang Joker, hanya diisi selama event Joker Terbongkar */
      holder: number | null
      take?: TakeEventView
      lay?: LayEvent
      fired?: FiredEvent | null
    }
  | { t: 'bubble'; seat: number; text: string }
  | { t: 'banner'; text: string; sub: string }
  | { t: 'notice'; text: string }
  | { t: 'closed' }

/* ---------- penyembunyian informasi ---------- */

/**
 * Salinan state untuk satu pemain: tangan lawan diganti kartu kosong (hanya jumlahnya yang tersisa),
 * jadi pemain tidak bisa mengintip lewat jaringan.
 */
export function redactState(state: GameState, seat: number): GameState {
  return {
    ...state,
    players: state.players.map((p, i) =>
      i === seat ? p : { ...p, hand: p.hand.map((_, k): Card => ({ id: `x${i}-${k}`, rank: -1, suit: null })) },
    ),
  }
}

export function redactTake(ev: TakeEvent, seat: number): TakeEventView {
  const involved = ev.taker === seat || ev.victim === seat
  return { ...ev, card: involved ? ev.card : null }
}
