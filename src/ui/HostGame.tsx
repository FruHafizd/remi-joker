import { useEffect, useRef, useState } from 'react'
import { BotBrain } from '../engine/bot'
import { Card, isJoker, rankLabel } from '../engine/cards'
import {
  BotLevel,
  EVENT_LENGTH,
  FiredEvent,
  GameState,
  LayEvent,
  Mode,
  PlayerConfig,
  Side,
  TakeEvent,
  allowedSides,
  findPair,
  jokerHolder,
  layPair,
  legalTargets,
  newGame,
  takeCard,
} from '../engine/game'
import { GuestMsg, START_SECONDS, TURN_SECONDS, redactState, redactTake } from '../net/protocol'
import { HostSession } from '../net/session'
import { describeLay, describeTake } from './describe'
import { flyBetween, seatSel } from './fly'
import { play } from './sfx'
import { TauntKind, createTaunter } from './taunts'
import { Bubble, TableView } from './TableView'

interface Props {
  configs: PlayerConfig[]
  mode: Mode
  round: number
  caps: Record<string, number>
  stars: Record<string, number>
  /** ada kalau ini room online; tamu-tamu terhubung lewat sini */
  hub?: HostSession
  /** level bot pengganti kalau ada tamu yang keluar */
  botLevel: BotLevel
  onFinished: (loserName: string, earnedStars: Record<string, number>) => void
  onAgain: () => void
  onExit: () => void
}

/** Kursi pemain lokal (host / pemain solo). */
const ME = 0
const PERSONAS = ['haji', 'dewi', 'jago']

/**
 * Pemilik state game. Dipakai untuk main solo (tanpa hub) maupun sebagai host room online:
 * menjalankan bot, memvalidasi aksi tamu, lalu menyiarkan tampilan yang sudah disaring ke tiap tamu.
 */
