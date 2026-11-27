import { BotLevel, Mode } from '../engine/game'

export const BOTS: { name: string; avatar: string; persona: string }[] = [
  { name: 'Pak Haji', avatar: '🧔', persona: 'haji' },
  { name: 'Mbak Dewi', avatar: '💅', persona: 'dewi' },
  { name: 'Bang Jago', avatar: '😎', persona: 'jago' },
]

export const AVATARS = ['🙂', '😺', '🦊', '🐸', '🤠', '👽', '🐼', '🦄']

export const LEVELS: { id: BotLevel; label: string; hint: string }[] = [
  { id: 'easy', label: 'Mudah', hint: 'Milih kartu asal-asalan.' },
  { id: 'medium', label: 'Sedang', hint: 'Menghindari pemegang Joker yang ketahuan, dan suka gangguin kamu.' },
  { id: 'hard', label: 'Susah', hint: 'Ngitung peluang posisi Joker. Nyebelin banget.' },
]

export const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'klasik', label: 'Klasik', hint: 'Aturan murni, tanpa tambahan.' },
  {
    id: 'seru',
    label: 'Seru ✨',
    hint: 'Ada Angka Emas (pasangannya dapat ⭐), plus event acak: Perisai dan Joker Terbongkar.',
  },
]

/** Nama kembar diberi angka supaya rekap skor (yang dikunci pakai nama) tidak tercampur. */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>()
  return names.map((n) => {
    const k = (seen.get(n) ?? 0) + 1
    seen.set(n, k)
    return k === 1 ? n : `${n} ${k}`
  })
}
