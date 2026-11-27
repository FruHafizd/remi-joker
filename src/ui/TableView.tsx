import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { Card, isJoker, rankLabel } from '../engine/cards'
import { GameState, PlayerConfig, Side, allowedSides, findPair, legalTargets, neighbor } from '../engine/game'
import { Avatar, HUMAN_TONE, PERSONA_TONE } from './Avatar'
import { CardView } from './CardView'
import { isMuted, play, setMuted } from './sfx'

export interface Bubble {
  text: string
  id: number
}

interface Props {
  gs: GameState
  mySeat: number
  round: number
  caps: Record<string, number>
  stars: Record<string, number>
  message: string
  newId: string | null
  bubbles: Record<number, Bubble>
  banner: { id: number; text: string; sub: string } | null
  /** true selama animasi atau menunggu jawaban host: aksi pemain ditahan */
  busy: boolean
  /** pemegang Joker yang sedang dibongkar (event), atau null */
  holder: number | null
  isHost: boolean
  /** tamu: host sudah keluar, game tidak bisa dilanjutkan */
  hostGone?: boolean
  /** room online: batas waktu aksi; kalau lewat, host menjalankan aksi otomatis */
  turnSeconds?: number
  onLay: (a: Card, b: Card) => void
  onTake: (side: Side, index: number) => void
  onAgain?: () => void
  onExit: () => void
}

/** Warna avatar: bot punya warna karakter, tiap pemain manusia punya warna sendiri. */
const HUMAN_TONES = [HUMAN_TONE, '#a78bfa', '#22c3b8', '#a3d83a']
const toneOf = (p: PlayerConfig, seat: number) => (p.persona ? PERSONA_TONE[p.persona] : undefined) ?? HUMAN_TONES[seat % 4]

const CONFETTI = Array.from({ length: 44 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 53) % 100) / 60,
  dur: 2.4 + ((i * 29) % 100) / 50,
  hue: (i * 47) % 360,
  rot: (i * 71) % 360,
}))

/** Hujan konfeti murni CSS saat pemain selamat. */
function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {CONFETTI.map((c, i) => (
        <i key={i} style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, background: `hsl(${c.hue} 90% 60%)`, rotate: `${c.rot}deg` }} />
      ))}
    </div>
  )
}

