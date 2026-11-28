/**
 * Efek suara yang disintesis langsung dengan Web Audio (tanpa berkas audio, jadi tidak menambah ukuran download).
 *
 * Supaya tidak terdengar seperti "bip" murahan:
 * - suara kartu dibuat dari noise yang difilter (geseran, tepukan di kain meja) ditambah ketukan rendah,
 * - denting memakai lonceng/marimba dengan nada tambahan yang tidak harmonis,
 * - semua lewat gema ruangan kecil dan kompresor supaya terdengar menyatu dan tidak pecah,
 * - tiap kali diputar ada variasi nada kecil agar tidak terasa berulang.
 */
export type Sfx = 'lay' | 'pair' | 'take' | 'joker' | 'gold' | 'turn' | 'win' | 'lose' | 'event' | 'error'

export const SFX_NAMES: Sfx[] = ['lay', 'pair', 'take', 'joker', 'gold', 'turn', 'win', 'lose', 'event', 'error']

const KEY = 'remijoker:muted'
let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  /* localStorage bisa diblokir; abaikan */
}

export const isMuted = () => muted

export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(KEY, m ? '1' : '0')
  } catch {
    /* abaikan */
  }
}

/* ---------- perangkat bersama per AudioContext ---------- */

interface Rig {
  /** jalur kering menuju kompresor */
  master: GainNode
  /** jalur ke gema */
  reverb: GainNode
  noise: AudioBuffer
}

const rigs = new WeakMap<BaseAudioContext, Rig>()

function rigFor(c: BaseAudioContext): Rig {
  const cached = rigs.get(c)
  if (cached) return cached

  const comp = c.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.knee.value = 18
  comp.ratio.value = 4
  comp.attack.value = 0.003
  comp.release.value = 0.18
  // penguat setelah kompresor: puncak yang dijinakkan kompresor tidak membuat suara jadi kecil
  const makeup = c.createGain()
  makeup.gain.value = 1.5
  // pembatas puncak di ujung rantai: suara yang bertumpuk tidak akan pecah
  const limiter = c.createDynamicsCompressor()
  limiter.threshold.value = -4
  limiter.knee.value = 0
  limiter.ratio.value = 20
  limiter.attack.value = 0.001
  limiter.release.value = 0.06
  const master = c.createGain()
  master.gain.value = 0.9
  master.connect(comp).connect(makeup).connect(limiter).connect(c.destination)

  // gema ruangan kecil: noise yang meredup cepat, lalu dihaluskan supaya hangat
  const len = Math.floor(c.sampleRate * 1.3)
  const ir = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)
  }
  const conv = c.createConvolver()
  conv.buffer = ir
  const warm = c.createBiquadFilter()
  warm.type = 'lowpass'
  warm.frequency.value = 4200
  const wet = c.createGain()
  wet.gain.value = 0.55
  const reverb = c.createGain()
  reverb.connect(conv).connect(warm).connect(wet).connect(master)

  const noiseLen = c.sampleRate
  const noise = c.createBuffer(1, noiseLen, c.sampleRate)
  const nd = noise.getChannelData(0)
  for (let i = 0; i < noiseLen; i++) nd[i] = Math.random() * 2 - 1

  const rig = { master, reverb, noise }
  rigs.set(c, rig)
  return rig
}

/** Sambungkan node ke keluaran; `wet` = seberapa banyak masuk ke gema. */
function route(c: BaseAudioContext, node: AudioNode, wet: number) {
  const r = rigFor(c)
  node.connect(r.master)
  if (wet > 0) {
    const send = c.createGain()
    send.gain.value = wet
    node.connect(send).connect(r.reverb)
  }
}

/** Selubung volume: naik cepat, lalu meluruh eksponensial. */
function envelope(g: AudioParam, at: number, attack: number, peak: number, decay: number) {
  g.setValueAtTime(0.0001, at)
  g.linearRampToValueAtTime(peak, at + attack)
  g.exponentialRampToValueAtTime(0.0001, at + attack + decay)
}

const vary = (amount = 0.05) => 1 + (Math.random() - 0.5) * amount * 2

