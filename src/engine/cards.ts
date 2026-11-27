export type Suit = 'S' | 'H' | 'D' | 'C'

export interface Card {
  id: string
  /** 1 = As, 11-13 = J/Q/K, 0 = Joker */
  rank: number
  suit: Suit | null
}

export const JOKER_RANK = 0
export const SUITS: Suit[] = ['S', 'H', 'D', 'C']
export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' }

export const isJoker = (c: Card) => c.rank === JOKER_RANK
export const isRed = (c: Card) => c.suit === 'H' || c.suit === 'D'

export function rankLabel(rank: number): string {
  if (rank === 1) return 'A'
  if (rank === 11) return 'J'
  if (rank === 12) return 'Q'
  if (rank === 13) return 'K'
  if (rank === JOKER_RANK) return '🃏'
  return String(rank)
}

export function cardLabel(c: Card): string {
  return isJoker(c) ? 'Joker' : `${rankLabel(c.rank)}${SUIT_SYMBOL[c.suit!]}`
}

/** 52 kartu + 1 Joker = 53 kartu */
export function createDeck(): Card[] {
  const deck: Card[] = []
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 13; rank++) {
      deck.push({ id: `${rank}${suit}`, rank, suit })
    }
  }
  deck.push({ id: 'JK', rank: JOKER_RANK, suit: null })
  return deck
}
