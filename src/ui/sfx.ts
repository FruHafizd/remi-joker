/**
 * Efek suara sederhana yang dibuat langsung dengan Web Audio (tanpa berkas audio),
 * jadi tidak menambah ukuran download. Status bisu disimpan di perangkat.
 */
export type Sfx = 'lay' | 'pair' | 'take' | 'joker' | 'gold' | 'turn' | 'win' | 'lose' | 'event' | 'error'

const KEY = 'remijoker:muted'
let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  /* localStorage bisa diblokir; abaikan */
}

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

export const isMuted = () => muted

export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(KEY, m ? '1' : '0')
  } catch {
    /* abaikan */
  }
}

function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType = 'sine', gain = 0.14, slideTo?: number) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(c.destination)
  o.start(at)
  o.stop(at + dur + 0.02)
}

function swish(c: AudioContext, at: number, dur: number) {
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.setValueAtTime(1200, at)
  f.frequency.exponentialRampToValueAtTime(3600, at + dur)
  const g = c.createGain()
  g.gain.value = 0.22
  src.connect(f).connect(g).connect(c.destination)
  src.start(at)
}

export function play(name: Sfx) {
  if (muted) return
  const c = audio()
  if (!c) return
  const t = c.currentTime
  switch (name) {
    case 'lay':
      tone(c, 520, t, 0.07, 'triangle', 0.1, 340)
      break
    case 'pair':
      tone(c, 880, t, 0.22, 'sine', 0.15)
      tone(c, 1320, t + 0.06, 0.26, 'sine', 0.1)
      break
    case 'take':
      swish(c, t, 0.16)
      break
    case 'joker':
      tone(c, 190, t, 0.38, 'sawtooth', 0.12, 80)
      tone(c, 285, t + 0.05, 0.3, 'square', 0.05, 120)
      break
    case 'gold':
      ;[988, 1319, 1568, 2093].forEach((f, i) => tone(c, f, t + i * 0.08, 0.28, 'sine', 0.11))
      break
    case 'turn':
      tone(c, 660, t, 0.09, 'sine', 0.1)
      tone(c, 880, t + 0.09, 0.14, 'sine', 0.1)
      break
    case 'win':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(c, f, t + i * 0.12, 0.3, 'triangle', 0.14))
      break
    case 'lose':
      ;[392, 330, 262, 196].forEach((f, i) => tone(c, f, t + i * 0.16, 0.34, 'sawtooth', 0.07))
      break
    case 'event':
      tone(c, 440, t, 0.4, 'triangle', 0.12, 880)
      tone(c, 660, t + 0.15, 0.3, 'sine', 0.08)
      break
    case 'error':
      tone(c, 150, t, 0.13, 'square', 0.07)
      break
  }
}