/* ---------- bahan dasar suara ---------- */

interface NoiseOpts {
  type: BiquadFilterType
  from: number
  to?: number
  q?: number
  gain: number
  attack?: number
  decay: number
  wet?: number
}

/** Semburan noise yang difilter: dasar suara geseran dan tepukan kartu. */
function noiseBurst(c: BaseAudioContext, at: number, o: NoiseOpts) {
  const src = c.createBufferSource()
  src.buffer = rigFor(c).noise
  src.loop = true
  const f = c.createBiquadFilter()
  f.type = o.type
  f.Q.value = o.q ?? 0.8
  f.frequency.setValueAtTime(o.from, at)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + (o.attack ?? 0.005) + o.decay)
  const g = c.createGain()
  envelope(g.gain, at, o.attack ?? 0.005, o.gain, o.decay)
  src.connect(f).connect(g)
  route(c, g, o.wet ?? 0)
  src.start(at, Math.random() * 0.5)
  src.stop(at + (o.attack ?? 0.005) + o.decay + 0.05)
}

/** Ketukan rendah, seperti kartu menimpa kain meja. */
function thump(c: BaseAudioContext, at: number, from: number, to: number, dur: number, gain: number, wet = 0.05) {
  const o = c.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + dur)
  const g = c.createGain()
  envelope(g.gain, at, 0.004, gain, dur)
  o.connect(g)
  route(c, g, wet)
  o.start(at)
  o.stop(at + dur + 0.03)
}

/** Lonceng/marimba: nada dasar plus nada tambahan yang tidak harmonis, yang tinggi meluruh lebih cepat. */
function bell(c: BaseAudioContext, freq: number, at: number, gain: number, decay = 0.7, wet = 0.35) {
  const partials: [number, number, number][] = [
    [1, 1, 1],
    [2.756, 0.34, 0.55],
    [5.404, 0.14, 0.3],
    [8.933, 0.05, 0.18],
  ]
  for (const [ratio, amp, dec] of partials) {
    const f = freq * ratio
    if (f > 12000) continue
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    const g = c.createGain()
    envelope(g.gain, at, 0.003, gain * amp, decay * dec)
    o.connect(g)
    route(c, g, wet)
    o.start(at)
    o.stop(at + decay * dec + 0.05)
  }
}

/** Nada "wah" ala trombon: gigi gergaji lewat filter yang bergoyang, dengan vibrato halus. */
function wah(c: BaseAudioContext, from: number, to: number, at: number, dur: number, gain: number) {
  const o = c.createOscillator()
  o.type = 'sawtooth'
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + dur)
  const vib = c.createOscillator()
  vib.frequency.value = 5.5
  const vibDepth = c.createGain()
  vibDepth.gain.value = from * 0.012
  vib.connect(vibDepth).connect(o.frequency)

  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 5
  f.frequency.setValueAtTime(280, at)
  f.frequency.exponentialRampToValueAtTime(1100, at + dur * 0.35)
  f.frequency.exponentialRampToValueAtTime(380, at + dur)

  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.linearRampToValueAtTime(gain, at + 0.04)
  g.gain.setValueAtTime(gain, at + dur * 0.7)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)

  o.connect(f).connect(g)
  route(c, g, 0.12)
  o.start(at)
  vib.start(at)
  o.stop(at + dur + 0.05)
  vib.stop(at + dur + 0.05)
}

/* ---------- daftar suara ---------- */

