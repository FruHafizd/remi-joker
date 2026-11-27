import Peer, { DataConnection } from 'peerjs'
import { GuestMsg, HostMsg, LobbyPlayer, LobbySettings, makeRoomCode, normalizeCode, peerIdFor } from './protocol'

/** Pesan galat dari PeerJS jadi kalimat yang dimengerti pemain. */
function explain(err: { type?: string; message?: string }): string {
  switch (err.type) {
    case 'peer-unavailable':
      return 'Room tidak ditemukan. Cek lagi kodenya, atau minta host buat room baru.'
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Gak bisa nyambung ke server perantara. Cek internetmu terus coba lagi.'
    case 'browser-incompatible':
      return 'Browser ini belum mendukung main online.'
    default:
      return err.message || 'Koneksi gagal.'
  }
}

export const MAX_GUESTS = 3
const CONNECT_TIMEOUT_MS = 12000

interface Slot {
  seat: number
  name: string
  avatar: string
  conn: DataConnection
}

export interface HostMeta extends LobbySettings, LobbyPlayer {}

/** Sisi host: menyimpan koneksi semua tamu dan menjadi satu-satunya pemegang state game. */
export class HostSession {
  private slots: Slot[] = []
  private dataHandlers = new Set<(seat: number, msg: GuestMsg) => void>()
  private leaveHandlers = new Set<(seat: number, name: string) => void>()
  private lobbyHandlers = new Set<() => void>()
  private destroyed = false
  started = false
  meta: HostMeta = { name: 'Host', avatar: '🙂', mode: 'klasik', level: 'medium', count: 4 }

  private constructor(
    readonly code: string,
    private peer: Peer,
  ) {
    peer.on('connection', (conn) => this.accept(conn))
  }

  /** Buat room baru; kalau kode kebetulan sudah dipakai, coba kode lain. */
  static async create(): Promise<HostSession> {
    let lastErr = 'Gak bisa bikin room.'
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeRoomCode()
      const peer = new Peer(peerIdFor(code))
      const result = await new Promise<{ ok: true } | { ok: false; type?: string; message: string }>((resolve) => {
        const timer = window.setTimeout(() => resolve({ ok: false, type: 'network', message: explain({ type: 'network' }) }), CONNECT_TIMEOUT_MS)
        peer.on('open', () => {
          window.clearTimeout(timer)
          resolve({ ok: true })
        })
        peer.on('error', (e) => {
          window.clearTimeout(timer)
          resolve({ ok: false, type: e.type, message: explain(e) })
        })
      })
      if (result.ok) return new HostSession(code, peer)
      peer.destroy()
      lastErr = result.message
      if (result.type !== 'unavailable-id') break
    }
    throw new Error(lastErr)
  }

  private accept(conn: DataConnection) {
    conn.on('data', (raw) => {
      const msg = raw as GuestMsg
      if (msg.t === 'hello') return this.join(conn, msg.name, msg.avatar)
      const slot = this.slots.find((s) => s.conn === conn)
      if (slot) this.dataHandlers.forEach((h) => h(slot.seat, msg))
    })
    conn.on('close', () => this.leave(conn))
    conn.on('error', () => this.leave(conn))
  }

  private join(conn: DataConnection, name: string, avatar: string) {
    if (this.slots.some((s) => s.conn === conn)) return
    if (this.started) return void this.reply(conn, { t: 'reject', reason: 'Game-nya udah mulai.' })
    if (this.slots.length >= MAX_GUESTS) return void this.reply(conn, { t: 'reject', reason: 'Room-nya penuh (maksimal 4 pemain).' })
    this.slots.push({ seat: this.slots.length + 1, name: name.trim().slice(0, 14) || 'Tamu', avatar, conn })
    this.pushLobby()
  }

  private leave(conn: DataConnection) {
    const i = this.slots.findIndex((s) => s.conn === conn)
    if (i < 0) return
    const [gone] = this.slots.splice(i, 1)
    if (this.started) {
      // game sudah jalan: kursi tetap ada, host yang mengurus (diganti bot)
      this.leaveHandlers.forEach((h) => h(gone.seat, gone.name))
    } else {
      this.slots.forEach((s, k) => (s.seat = k + 1)) // rapatkan nomor kursi
      this.pushLobby()
    }
  }

  private reply(conn: DataConnection, msg: HostMsg) {
    if (conn.open) conn.send(msg)
  }

  /* ---------- lobi ---------- */

  get guests(): LobbyPlayer[] {
    return this.slots.map((s) => ({ name: s.name, avatar: s.avatar }))
  }

  get players(): LobbyPlayer[] {
    return [{ name: this.meta.name, avatar: this.meta.avatar }, ...this.guests]
  }

  updateMeta(patch: Partial<HostMeta>) {
    this.meta = { ...this.meta, ...patch }
    this.pushLobby()
  }

  private pushLobby() {
    const { mode, level, count } = this.meta
    const players = this.players
    this.slots.forEach((s) => this.reply(s.conn, { t: 'lobby', players, you: s.seat, mode, level, count }))
    this.lobbyHandlers.forEach((h) => h())
  }

  onLobbyChange(cb: () => void) {
    this.lobbyHandlers.add(cb)
    return () => void this.lobbyHandlers.delete(cb)
  }

  /* ---------- selama game ---------- */

  start() {
    this.started = true
  }

  send(seat: number, msg: HostMsg) {
    const slot = this.slots.find((s) => s.seat === seat)
    if (slot) this.reply(slot.conn, msg)
  }

  broadcast(msg: HostMsg) {
    this.slots.forEach((s) => this.reply(s.conn, msg))
  }

  /** Kursi yang sedang diisi tamu yang masih tersambung. */
  get guestSeats(): number[] {
    return this.slots.map((s) => s.seat)
  }

  onGuestMessage(cb: (seat: number, msg: GuestMsg) => void) {
    this.dataHandlers.add(cb)
    return () => void this.dataHandlers.delete(cb)
  }

  onGuestLeave(cb: (seat: number, name: string) => void) {
    this.leaveHandlers.add(cb)
    return () => void this.leaveHandlers.delete(cb)
  }

  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.broadcast({ t: 'closed' })
    window.setTimeout(() => this.peer.destroy(), 150)
  }
}