export function HostGame({ configs, mode, round, caps, stars, hub, botLevel, onFinished, onAgain, onExit }: Props) {
  const [init] = useState(() => ({ s: newGame(configs, Math.random, mode), taunter: createTaunter(Math.random) }))
  const taunter = init.taunter
  const [gs, setGs] = useState<GameState>(init.s)
  const gsRef = useRef(gs)
  gsRef.current = gs
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const brains = useRef(new Map<number, BotBrain>())
  const [message, setMessage] = useState(
    init.s.goldRank !== null
      ? `Angka Emas ronde ini: ${rankLabel(init.s.goldRank)}. Pasangan ${rankLabel(init.s.goldRank)} ngasih ⭐. Cari pasanganmu dulu!`
      : 'Kartu sudah dibagi. Cari pasanganmu dan taruh ke meja!',
  )
  const [newId, setNewId] = useState<string | null>(null)
  const [bubbles, setBubbles] = useState<Record<number, Bubble>>({})
  const [banner, setBanner] = useState<{ id: number; text: string; sub: string } | null>(null)
  const uid = useRef(0)
  const reported = useRef(false)
  const startSaid = useRef(false)
  const inbox = useRef<{ seat: number; msg: GuestMsg }[]>([])
  const [tick, setTick] = useState(0)

  const isHuman = (seat: number) => !gs.players[seat].isBot
  const allHumansOut = gs.players.every((p) => p.isBot || p.out)
  const holder = gs.reveal > 0 ? jokerHolder(gs) : null

  // nama bawaan "Kamu" jadi "kamu" kalau muncul di tengah kalimat (hanya main solo)
  const nameFor = (seat: number) => {
    const nm = gs.players[seat].name
    return !hub && nm === 'Kamu' ? 'kamu' : nm
  }

  // ---------- siaran ke tamu ----------
  const pushUpdate = (state: GameState, extra: { take?: TakeEvent; lay?: LayEvent; fired?: FiredEvent | null } = {}) => {
    if (!hub) return
    const h = state.reveal > 0 ? jokerHolder(state) : null
    for (const seat of hub.guestSeats) {
      hub.send(seat, {
        t: 'update',
        you: seat,
        state: redactState(state, seat),
        round,
        caps,
        stars,
        holder: h,
        take: extra.take ? redactTake(extra.take, seat) : undefined,
        lay: extra.lay,
        fired: extra.fired,
      })
    }
  }

  // tampilan awal untuk tamu; ikut terkirim lagi kalau rekap skor berubah
  useEffect(() => {
    pushUpdate(gsRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caps, stars, hub])

  // ---------- bot ----------
  const humanSeats = (s: GameState) => s.players.flatMap((p, i) => (p.isBot ? [] : [i]))
  const ensureBrains = (s: GameState) => {
    if (s.phase === 'start' || brains.current.size > 0) return
    s.players.forEach((p, i) => {
      if (p.isBot) brains.current.set(i, new BotBrain(i, p.level ?? 'medium', s, humanSeats(s)))
    })
  }

  const say = (seat: number, kind: TauntKind, targetSeat: number = ME) => {
    const p = gsRef.current.players[seat]
    if (!p.isBot) return
    const text = taunter.say(p.persona, kind, { kamu: nameFor(targetSeat) })
    const id = ++uid.current
    setBubbles((b) => ({ ...b, [seat]: { text, id } }))
    hub?.broadcast({ t: 'bubble', seat, text })
    window.setTimeout(() => {
      setBubbles((b) => (b[seat]?.id === id ? Object.fromEntries(Object.entries(b).filter(([k]) => Number(k) !== seat)) : b))
    }, 3600)
  }

  const randomBot = (except?: number): number | null => {
    const bots = gs.players.flatMap((p, i) => (p.isBot && i !== except ? [i] : []))
    return bots.length ? bots[Math.floor(Math.random() * bots.length)] : null
  }
  const maybe = (p: number) => Math.random() < p

  const showBanner = (text: string, sub: string) => {
    const id = ++uid.current
    setBanner({ id, text, sub })
    hub?.broadcast({ t: 'banner', text, sub })
    window.setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 2800)
  }

  // ---------- aksi ----------
  const doLay = async (seat: number, a: Card, b: Card) => {
    if (busyRef.current || gs.over) return
    busyRef.current = true
    setBusy(true)
    const { state, event } = layPair(gs, seat, a.id, b.id, Math.random)
    pushUpdate(state, { lay: event })
    await flyBetween(seatSel(seat), '.pile')
    ensureBrains(state)
    setGs(state)
    setNewId(null)
    play(event.golden ? 'gold' : seat === ME ? 'pair' : 'lay')
    setMessage(describeLay(event, gs.players, ME))
    reactToLay(event)
    if (state.over && state.loser !== null) reactToEnd(state)
    busyRef.current = false
    setBusy(false)
  }

  const doTake = async (side: Side, index: number) => {
    if (busyRef.current || gs.over) return
    busyRef.current = true
    setBusy(true)
    const { state, event } = takeCard(gs, side, index, Math.random)
    pushUpdate(state, { take: event, fired: event.fired })
    await flyBetween(seatSel(event.victim), seatSel(event.taker))
    brains.current.forEach((b) => b.observe(event))
    setGs(state)
    setNewId(event.taker === ME ? event.card.id : null)
    play(event.fired ? 'event' : isJoker(event.card) && (event.taker === ME || event.victim === ME) ? 'joker' : 'take')
    setMessage(describeTake(event, gs.players, ME))
    reactToTake(event)
    if (event.fired) reactToEvent(event.fired)
    if (state.over && state.loser !== null) reactToEnd(state)
    busyRef.current = false
    setBusy(false)
  }

  // ---------- reaksi bot ----------
  function reactToTake(ev: TakeEvent) {
    const joker = isJoker(ev.card)
    const taker = gs.players[ev.taker]
    const victim = gs.players[ev.victim]
    if (taker.isBot && !victim.isBot) {
      if (joker) say(ev.taker, 'jokerGrabbed', ev.victim)
      else if (maybe(0.6)) say(ev.taker, 'steal', ev.victim)
    } else if (!taker.isBot && victim.isBot) {
      if (joker) say(ev.victim, 'jokerDumped', ev.taker)
      else if (maybe(0.4)) say(ev.victim, 'humanTook', ev.taker)
    } else if (maybe(0.15)) {
      const b = randomBot()
      if (b !== null) say(b, 'idle')
    }
  }

  function reactToLay(ev: LayEvent) {
    if (isHuman(ev.seat)) {
      const b = randomBot()
      if (b === null) return
      if (ev.golden) say(b, 'humanGold', ev.seat)
      else if (ev.out) say(b, 'humanOut', ev.seat)
      else if (maybe(0.35)) say(b, 'humanPair', ev.seat)
    } else if (ev.golden) say(ev.seat, 'gold')
    else if (ev.out) say(ev.seat, 'botOut')
    else if (maybe(0.45)) say(ev.seat, 'botPair')
  }

  function reactToEvent(f: FiredEvent) {
    const nm = (i: number) => gs.players[i].name
    if (f.kind === 'shield') {
      showBanner(`🛡️ Perisai untuk ${nm(f.seat)}!`, `Kartunya gak bisa diambil selama ${EVENT_LENGTH} pengambilan.`)
      const b = randomBot(f.seat)
      if (b !== null && maybe(0.7)) say(b, 'shield')
    } else {
      showBanner('🃏 Joker Terbongkar!', `${nm(f.holder)} yang lagi megang Joker.`)
      brains.current.forEach((b) => b.learnJoker(f.holder))
      const b = randomBot(f.holder)
      if (b !== null && maybe(0.8)) say(b, 'reveal')
    }
  }

  function reactToEnd(end: GameState) {
    const loser = end.loser!
    play(loser === ME ? 'lose' : 'win')
    if (!gs.players[loser].isBot) {
      gs.players.forEach((p, i) => {
        if (p.isBot && maybe(0.75)) say(i, 'humanLoses', loser)
      })
    } else {
      say(loser, 'botLoses')
    }
  }

  // ---------- giliran bot & fase awal ----------
  useEffect(() => {
    if (gs.over || busy) return
    let t: number | undefined

    if (gs.phase === 'start') {
      if (!startSaid.current) {
        startSaid.current = true
        const b = randomBot()
        if (b !== null) window.setTimeout(() => say(b, 'start'), 500)
      }
      const seat = gs.players.findIndex((p) => p.isBot && !p.out && findPair(p.hand))
      if (seat >= 0) {
        t = window.setTimeout(() => {
          const [a, b] = findPair(gs.players[seat].hand)!
          void doLay(seat, a, b)
        }, 700 + Math.random() * 700)
      }
    } else if (gs.phase === 'lay' && gs.players[gs.turn].isBot) {
      t = window.setTimeout(() => {
        const [a, b] = findPair(gs.players[gs.turn].hand)!
        void doLay(gs.turn, a, b)
      }, 800 + Math.random() * 600)
    } else if (gs.phase === 'take' && gs.players[gs.turn].isBot) {
      // sengaja lama-lamain biar ngeselin: waktu "mikir" acak
      const think = allHumansOut ? 450 : 700 + Math.random() * 1800
      const seat = gs.turn
      if (!allHumansOut && maybe(0.3)) say(seat, 'idle')
      t = window.setTimeout(() => {
        ensureBrains(gs)
        const brain = brains.current.get(seat)!
        const { side, index } = brain.choose(gs, Math.random)
        void doTake(side, index)
      }, think)
    }
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy])

  // ---------- aksi dari tamu ----------
  useEffect(() => hub?.onGuestMessage((seat, msg) => {
    inbox.current.push({ seat, msg })
    setTick((n) => n + 1)
  }), [hub])

  useEffect(() => {
    if (!hub || busy || gs.over) return
    while (inbox.current.length) {
      const { seat, msg } = inbox.current.shift()!
      const p = gs.players[seat]
      if (!p || p.isBot || p.out) continue
      if (msg.t === 'lay') {
        const ok = gs.phase === 'start' || (gs.phase === 'lay' && gs.turn === seat)
        const a = p.hand.find((c) => c.id === msg.a)
        const b = p.hand.find((c) => c.id === msg.b)
        if (ok && a && b && a.id !== b.id && !isJoker(a) && !isJoker(b) && a.rank === b.rank) {
          void doLay(seat, a, b)
          return
        }
      } else if (msg.t === 'take') {
        if (gs.phase === 'take' && gs.turn === seat && allowedSides(gs).includes(msg.side)) {
          const t = legalTargets(gs)
          const victim = gs.players[msg.side === 'left' ? t.left : t.right]
          if (Number.isInteger(msg.index) && msg.index >= 0 && msg.index < victim.hand.length) {
            void doTake(msg.side, msg.index)
            return
          }
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, tick, hub])

  // anti-AFK (room online): pemain manusia yang diam terlalu lama dimainkan otomatis supaya yang lain tidak menunggu
  const startAfk = useRef(false)
  useEffect(() => {
    if (!hub || gs.over || busy) return
    let t: number | undefined
    if (gs.phase === 'start') {
      const seat = gs.players.findIndex((p) => !p.isBot && !p.out && findPair(p.hand))
      if (seat >= 0) {
        t = window.setTimeout(
          () => {
            startAfk.current = true
            const [a, b] = findPair(gs.players[seat].hand)!
            void doLay(seat, a, b)
          },
          startAfk.current ? 1200 : START_SECONDS * 1000,
        )
      }
    } else {
      const seat = gs.turn
      const p = gs.players[seat]
      if (!p.isBot && !p.out) {
        t = window.setTimeout(() => {
          if (gs.phase === 'lay') {
            const [a, b] = findPair(p.hand)!
            void doLay(seat, a, b)
          } else {
            const sides = allowedSides(gs)
            const side = sides[Math.floor(Math.random() * sides.length)]
            const tg = legalTargets(gs)
            const victim = gs.players[side === 'left' ? tg.left : tg.right]
            void doTake(side, Math.floor(Math.random() * victim.hand.length))
          }
        }, TURN_SECONDS * 1000)
      }
    }
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, hub])

  // tamu keluar di tengah game: kursinya diambil alih bot
  useEffect(
    () =>
      hub?.onGuestLeave((seat, name) => {
        setGs((prev) => {
          const used = new Set(prev.players.map((p) => p.persona))
          const persona = PERSONAS.find((x) => !used.has(x)) ?? PERSONAS[seat % PERSONAS.length]
          return { ...prev, players: prev.players.map((p, i) => (i === seat ? { ...p, isBot: true, level: botLevel, persona } : p)) }
        })
        if (brains.current.size > 0) brains.current.set(seat, new BotBrain(seat, botLevel, gsRef.current, [ME]))
        const text = `${name} keluar, kursinya diambil alih bot.`
        setMessage(text)
        hub.broadcast({ t: 'notice', text })
      }),
    [hub, botLevel],
  )

  // pemain bot/manusia berubah (tamu diganti bot): kabari tamu lain
  const roster = gs.players.map((p) => (p.isBot ? 'b' : 'h')).join('')
  useEffect(() => {
    pushUpdate(gsRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roster])

  // laporkan hasil sekali saja
  useEffect(() => {
    if (gs.over && !reported.current && gs.loser !== null) {
      reported.current = true
      onFinished(gs.players[gs.loser].name, Object.fromEntries(gs.players.map((p, i) => [p.name, gs.stars[i]])))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs.over])

  return (
    <TableView
      gs={gs}
      mySeat={ME}
      round={round}
      caps={caps}
      stars={stars}
      message={message}
      newId={newId}
      bubbles={bubbles}
      banner={banner}
      busy={busy}
      holder={holder}
      turnSeconds={hub ? TURN_SECONDS : undefined}
      isHost
      onLay={(a, b) => void doLay(ME, a, b)}
      onTake={(side, index) => void doTake(side, index)}
      onAgain={onAgain}
      onExit={onExit}
    />
  )
}