/** Jadwalkan satu suara mulai dari waktu `t` pada context mana pun (real-time maupun offline). */
export function schedule(c: BaseAudioContext, name: Sfx, t: number) {
  switch (name) {
    case 'take': {
      // kartu ditarik dari tangan lawan: geseran cepat, lalu ketukan kecil di ujung jari
      noiseBurst(c, t, { type: 'bandpass', from: 650 * vary(), to: 2800 * vary(), q: 0.9, gain: 0.62, attack: 0.012, decay: 0.15, wet: 0.08 })
      noiseBurst(c, t + 0.15, { type: 'highpass', from: 2400, gain: 0.3, decay: 0.035 })
      thump(c, t + 0.15, 210 * vary(), 120, 0.05, 0.2)
      break
    }
    case 'lay': {
      // kartu ditaruh ke kain meja: ketukan rendah + tepukan lembut
      thump(c, t, 155 * vary(), 62, 0.1, 0.9)
      noiseBurst(c, t, { type: 'lowpass', from: 2400 * vary(), q: 0.6, gain: 0.55, decay: 0.06, wet: 0.06 })
      noiseBurst(c, t + 0.004, { type: 'highpass', from: 3500, gain: 0.1, decay: 0.025 })
      break
    }
    case 'pair': {
      // pasangan milikmu: tepukan kartu + denting manis (nada ke-5)
      schedule(c, 'lay', t)
      const base = 784 * vary(0.02)
      bell(c, base, t + 0.03, 0.2, 0.8, 0.4)
      bell(c, base * 1.5, t + 0.11, 0.15, 0.9, 0.4)
      break
    }
    case 'gold': {
      // Angka Emas: tangga nada naik berkilau
      ;[1047, 1319, 1568, 2093].forEach((f, i) => bell(c, f, t + i * 0.075, 0.17, 1.1, 0.5))
      noiseBurst(c, t + 0.1, { type: 'highpass', from: 6500, gain: 0.05, attack: 0.15, decay: 0.55, wet: 0.3 })
      break
    }
    case 'turn': {
      // giliranmu: dua petikan marimba lembut
      bell(c, 659 * vary(0.02), t, 0.16, 0.45, 0.2)
      bell(c, 988 * vary(0.02), t + 0.11, 0.17, 0.6, 0.25)
      break
    }
    case 'joker': {
      // Joker nyasar: "womp womp"
      wah(c, 247, 233, t, 0.3, 0.2)
      wah(c, 220, 175, t + 0.33, 0.62, 0.22)
      thump(c, t + 0.33, 90, 55, 0.4, 0.2, 0.1)
      break
    }
    case 'win': {
      // selamat: arpeggio ceria, ditutup akor panjang
      ;[523, 659, 784, 1047, 1319].forEach((f, i) => bell(c, f, t + i * 0.095, 0.16, 0.7, 0.4))
      ;[523, 784, 1319].forEach((f) => bell(c, f, t + 0.55, 0.12, 1.5, 0.5))
      break
    }
    case 'lose': {
      // pegang Joker: trombon sedih turun
      wah(c, 392, 370, t, 0.32, 0.18)
      wah(c, 349, 330, t + 0.36, 0.32, 0.18)
      wah(c, 311, 294, t + 0.72, 0.32, 0.18)
      wah(c, 277, 185, t + 1.08, 0.85, 0.2)
      break
    }
    case 'event': {
      // event acak: desiran naik lalu denting
      noiseBurst(c, t, { type: 'bandpass', from: 350, to: 3800, q: 1.4, gain: 0.3, attack: 0.4, decay: 0.12, wet: 0.2 })
      bell(c, 880, t + 0.5, 0.2, 1, 0.45)
      bell(c, 1319, t + 0.56, 0.16, 1.1, 0.45)
      break
    }
    case 'error': {
      // salah pasangan: dua ketukan kayu yang lembut, tidak mengagetkan
      for (const dt of [0, 0.1]) {
        thump(c, t + dt, 280 * vary(0.03), 190, 0.07, 0.45, 0.03)
        noiseBurst(c, t + dt, { type: 'lowpass', from: 1700, gain: 0.18, decay: 0.03 })
      }
      break
    }
  }
}

/* ---------- pemutar ---------- */

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function play(name: Sfx) {
  if (muted) return
  const c = audio()
  if (!c) return
  schedule(c, name, c.currentTime + 0.01)
}

/** Render satu suara tanpa memutarnya (untuk pengukuran/diagnosa). */
export async function renderSfx(name: Sfx, seconds = 2.6, sampleRate = 44100): Promise<AudioBuffer> {
  const c = new OfflineAudioContext(2, Math.floor(seconds * sampleRate), sampleRate)
  schedule(c, name, 0.01)
  return c.startRendering()
}