/** Sisi tamu: hanya menerima tampilan dari host dan mengirim niat bermain. */
export class GuestSession {
  private handlers = new Set<(m: HostMsg) => void>()
  private closeHandlers = new Set<() => void>()
  private closed = false
  /** pesan yang datang saat belum ada yang mendengarkan (misalnya waktu pindah layar) ditahan dulu */
  private backlog: HostMsg[] = []

  private constructor(
    private peer: Peer,
    private conn: DataConnection,
  ) {
    conn.on('data', (raw) => {
      const msg = raw as HostMsg
      if (this.handlers.size === 0) this.backlog.push(msg)
      else this.handlers.forEach((h) => h(msg))
    })
    const onClose = () => {
      if (this.closed) return
      this.closed = true
      this.closeHandlers.forEach((h) => h())
    }
    conn.on('close', onClose)
    conn.on('error', onClose)
    peer.on('disconnected', () => {
      /* tidak masalah: koneksi data ke host tetap jalan */
    })
  }

  static connect(code: string, name: string, avatar: string): Promise<GuestSession> {
    const clean = normalizeCode(code)
    return new Promise((resolve, reject) => {
      const peer = new Peer()
      let done = false
      const fail = (message: string) => {
        if (done) return
        done = true
        window.clearTimeout(timer)
        peer.destroy()
        reject(new Error(message))
      }
      const timer = window.setTimeout(() => fail('Kelamaan nyambungnya. Cek kodenya dan internetmu, terus coba lagi.'), CONNECT_TIMEOUT_MS)
      peer.on('error', (e) => fail(explain(e)))
      peer.on('open', () => {
        const conn = peer.connect(peerIdFor(clean), { reliable: true, serialization: 'json' })
        conn.on('open', () => {
          if (done) return
          done = true
          window.clearTimeout(timer)
          const session = new GuestSession(peer, conn)
          conn.send({ t: 'hello', name, avatar } satisfies GuestMsg)
          resolve(session)
        })
        conn.on('error', () => fail('Koneksi ke host gagal.'))
      })
    })
  }

  send(msg: GuestMsg) {
    if (this.conn.open) this.conn.send(msg)
  }

  onMessage(cb: (m: HostMsg) => void) {
    this.handlers.add(cb)
    const waiting = this.backlog.splice(0)
    waiting.forEach((m) => cb(m))
    return () => void this.handlers.delete(cb)
  }

  onClose(cb: () => void) {
    this.closeHandlers.add(cb)
    if (this.closed) cb()
    return () => void this.closeHandlers.delete(cb)
  }

  destroy() {
    this.closed = true
    this.conn.close()
    this.peer.destroy()
  }
}
