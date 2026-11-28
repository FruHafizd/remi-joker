import { useEffect, useState } from 'react'
import { Card } from '../engine/cards'
import { BotLevel, Mode, PlayerConfig } from '../engine/game'
import { normalizeCode } from '../net/protocol'
import { GuestSession, HostSession } from '../net/session'
import { Avatar, HUMAN_TONE } from './Avatar'
import { CardView } from './CardView'
import { Footer } from './Footer'
import { GuestGame } from './GuestGame'
import { HostGame } from './HostGame'
import { GuestLobby, HostLobby, UpdateMsg } from './Lobby'
import { AVATARS, BOTS, LEVELS, MODES, uniqueNames } from './roster'

export interface Settings {
  name: string
  avatar: string
  count: number
  level: BotLevel
  mode: Mode
}

const HERO: Card[] = [
  { id: '1S', rank: 1, suit: 'S' },
  { id: 'JK', rank: 0, suit: null },
  { id: '13H', rank: 13, suit: 'H' },
]

type Screen =
  | { k: 'menu' }
  | { k: 'solo'; configs: PlayerConfig[] }
  | { k: 'host-lobby'; session: HostSession }
  | { k: 'host-game'; session: HostSession; configs: PlayerConfig[] }
  | { k: 'guest-lobby'; session: GuestSession }
  | { k: 'guest-game'; session: GuestSession; first: UpdateMsg }

const DEFAULTS: Settings = { name: '', avatar: '🙂', count: 4, level: 'medium', mode: 'klasik' }
const STORAGE_KEY = 'remijoker:settings'

