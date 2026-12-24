export type Suit = 'S' | 'C' | 'D' | 'H';
export type CardKind = 'monster' | 'weapon' | 'potion';

export interface Card {
  /** Stable unique id, e.g. "S14" or "D7". */
  readonly id: string;
  readonly suit: Suit;
  /** 2–10, J=11, Q=12, K=13, A=14. Also the card's value. */
  readonly rank: number;
}

export const SUITS: readonly Suit[] = ['S', 'C', 'D', 'H'];

export function makeCard(suit: Suit, rank: number): Card {
  return { id: `${suit}${rank}`, suit, rank };
}

export function kindOf(card: Card): CardKind {
  switch (card.suit) {
    case 'S':
    case 'C':
      return 'monster';
    case 'D':
      return 'weapon';
    case 'H':
      return 'potion';
  }
}

export function rankLabel(rank: number): string {
  return ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[rank] ?? String(rank);
}

export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', C: '♣', D: '♦', H: '♥' };

/** The 44-card dungeon: a standard deck minus red face cards and red aces. */
export function buildDungeonDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    const red = suit === 'D' || suit === 'H';
    const maxRank = red ? 10 : 14;
    for (let rank = 2; rank <= maxRank; rank++) deck.push(makeCard(suit, rank));
  }
  return deck;
}
