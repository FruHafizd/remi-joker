import { cardLabel } from '../engine/cards'
import { LayEvent } from '../engine/game'
import { TakeEventView } from '../net/protocol'

interface Named {
  name: string
}

/** Nama dari sudut pandang pemain `me`: dirinya sendiri disebut "Kamu". */
const nm = (players: Named[], i: number, me: number) => (i === me ? 'Kamu' : players[i].name)
const possessive = (players: Named[], i: number, me: number) => (i === me ? 'mu' : ` ${players[i].name}`)

export function describeTake(ev: TakeEventView, players: Named[], me: number): string {
  const who = nm(players, ev.taker, me)
  const from = nm(players, ev.victim, me)
  const label = ev.card ? cardLabel(ev.card) : null
  let t: string
  if (ev.taker === me && label) t = `Kamu ngambil ${label} dari ${from}.`
  else if (ev.victim === me && label) t = `${who} ngambil ${label} darimu.`
  else t = `${who} ngambil kartu dari ${from}.`
  if (ev.paired) t += ev.taker === me ? ' Cocok sama kartumu! Cari dan taruh pasangannya.' : ` ${who} dapat pasangan.`
  if (ev.victimOut) t += ` Kartu${possessive(players, ev.victim, me)} habis, selamat! 🎉`
  return t
}

export function describeLay(ev: LayEvent, players: Named[], me: number): string {
  const who = nm(players, ev.seat, me)
  let t = `${who} naruh pasangan ${cardLabel(ev.cards[0])} & ${cardLabel(ev.cards[1])}.`
  if (ev.golden) t += ' ⭐ Angka Emas!'
  if (ev.out) t += ` Kartu${possessive(players, ev.seat, me)} habis, selamat! 🎉`
  return t
}