export function TableView(props: Props) {
  const { gs, mySeat, round, caps, stars, message, newId, bubbles, banner, busy, holder, isHost, hostGone, turnSeconds, onLay, onTake, onAgain, onExit } = props
  const [muted, setMutedState] = useState(isMuted())
  const [left, setLeft] = useState<number | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [shakeId, setShakeId] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [sorted, setSorted] = useState(false)
  const [note, setNote] = useState<{ text: string; base: string } | null>(null)

  const me = gs.players[mySeat]
  const n = gs.players.length
  const seru = gs.mode === 'seru'
  const canLay = !gs.over && !busy && !me.out && (gs.phase === 'start' || (gs.phase === 'lay' && gs.turn === mySeat))
  const myTurnToTake = !gs.over && !busy && gs.phase === 'take' && gs.turn === mySeat

  // bunyi kecil tiap kali giliran mengambil kartu jatuh ke pemain ini (bukan saat pertama kali tampil)
  const wasMyTurn = useRef(myTurnToTake)
  useEffect(() => {
    if (myTurnToTake && !wasMyTurn.current) play('turn')
    wasMyTurn.current = myTurnToTake
  }, [myTurnToTake])

  // hitung mundur batas waktu aksi (hanya room online, hanya setelah fase awal)
  const needsAction = myTurnToTake || (canLay && gs.phase === 'lay')
  useEffect(() => {
    if (!turnSeconds || !needsAction) return setLeft(null)
    let s = turnSeconds
    setLeft(s)
    const id = window.setInterval(() => {
      s -= 1
      setLeft(Math.max(s, 0))
      if (s <= 0) window.clearInterval(id)
    }, 1000)
    return () => window.clearInterval(id)
  }, [turnSeconds, needsAction, gs])

  // sisi yang boleh diklik pemain (perisai bisa menutup salah satu)
  const clickable = useMemo(() => {
    if (!myTurnToTake) return new Set<number>()
    const t = legalTargets(gs)
    return new Set(allowedSides(gs).map((s) => (s === 'left' ? t.left : t.right)))
  }, [gs, myTurnToTake])

  const nbL = !me.out && !gs.over ? neighbor({ ...gs, turn: mySeat }, mySeat, 'left') : -1
  const nbR = !me.out && !gs.over ? neighbor({ ...gs, turn: mySeat }, mySeat, 'right') : -1

  const sideFor = (seat: number): Side => {
    const t = legalTargets(gs)
    return seat === t.left && allowedSides(gs).includes('left') ? 'left' : 'right'
  }

  const badge = (seat: number): string | null => {
    if (me.out || gs.over || gs.phase === 'start') return null
    if (seat === nbL && seat === nbR) return 'Kiri & kanan'
    if (seat === nbL) return 'Kiri'
    if (seat === nbR) return 'Kanan'
    return null
  }

  const pickCard = (card: Card) => {
    if (!canLay) return
    if (sel === null) return setSel(card.id)
    if (sel === card.id) return setSel(null)
    const first = me.hand.find((c) => c.id === sel)
    if (first && !isJoker(first) && !isJoker(card) && first.rank === card.rank) {
      setSel(null)
      onLay(first, card)
    } else {
      setShakeId(card.id)
      window.setTimeout(() => setShakeId(null), 400)
      setSel(card.id)
      play('error')
      setNote({ text: isJoker(card) || (first && isJoker(first)) ? 'Joker gak punya pasangan!' : 'Angkanya beda, itu bukan pasangan.', base: message })
    }
  }

  const myHand = useMemo(() => {
    const h = [...me.hand]
    return sorted ? h.sort((a, b) => (a.rank || 99) - (b.rank || 99)) : h
  }, [me.hand, sorted])

  const pairRanks = useMemo(() => {
    const count = new Map<number, number>()
    me.hand.forEach((c) => !isJoker(c) && count.set(c.rank, (count.get(c.rank) ?? 0) + 1))
    return new Set([...count].filter(([, k]) => k >= 2).map(([r]) => r))
  }, [me.hand])

  const rankOf = (seat: number) => gs.finishOrder.indexOf(seat) + 1
  const hasPair = findPair(me.hand) !== null

  let prompt: string
  if (hostGone) prompt = 'Host keluar, game berhenti.'
  else if (gs.over) prompt = 'Permainan selesai'
  else if (me.out) prompt = 'Kamu udah selamat! Nonton sampai selesai…'
  else if (gs.phase === 'start') {
    prompt = hasPair ? 'Cari pasangan di kartumu: ketuk 2 kartu yang angkanya sama buat naruh.' : 'Kartumu gak ada pasangan. Nunggu yang lain naruh kartu…'
  } else if (gs.phase === 'lay' && gs.turn === mySeat) {
    prompt = 'Kartu barumu cocok! Cari kartu yang sama, ketuk keduanya buat naruh.'
  } else if (myTurnToTake) {
    const names = [...clickable].map((s) => gs.players[s].name)
    prompt = names.length > 1 ? `Giliranmu: ketuk 1 kartu ${names[0]} atau ${names[1]}` : `Giliranmu: ketuk 1 kartu ${names[0]}`
  } else prompt = `Giliran ${gs.players[gs.turn].name}…`

  const highlightMe = myTurnToTake || (canLay && (gs.phase === 'lay' || hasPair))
  const lastPairs = gs.pairs.slice(-8)
  const shownMessage = note && note.base === message ? note.text : message

  const cnt = myHand.length
  const mid = (cnt - 1) / 2
  const fanStyle = (i: number): CSSProperties =>
    ({
      '--rot': `${(i - mid) * Math.min(4.2, 40 / Math.max(cnt, 1))}deg`,
      '--dy': `${Math.min((i - mid) ** 2 * 0.9, 22)}px`,
    }) as CSSProperties

  // lawan diurutkan mulai dari tetangga kiri
  const others = Array.from({ length: n - 1 }, (_, k) => (mySeat + 1 + k) % n)

  return (
    <div className="game">
      <header className="topbar glass">
        <button className="icon-btn" onClick={onExit} aria-label="Keluar" title="Keluar">
          ←
        </button>
        <span className="brand">
          Remi Joker
          <small>
            Ronde {round}
            {seru ? ' · Seru' : ''}
          </small>
        </span>
        <span className="tools">
          <button
            className="ghost"
            onClick={() => {
              setMuted(!muted)
              setMutedState(!muted)
            }}
            title={muted ? 'Nyalakan suara' : 'Matikan suara'}
            aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button className={['ghost', hint ? 'active' : ''].join(' ')} onClick={() => setHint(!hint)} title="Tandai kartu yang punya pasangan">
            💡 Bantuan
          </button>
          <button className={['ghost', sorted ? 'active' : ''].join(' ')} onClick={() => setSorted(!sorted)} title="Urutkan kartumu">
            ↕ Urut
          </button>
        </span>
        <span className="scores">
          {gs.players.map((p) => (
            <span key={p.name} className="chip" title="Cap Joker (makin sedikit makin bagus)">
              {p.avatar} {caps[p.name] ?? 0}🃏{seru ? ` ${stars[p.name] ?? 0}⭐` : ''}
            </span>
          ))}
        </span>
      </header>

      <section className="opponents">
        {others.map((i) => {
          const p = gs.players[i]
          const isTurn = gs.turn === i && !gs.over && gs.phase !== 'start'
          const canTake = clickable.has(i)
          const blocked = myTurnToTake && !canTake && (i === nbL || i === nbR)
          return (
            <div key={i} data-seat={i} className={['opp', isTurn ? 'turn' : '', p.out ? 'out' : '', canTake ? 'target' : '', blocked ? 'blocked' : ''].join(' ')}>
              <div className="who">
                <Avatar emoji={p.avatar} tone={toneOf(p, i)} size={54} active={isTurn} out={p.out} />
                <div className="meta">
                  <b>
                    {p.name}
                    {!p.isBot && ' 👤'}
                  </b>
                  <div className="row">
                    <span className="chip">{p.out ? `✅ Juara ${rankOf(i)}` : `${p.hand.length} kartu`}</span>
                    {seru && gs.stars[i] > 0 && <span className="chip gold">⭐ {gs.stars[i]}</span>}
                    {gs.shield?.seat === i && <span className="chip shield">🛡️ Perisai</span>}
                    {holder === i && <span className="chip warn">🃏 Pegang Joker!</span>}
                  </div>
                </div>
                {badge(i) && <em className="badge">{badge(i)}</em>}
              </div>
              {bubbles[i] && (
                <div className="bubble" key={bubbles[i].id}>
                  {bubbles[i].text}
                </div>
              )}
              <div className="fan">
                {p.hand.map((c, k) => (
                  <CardView key={c.id} faceDown small onClick={canTake ? () => onTake(sideFor(i), k) : undefined} title={canTake ? 'Ambil kartu ini' : undefined} />
                ))}
              </div>
            </div>
          )
        })}
      </section>

      <section className="felt">
        {seru && gs.goldRank !== null && <span className="gold-banner">✨ Angka Emas: {rankLabel(gs.goldRank)} · pasangannya dapat ⭐</span>}
        <span className="pairs-count">{gs.pairs.length} pasang di meja</span>
        <div className="pile">
          {lastPairs.map((pr) => (
            <div className={['pair', gs.goldRank !== null && pr.cards[0].rank === gs.goldRank ? 'golden' : ''].join(' ')} key={pr.cards[0].id + pr.cards[1].id}>
              <CardView card={pr.cards[0]} small />
              <CardView card={pr.cards[1]} small />
            </div>
          ))}
        </div>
        <p className="message" aria-live="polite">
          {shownMessage}
        </p>
      </section>

      <section className={['me', highlightMe ? 'turn' : '', me.out ? 'out' : ''].join(' ')} data-seat={mySeat}>
        <div className="me-head">
          <Avatar emoji={me.avatar} tone={toneOf(me, mySeat)} size={50} active={highlightMe} out={me.out} />
          <div className="prompt">{prompt}</div>
          {left !== null && <span className={['timer', left <= 8 ? 'low' : ''].join(' ')}>⏱ {left}</span>}
        </div>
        {(seru && gs.stars[mySeat] > 0) || gs.shield?.seat === mySeat || holder === mySeat ? (
          <div className="who" style={{ marginTop: 8 }}>
            <div className="row" style={{ display: 'flex', gap: 5 }}>
              {seru && gs.stars[mySeat] > 0 && <span className="chip gold">⭐ {gs.stars[mySeat]}</span>}
              {gs.shield?.seat === mySeat && <span className="chip shield">🛡️ Kartumu dilindungi</span>}
              {holder === mySeat && <span className="chip warn">🃏 Kamu pegang Joker!</span>}
            </div>
          </div>
        ) : null}
        <div className="fan mine">
          {myHand.map((c, i) => (
            <CardView
              key={c.id}
              card={c}
              style={fanStyle(i)}
              highlight={c.id === newId}
              selected={c.id === sel}
              shake={c.id === shakeId}
              gold={gs.goldRank !== null && !isJoker(c) && c.rank === gs.goldRank}
              hint={hint && canLay && !isJoker(c) && pairRanks.has(c.rank)}
              onClick={canLay ? () => pickCard(c) : undefined}
            />
          ))}
          {myHand.length === 0 && <span className="empty">Kartumu habis 🎉</span>}
        </div>
      </section>

      {banner && (
        <div className="banner" key={banner.id}>
          {banner.text}
          <small>{banner.sub}</small>
        </div>
      )}

      {hostGone && !gs.over && (
        <div className="overlay">
          <div className="result">
            <h2>Host keluar 😢</h2>
            <p style={{ margin: 0, textAlign: 'center' }}>Game berhenti karena host menutup room.</p>
            <button className="primary" onClick={onExit}>
              Kembali
            </button>
          </div>
        </div>
      )}

      {gs.over && (
        <div className="overlay">
          {gs.loser !== mySeat && <Confetti />}
          <div className="result">
            <h2>{gs.loser === mySeat ? '😭 Kamu pegang Joker!' : '🎉 Kamu selamat!'}</h2>
            <ol>
              {gs.finishOrder.map((seat, k) => {
                const p = gs.players[seat]
                const last = seat === gs.loser
                return (
                  <li key={seat} className={last ? 'loser' : ''}>
                    <span>{last ? '🃏' : ['🥇', '🥈', '🥉'][k]}</span>
                    <b>{seat === mySeat ? `${p.name} (kamu)` : p.name}</b>
                    <em>
                      {seru && gs.stars[seat] > 0 && <span>⭐ {gs.stars[seat]}</span>}
                      {last ? 'Si Joker' : `Juara ${k + 1}`}
                    </em>
                  </li>
                )
              })}
            </ol>
            <div className="actions">
              {isHost && onAgain ? (
                <button className="primary" onClick={onAgain}>
                  Main lagi
                </button>
              ) : (
                <p style={{ margin: 0, textAlign: 'center', opacity: 0.7 }}>{hostGone ? 'Host udah keluar.' : 'Nunggu host mulai ronde baru…'}</p>
              )}
              <button className="ghost dark" onClick={onExit}>
                {isHost ? 'Ubah pengaturan' : 'Keluar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
