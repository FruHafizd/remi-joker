import { useEffect, useRef, useState } from 'react'
import { Card, isJoker, rankLabel } from '../engine/cards'
import { GameState, Side } from '../engine/game'
import { HostMsg, TURN_SECONDS } from '../net/protocol'
import { GuestSession } from '../net/session'
import { describeLay, describeTake } from './describe'
import { flyBetween, seatSel } from './fly'
import { play } from './sfx'
import { Bubble, TableView } from './TableView'

type UpdateMsg = Extract<HostMsg, { t: 'update' }>

interface Props {
  session: GuestSession
  first: UpdateMsg
  onExit: () => void
}

function intro(state: GameState): string {
  return state.goldRank !== null
    ? `Angka Emas ronde ini: ${rankLabel(state.goldRank)}. Pasangan ${rankLabel(state.goldRank)} ngasih ⭐. Cari pasanganmu dulu!`
    : 'Kartu sudah dibagi. Cari pasanganmu dan taruh ke meja!'
}

/**
 * Sisi tamu: tidak menjalankan aturan sama sekali. Hanya menampilkan state yang dikirim host
 * (tangan lawan sudah disembunyikan) dan mengirim niat bermain untuk divalidasi host.
 */
export function GuestGame({ session, first, onExit }: Props) {
  const [view, setView] = useState(first)
  const [message, setMessage] = useState(intro(first.state))
  const [newId, setNewId] = useState<string | null>(null)
  const [bubbles, setBubbles] = useState<Record<number, Bubble>>({})
  const [banner, setBanner] = useState<{ id: number; text: string; sub: string } | null>(null)
  const [animating, setAnimating] = useState(false)
  const [pending, setPending] = useState(false)
  const [hostGone, setHostGone] = useState(false)
  const uid = useRef(0)
  const round = useRef(first.round)
  const chain = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    const apply = async (m: UpdateMsg) => {
      setAnimating(true)
      if (m.take) await flyBetween(seatSel(m.take.victim), seatSel(m.take.taker))
      else if (m.lay) await flyBetween(seatSel(m.lay.seat), '.pile')
      setView(m)
      if (m.lay) play(m.lay.golden ? 'gold' : m.lay.seat === m.you ? 'pair' : 'lay')
      else if (m.take) play(m.fired ? 'event' : m.take.card && isJoker(m.take.card) ? 'joker' : 'take')
      if (m.state.over && m.state.loser !== null) play(m.state.loser === m.you ? 'lose' : 'win')
      if (m.round !== round.current) {
        round.current = m.round
        setMessage(intro(m.state))
        setNewId(null)
        setBubbles({})
      } else if (m.take) {
        setMessage(describeTake(m.take, m.state.players, m.you))
        setNewId(m.take.taker === m.you && m.take.card ? m.take.card.id : null)
      } else if (m.lay) {
        setMessage(describeLay(m.lay, m.state.players, m.you))
        setNewId(null)
      }
      setPending(false)
      setAnimating(false)
    }

    const offMsg = session.onMessage((msg) => {
      if (msg.t === 'update') {
        // antrean berurutan supaya animasi tidak saling tumpang tindih
        chain.current = chain.current.then(() => apply(msg))
      } else if (msg.t === 'bubble') {
        const id = ++uid.current
        setBubbles((b) => ({ ...b, [msg.seat]: { text: msg.text, id } }))
        window.setTimeout(() => {
          setBubbles((b) => (b[msg.seat]?.id === id ? Object.fromEntries(Object.entries(b).filter(([k]) => Number(k) !== msg.seat)) : b))
        }, 3600)
      } else if (msg.t === 'banner') {
        const id = ++uid.current
        setBanner({ id, text: msg.text, sub: msg.sub })
        window.setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 2800)
      } else if (msg.t === 'notice') {
        setMessage(msg.text)
      } else if (msg.t === 'closed') {
        setHostGone(true)
      }
    })
    const offClose = session.onClose(() => setHostGone(true))
    return () => {
      offMsg()
      offClose()
    }
  }, [session])

  // kalau host gak menjawab (aksi ditolak), jangan biarkan layar terkunci selamanya
  useEffect(() => {
    if (!pending) return
    const t = window.setTimeout(() => setPending(false), 3000)
    return () => window.clearTimeout(t)
  }, [pending])

  const lay = (a: Card, b: Card) => {
    setPending(true)
    session.send({ t: 'lay', a: a.id, b: b.id })
  }
  const take = (side: Side, index: number) => {
    setPending(true)
    session.send({ t: 'take', side, index })
  }

  return (
    <TableView
      gs={view.state}
      mySeat={view.you}
      round={view.round}
      caps={view.caps}
      stars={view.stars}
      message={message}
      newId={newId}
      bubbles={bubbles}
      banner={banner}
      busy={animating || pending}
      holder={view.holder}
      turnSeconds={TURN_SECONDS}
      isHost={false}
      hostGone={hostGone}
      onLay={lay}
      onTake={take}
      onExit={onExit}
    />
  )
}
