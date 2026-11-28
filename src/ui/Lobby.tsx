import { useEffect, useState } from 'react'
import { HostMsg } from '../net/protocol'
import { GuestSession, HostSession } from '../net/session'
import { Avatar, HUMAN_TONE } from './Avatar'
import { Footer } from './Footer'
import { LEVELS, MODES } from './roster'

type LobbyMsg = Extract<HostMsg, { t: 'lobby' }>
export type UpdateMsg = Extract<HostMsg, { t: 'update' }>

const TONES = [HUMAN_TONE, '#a78bfa', '#22c3b8', '#a3d83a']

function PlayerList({ players, you }: { players: { name: string; avatar: string }[]; you: number }) {
  return (
    <ul className="roster">
      {players.map((p, i) => (
        <li key={i}>
          <Avatar emoji={p.avatar} tone={TONES[i % 4]} size={40} />
          <b>{p.name}</b>
          {i === 0 && <span className="chip gold">Host</span>}
          {i === you && <span className="chip">Kamu</span>}
        </li>
      ))}
    </ul>
  )
}

export function HostLobby({ session, onStart, onCancel }: { session: HostSession; onStart: () => void; onCancel: () => void }) {
  const [, force] = useState(0)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  useEffect(() => session.onLobbyChange(() => force((n) => n + 1)), [session])

  const players = session.players
  const meta = session.meta
  const count = Math.max(meta.count, players.length, 2)
  const link = `${window.location.origin}${window.location.pathname}?room=${session.code}`

  const copy = async (what: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'code' ? session.code : link)
      setCopied(what)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      /* clipboard bisa diblokir; kodenya tetap kelihatan di layar */
    }
  }

  return (
    <div className="setup">
      <div className="setup-wrap">
        <div className="setup-card glass">
          <div className="room-head">
            <span>Kode room</span>
            <div className="room-code" aria-label={`Kode room ${session.code.split('').join(' ')}`}>
              {session.code}
            </div>
            <div className="seg">
              <button onClick={() => void copy('code')}>{copied === 'code' ? '✓ Tersalin' : 'Salin kode'}</button>
              <button onClick={() => void copy('link')}>{copied === 'link' ? '✓ Tersalin' : 'Salin link'}</button>
            </div>
            <small>Kasih kode atau link ini ke temanmu. Maksimal 4 pemain, sisanya diisi bot.</small>
          </div>

          <div className="field">
            <span>Pemain ({players.length}/4)</span>
            <PlayerList players={players} you={0} />
          </div>

          <div className="field">
            <span>Total kursi</span>
            <div className="seg">
              {[2, 3, 4].map((n) => (
                <button key={n} disabled={n < players.length} className={count === n ? 'on' : ''} onClick={() => session.updateMeta({ count: n })}>
                  {n}
                </button>
              ))}
            </div>
            <small>Kursi yang kosong diisi bot.</small>
          </div>

          <div className="field">
            <span>Mode</span>
            <div className="seg">
              {MODES.map((m) => (
                <button key={m.id} className={meta.mode === m.id ? 'on' : ''} onClick={() => session.updateMeta({ mode: m.id })}>
                  {m.label}
                </button>
              ))}
            </div>
            <small>{MODES.find((m) => m.id === meta.mode)!.hint}</small>
          </div>

          <div className="field">
            <span>Level bot</span>
            <div className="seg">
              {LEVELS.map((l) => (
                <button key={l.id} className={meta.level === l.id ? 'on' : ''} onClick={() => session.updateMeta({ level: l.id })}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <button className="primary" onClick={onStart}>
            {players.length > 1 ? 'Mulai main' : 'Mulai (nunggu teman dulu?)'}
          </button>
          <button className="ghost" onClick={onCancel}>
            Batal, tutup room
          </button>
        </div>
        <Footer />
      </div>
    </div>
  )
}

export function GuestLobby({
  session,
  onGame,
  onLeave,
}: {
  session: GuestSession
  onGame: (first: UpdateMsg) => void
  onLeave: (reason?: string) => void
}) {
  const [lobby, setLobby] = useState<LobbyMsg | null>(null)

  useEffect(() => {
    const offMsg = session.onMessage((m) => {
      if (m.t === 'lobby') setLobby(m)
      else if (m.t === 'reject') onLeave(m.reason)
      else if (m.t === 'closed') onLeave('Host menutup room.')
      else if (m.t === 'update') onGame(m)
    })
    const offClose = session.onClose(() => onLeave('Koneksi ke host terputus.'))
    return () => {
      offMsg()
      offClose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session])

  return (
    <div className="setup">
      <div className="setup-wrap">
        <div className="setup-card glass">
          <div className="room-head">
            <span>Kamu di dalam room</span>
            {lobby ? <small>Nunggu host mulai…</small> : <small>Nyambung ke host…</small>}
          </div>
          {lobby && (
            <>
              <div className="field">
                <span>Pemain ({lobby.players.length}/4)</span>
                <PlayerList players={lobby.players} you={lobby.you} />
              </div>
              <div className="field">
                <small>
                  Mode <b>{MODES.find((m) => m.id === lobby.mode)!.label}</b> · {lobby.count} kursi · bot level <b>{LEVELS.find((l) => l.id === lobby.level)!.label}</b>
                </small>
              </div>
            </>
          )}
          <button className="ghost" onClick={() => onLeave()}>
            Keluar dari room
          </button>
        </div>
        <Footer />
      </div>
    </div>
  )
}
