import { isJoker } from './cards'
import { BotLevel, GameState, Side, TakeEvent, allowedSides, legalTargets } from './game'
import { Rng } from './rng'

/**
 * Otak bot. Hanya memakai informasi yang bisa dilihat pemain sungguhan:
 * - kartu di tangannya sendiri,
 * - siapa mengambil dari siapa dan berapa jumlah kartu korban,
 * - kartu yang dipasangkan ke meja,
 * - kartu yang diambil dari/oleh dirinya sendiri,
 * - Joker yang dibongkar oleh event (mode seru).
 */
export class BotBrain {
  /** peluang tiap pemain memegang Joker (level hard) */
  private belief: number[]
  /** pemegang Joker yang pasti diketahui (medium) */
  private knownHolder: number | null = null

  constructor(
    private seat: number,
    private level: BotLevel,
    state: GameState,
    /** kursi pemain manusia; bot level sedang/susah sengaja lebih sering mengganggunya */
    private humanSeats: number[] = [],
  ) {
    const n = state.players.length
    this.belief = new Array(n).fill(0)
    if (state.players[seat].hand.some(isJoker)) {
      this.belief[seat] = 1
    } else {
      const total = state.players.reduce((s, p, i) => (i === seat ? s : s + p.hand.length), 0)
      state.players.forEach((p, i) => {
        if (i !== seat && total > 0) this.belief[i] = p.hand.length / total
      })
    }
  }

  /** Event "Joker Terbongkar": semua pemain jadi tahu siapa pemegangnya. */
  learnJoker(holder: number) {
    this.belief.fill(0)
    this.belief[holder] = 1
    this.knownHolder = holder === this.seat ? null : holder
  }

  observe(ev: TakeEvent) {
    const tookJoker = isJoker(ev.card)
    const knowsCard = ev.taker === this.seat || ev.victim === this.seat

    if (this.level === 'medium') {
      if (ev.victim === this.seat && tookJoker) this.knownHolder = ev.taker
      else if (ev.taker === this.seat && tookJoker) this.knownHolder = null
      else if (this.knownHolder !== null && ev.victim === this.knownHolder) this.knownHolder = null
    }

    if (this.level !== 'hard') return
    const b = this.belief
    const n = ev.victimHandBefore
    if (knowsCard) {
      if (tookJoker) {
        b.fill(0)
        b[ev.taker] = 1
      } else {
        this.conditionNotJoker(ev.victim, n)
      }
    } else if (ev.paired) {
      // pasangan terlihat di meja, jadi kartu itu pasti bukan Joker
      this.conditionNotJoker(ev.victim, n)
    } else {
      // kartu yang dipegang taker belum jelas: sebagian peluang Joker ikut berpindah
      const moved = b[ev.victim] / n
      b[ev.victim] -= moved
      b[ev.taker] += moved
    }
    if (ev.victimOut) b[ev.victim] = 0
    const sum = b.reduce((s, x) => s + x, 0)
    if (sum > 0) for (let i = 0; i < b.length; i++) b[i] /= sum
  }

  private conditionNotJoker(victim: number, n: number) {
    const b = this.belief
    const p = b[victim]
    const denom = 1 - p / n
    if (denom <= 0) return
    for (let i = 0; i < b.length; i++) b[i] /= denom
    b[victim] = (p * (n - 1)) / n / denom
  }

  choose(state: GameState, rng: Rng): { side: Side; index: number } {
    const targets = legalTargets(state)
    const allowed = allowedSides(state)
    const options: { side: Side; seat: number }[] = allowed.map((side) => ({
      side,
      seat: side === 'left' ? targets.left : targets.right,
    }))
    let side: Side = options[Math.floor(rng() * options.length)].side

    if (options.length === 2 && targets.left !== targets.right) {
      if (this.level === 'medium' && this.knownHolder !== null) {
        const safe = options.filter((o) => o.seat !== this.knownHolder)
        if (safe.length === 1) side = safe[0].side
      } else if (this.level === 'hard') {
        const [a, b] = options
        const pa = this.belief[a.seat]
        const pb = this.belief[b.seat]
        if (Math.abs(pa - pb) > 1e-9) side = pa < pb ? a.side : b.side
      }

      // ngeselin: cenderung menyasar pemain manusia, kecuali kalau jelas dia pemegang Joker yang berbahaya (hard)
      if (this.level !== 'easy' && this.humanSeats.length > 0 && rng() < 0.5) {
        const human = options.find((o) => this.humanSeats.includes(o.seat))
        const other = options.find((o) => !this.humanSeats.includes(o.seat))
        if (human && other) {
          const risky = this.level === 'hard' && this.belief[human.seat] > this.belief[other.seat] + 0.2
          if (!risky) side = human.side
        }
      }
    }

    const victim = state.players[side === 'left' ? targets.left : targets.right]
    return { side, index: Math.floor(rng() * victim.hand.length) }
  }
}