/** Pengaturan terakhir diingat di perangkat ini (tidak dikirim ke mana pun); nilai yang rusak diabaikan. */
function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>
    return {
      name: typeof raw.name === 'string' ? raw.name.slice(0, 14) : DEFAULTS.name,
      avatar: AVATARS.includes(raw.avatar ?? '') ? raw.avatar! : DEFAULTS.avatar,
      count: raw.count === 2 || raw.count === 3 || raw.count === 4 ? raw.count : DEFAULTS.count,
      level: LEVELS.some((l) => l.id === raw.level) ? raw.level! : DEFAULTS.level,
      mode: MODES.some((m) => m.id === raw.mode) ? raw.mode! : DEFAULTS.mode,
    }
  } catch {
    return DEFAULTS
  }
}

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      /* penyimpanan bisa diblokir; abaikan */
    }
  }, [settings])
  const [screen, setScreen] = useState<Screen>({ k: 'menu' })
  const [round, setRound] = useState(1)
  const [caps, setCaps] = useState<Record<string, number>>({})
  const [stars, setStars] = useState<Record<string, number>>({})
  const [roomInput, setRoomInput] = useState(() => normalizeCode(new URLSearchParams(window.location.search).get('room') ?? ''))
  const [online, setOnline] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null })

  const name = settings.name.trim()

  const resetScores = () => {
    setRound(1)
    setCaps({})
    setStars({})
  }

  const backToMenu = (error?: string) => {
    resetScores()
    setScreen({ k: 'menu' })
    setOnline({ busy: false, error: error ?? null })
  }

  const botConfigs = (n: number): PlayerConfig[] => BOTS.slice(0, n).map((b) => ({ ...b, isBot: true, level: settings.level }))

  // ---------- main solo ----------
  const startSolo = () => {
    resetScores()
    setScreen({
      k: 'solo',
      configs: [{ name: name || 'Kamu', avatar: settings.avatar, isBot: false }, ...botConfigs(settings.count - 1)],
    })
  }

  // ---------- online ----------
  const createRoom = async () => {
    setOnline({ busy: true, error: null })
    try {
      const session = await HostSession.create()
      session.updateMeta({ name: name || 'Host', avatar: settings.avatar, mode: settings.mode, level: settings.level, count: settings.count })
      resetScores()
      setOnline({ busy: false, error: null })
      setScreen({ k: 'host-lobby', session })
    } catch (e) {
      setOnline({ busy: false, error: (e as Error).message })
    }
  }

  const joinRoom = async () => {
    const code = normalizeCode(roomInput)
    if (code.length < 5) return setOnline({ busy: false, error: 'Kodenya 5 karakter, cek lagi ya.' })
    setOnline({ busy: true, error: null })
    try {
      const session = await GuestSession.connect(code, name || 'Tamu', settings.avatar)
      resetScores()
      setOnline({ busy: false, error: null })
      setScreen({ k: 'guest-lobby', session })
    } catch (e) {
      setOnline({ busy: false, error: (e as Error).message })
    }
  }

  const startOnline = (session: HostSession) => {
    const humans = session.players
    const seats = Math.min(4, Math.max(session.meta.count, humans.length))
    const names = uniqueNames([...humans.map((p) => p.name), ...BOTS.slice(0, seats - humans.length).map((b) => b.name)])
    const configs: PlayerConfig[] = [
      ...humans.map((p, i) => ({ name: names[i], avatar: p.avatar, isBot: false })),
      ...BOTS.slice(0, seats - humans.length).map((b, i) => ({ ...b, name: names[humans.length + i], isBot: true, level: session.meta.level })),
    ]
    session.start()
    resetScores()
    setScreen({ k: 'host-game', session, configs })
  }

  const finished = (loserName: string, earned: Record<string, number>) => {
    setCaps((c) => ({ ...c, [loserName]: (c[loserName] ?? 0) + 1 }))
    setStars((s) => {
      const next = { ...s }
      for (const [n, v] of Object.entries(earned)) next[n] = (next[n] ?? 0) + v
      return next
    })
  }

  // ---------- layar ----------
  if (screen.k === 'solo') {
    return (
      <HostGame
        key={round}
        configs={screen.configs}
        mode={settings.mode}
        round={round}
        caps={caps}
        stars={stars}
        botLevel={settings.level}
        onFinished={finished}
        onAgain={() => setRound((r) => r + 1)}
        onExit={() => backToMenu()}
      />
    )
  }

  if (screen.k === 'host-lobby') {
    const { session } = screen
    return (
      <HostLobby
        session={session}
        onStart={() => startOnline(session)}
        onCancel={() => {
          session.destroy()
          backToMenu()
        }}
      />
    )
  }

  if (screen.k === 'host-game') {
    const { session } = screen
    return (
      <HostGame
        key={round}
        configs={screen.configs}
        mode={session.meta.mode}
        round={round}
        caps={caps}
        stars={stars}
        hub={session}
        botLevel={session.meta.level}
        onFinished={finished}
        onAgain={() => setRound((r) => r + 1)}
        onExit={() => {
          session.destroy()
          backToMenu()
        }}
      />
    )
  }

  if (screen.k === 'guest-lobby') {
    const { session } = screen
    return (
      <GuestLobby
        session={session}
        onGame={(first) => setScreen({ k: 'guest-game', session, first })}
        onLeave={(reason) => {
          session.destroy()
          backToMenu(reason)
        }}
      />
    )
  }

  if (screen.k === 'guest-game') {
    const { session } = screen
    return (
      <GuestGame
        session={session}
        first={screen.first}
        onExit={() => {
          session.destroy()
          backToMenu()
        }}
      />
    )
  }

  return (
    <div className="setup">
      <div className="setup-wrap">
        <div className="hero">
          <div className="hero-cards">
            {HERO.map((c) => (
              <CardView key={c.id} card={c} />
            ))}
          </div>
          <h1>Remi Joker</h1>
          <p className="tagline">Curi kartu tetanggamu, cari pasangannya, dan jangan sampai kamu yang kebagian Joker!</p>
        </div>

        <div className="setup-card glass">
          <label className="field">
            <span>Nama kamu</span>
            <input value={settings.name} maxLength={14} placeholder="Kamu" onChange={(e) => setSettings({ ...settings, name: e.target.value })} />
          </label>

          <div className="field">
            <span>Avatar</span>
            <div className="avatars">
              {AVATARS.map((a) => (
                <button key={a} className={settings.avatar === a ? 'on' : ''} onClick={() => setSettings({ ...settings, avatar: a })} aria-label={`Avatar ${a}`}>
                  <Avatar emoji={a} tone={HUMAN_TONE} size={42} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>Jumlah pemain</span>
            <div className="seg">
              {[2, 3, 4].map((n) => (
                <button key={n} className={settings.count === n ? 'on' : ''} onClick={() => setSettings({ ...settings, count: n })}>
                  {n}
                </button>
              ))}
            </div>
            <small>Kursi sisanya diisi bot.</small>
          </div>

          <div className="field">
            <span>Mode</span>
            <div className="seg">
              {MODES.map((m) => (
                <button key={m.id} className={settings.mode === m.id ? 'on' : ''} onClick={() => setSettings({ ...settings, mode: m.id })}>
                  {m.label}
                </button>
              ))}
            </div>
            <small>{MODES.find((m) => m.id === settings.mode)!.hint}</small>
          </div>

          <div className="field">
            <span>Level bot</span>
            <div className="seg">
              {LEVELS.map((l) => (
                <button key={l.id} className={settings.level === l.id ? 'on' : ''} onClick={() => setSettings({ ...settings, level: l.id })}>
                  {l.label}
                </button>
              ))}
            </div>
            <small>{LEVELS.find((l) => l.id === settings.level)!.hint}</small>
          </div>

          <button className="primary" onClick={startSolo} disabled={online.busy}>
            Main lawan bot
          </button>

          <div className="divider">
            <span>atau main bareng teman</span>
          </div>

          <button className="ghost wide" onClick={() => void createRoom()} disabled={online.busy}>
            {online.busy ? 'Nyambung…' : '🎉 Buat room'}
          </button>

          <div className="join">
            <input
              value={roomInput}
              maxLength={5}
              placeholder="KODE"
              autoCapitalize="characters"
              aria-label="Kode room"
              onChange={(e) => setRoomInput(normalizeCode(e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && void joinRoom()}
            />
            <button className="ghost" onClick={() => void joinRoom()} disabled={online.busy || roomInput.length < 5}>
              Gabung
            </button>
          </div>
          {online.error && <p className="error">{online.error}</p>}

          <details className="rules">
            <summary>Cara main</summary>
            <ol>
              <li>Semua kartu dibagi habis. Cuma ada 1 Joker.</li>
              <li>Di awal, cari sendiri 2 kartu yang angkanya sama (simbol dan warna bebas), lalu ketuk keduanya buat naruh ke meja.</li>
              <li>Bergiliran, ambil 1 kartu tertutup dari tetangga kiri atau kanan. Kalau cocok sama salah satu kartumu, kamu wajib nyari dan naruh pasangannya.</li>
              <li>Yang kartunya habis selamat dan keluar dari putaran.</li>
              <li>Yang terakhir megang Joker kalah. Hati-hati, botnya suka nyinyir.</li>
              <li>Mode Seru: pasangan Angka Emas ngasih ⭐. Ada juga event acak, Perisai (kartu seseorang gak bisa diambil) dan Joker Terbongkar.</li>
              <li>Main bareng teman: satu orang buat room, yang lain gabung pakai kode 5 huruf. Host yang menjalankan game, jadi kalau host keluar game berhenti.</li>
            </ol>
          </details>
        </div>
        <Footer />
      </div>
    </div>
  )
}
