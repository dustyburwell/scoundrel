import { buildDungeonDeck, kindOf, type Card } from './cards';
import { mulberry32, shuffle } from './rng';

export const MAX_HP = 20;

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface Rules {
  difficulty: Difficulty;
  /** Starting and maximum health. */
  maxHp: number;
  /** Strict: a used weapon only hits monsters strictly weaker than its last kill. Lenient: equal is fine. */
  strictBinding: boolean;
}

export const RULES: Record<Difficulty, Rules> = {
  easy: { difficulty: 'easy', maxHp: 25, strictBinding: false },
  normal: { difficulty: 'normal', maxHp: MAX_HP, strictBinding: true },
  hard: { difficulty: 'hard', maxHp: 15, strictBinding: true },
};
export const ROOM_SIZE = 4;

export type FightMode = 'weapon' | 'fists';

export interface Weapon {
  card: Card;
  /** Monsters slain with this weapon, in order. The last one sets the binding limit. */
  kills: Card[];
}

export type Status = 'playing' | 'won' | 'lost';

export interface GameState {
  readonly seed: number;
  readonly rules: Rules;
  /** Draw pile; index 0 is the top. */
  readonly deck: readonly Card[];
  /** Fixed room slots so cards keep their positions; null = empty. */
  readonly room: readonly (Card | null)[];
  readonly hp: number;
  readonly weapon: Weapon | null;
  readonly discard: readonly Card[];
  /** Cards resolved since this room was dealt. */
  readonly resolvedThisRoom: number;
  readonly potionUsedThisRoom: boolean;
  /** True if the player ran from the previous room (cannot run twice in a row). */
  readonly ranLastRoom: boolean;
  readonly roomNumber: number;
  readonly status: Status;
  readonly lastResolved: Card | null;
  readonly score: number | null;
}

export type Action = { type: 'resolve'; slot: number; mode?: FightMode } | { type: 'run' };

export type GameEvent =
  | { type: 'deal'; slot: number; card: Card }
  | { type: 'fight'; slot: number; card: Card; mode: FightMode; damage: number; hp: number }
  | { type: 'equip'; slot: number; card: Card; replaced: Weapon | null }
  | { type: 'heal'; slot: number; card: Card; amount: number; hp: number }
  | { type: 'wastePotion'; slot: number; card: Card }
  | { type: 'run'; cards: Card[] }
  | { type: 'roomCleared'; roomNumber: number }
  | { type: 'won'; score: number }
  | { type: 'lost'; score: number };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
}

export class IllegalActionError extends Error {}

/** Build a fresh run from a seed and deal the first room. */
export function newGame(seed: number, rules: Rules = RULES.normal): StepResult {
  const deck = shuffle(buildDungeonDeck(), mulberry32(seed));
  const base: GameState = {
    seed,
    rules,
    deck,
    room: Array(ROOM_SIZE).fill(null),
    hp: rules.maxHp,
    weapon: null,
    discard: [],
    resolvedThisRoom: 0,
    potionUsedThisRoom: false,
    ranLastRoom: false,
    roomNumber: 0,
    status: 'playing',
    lastResolved: null,
    score: null,
  };
  return dealRoom(base, []);
}

/** Construct a game from an explicit deck order (top first). Useful for tests and puzzles. */
export function newGameFromDeck(deck: Card[], overrides: Partial<GameState> = {}): StepResult {
  const rules = overrides.rules ?? RULES.normal;
  const base: GameState = {
    seed: 0,
    rules,
    deck: [...deck],
    room: Array(ROOM_SIZE).fill(null),
    hp: rules.maxHp,
    weapon: null,
    discard: [],
    resolvedThisRoom: 0,
    potionUsedThisRoom: false,
    ranLastRoom: false,
    roomNumber: 0,
    status: 'playing',
    lastResolved: null,
    score: null,
    ...overrides,
  };
  return dealRoom(base, []);
}

export function roomCards(state: GameState): Card[] {
  return state.room.filter((c): c is Card => c !== null);
}

/** Can the given weapon be used against this monster (strict binding rule)? */
export function weaponCanHit(weapon: Weapon | null, monster: Card, strict = true): boolean {
  if (!weapon) return false;
  const last = weapon.kills.at(-1);
  return !last || (strict ? monster.rank < last.rank : monster.rank <= last.rank);
}

export function damageFor(state: GameState, monster: Card, mode: FightMode): number {
  if (mode === 'weapon' && state.weapon) return Math.max(0, monster.rank - state.weapon.card.rank);
  return monster.rank;
}

/** A potion is blocked once one has been drunk this room, unless only potions remain. */
export function potionBlocked(state: GameState): boolean {
  if (!state.potionUsedThisRoom) return false;
  return !roomCards(state).every((c) => kindOf(c) === 'potion');
}

export function canRun(state: GameState): { ok: boolean; reason?: string } {
  if (state.status !== 'playing') return { ok: false, reason: 'The run is over' };
  if (state.ranLastRoom) return { ok: false, reason: "Can't flee two rooms in a row" };
  if (state.resolvedThisRoom > 0) return { ok: false, reason: 'Already committed to this room' };
  if (state.deck.length === 0) return { ok: false, reason: 'Nowhere left to flee' };
  return { ok: true };
}

/** Why a resolve action is illegal, or null if it is legal. */
export function resolveError(state: GameState, slot: number, mode?: FightMode): string | null {
  if (state.status !== 'playing') return 'The run is over';
  const card = state.room[slot];
  if (!card) return 'No card there';
  const kind = kindOf(card);
  if (kind === 'potion' && potionBlocked(state)) return 'Only one potion per room';
  if (kind === 'monster') {
    const m = mode ?? 'fists';
    if (m === 'weapon') {
      if (!state.weapon) return 'No weapon equipped';
      if (!weaponCanHit(state.weapon, card, state.rules.strictBinding)) return 'Weapon too dulled for this foe';
    }
  }
  return null;
}

export function step(state: GameState, action: Action): StepResult {
  if (action.type === 'run') return run(state);
  return resolve(state, action.slot, action.mode);
}

function resolve(state: GameState, slot: number, mode?: FightMode): StepResult {
  const err = resolveError(state, slot, mode);
  if (err) throw new IllegalActionError(err);
  const card = state.room[slot]!;
  const events: GameEvent[] = [];
  const room = [...state.room];
  room[slot] = null;
  let s: GameState = {
    ...state,
    room,
    resolvedThisRoom: state.resolvedThisRoom + 1,
    lastResolved: card,
  };

  switch (kindOf(card)) {
    case 'monster': {
      const m: FightMode = mode ?? 'fists';
      const damage = damageFor(state, card, m);
      const hp = state.hp - damage;
      if (m === 'weapon') {
        s = {
          ...s,
          hp,
          weapon: { card: state.weapon!.card, kills: [...state.weapon!.kills, card] },
        };
      } else {
        s = { ...s, hp, discard: [...s.discard, card] };
      }
      events.push({ type: 'fight', slot, card, mode: m, damage, hp });
      break;
    }
    case 'weapon': {
      const old = state.weapon;
      const discard = old ? [...s.discard, old.card, ...old.kills] : s.discard;
      s = { ...s, weapon: { card, kills: [] }, discard };
      events.push({ type: 'equip', slot, card, replaced: old });
      break;
    }
    case 'potion': {
      if (state.potionUsedThisRoom) {
        // Only reachable when every remaining room card is a potion: waste it.
        s = { ...s, discard: [...s.discard, card] };
        events.push({ type: 'wastePotion', slot, card });
      } else {
        const hp = Math.min(state.rules.maxHp, state.hp + card.rank);
        s = { ...s, hp, potionUsedThisRoom: true, discard: [...s.discard, card] };
        events.push({ type: 'heal', slot, card, amount: hp - state.hp, hp });
      }
      break;
    }
  }

  if (s.hp <= 0) return finish(s, 'lost', events);

  const left = roomCards(s).length;
  if (s.deck.length === 0) {
    if (left === 0) return finish(s, 'won', events);
    return { state: s, events };
  }
  if (left <= 1) {
    events.push({ type: 'roomCleared', roomNumber: s.roomNumber });
    return dealRoom({ ...s, ranLastRoom: false }, events);
  }
  return { state: s, events };
}

function run(state: GameState): StepResult {
  const check = canRun(state);
  if (!check.ok) throw new IllegalActionError(check.reason);
  const fled = roomCards(state);
  const s: GameState = {
    ...state,
    deck: [...state.deck, ...fled],
    room: Array(ROOM_SIZE).fill(null),
    ranLastRoom: true,
  };
  return dealRoom(s, [{ type: 'run', cards: fled }]);
}

/** Fill empty slots from the top of the deck and start a new room. */
function dealRoom(state: GameState, events: GameEvent[]): StepResult {
  const deck = [...state.deck];
  const room = [...state.room];
  for (let i = 0; i < ROOM_SIZE && deck.length > 0; i++) {
    if (room[i] === null) {
      const card = deck.shift()!;
      room[i] = card;
      events.push({ type: 'deal', slot: i, card });
    }
  }
  return {
    state: {
      ...state,
      deck,
      room,
      resolvedThisRoom: 0,
      potionUsedThisRoom: false,
      roomNumber: state.roomNumber + 1,
    },
    events,
  };
}

function finish(state: GameState, status: 'won' | 'lost', events: GameEvent[]): StepResult {
  const score = scoreFor({ ...state, status });
  events.push({ type: status, score });
  return { state: { ...state, status, score }, events };
}

/**
 * Original Scoundrel scoring.
 * Win: remaining HP, plus the potion's value if HP is full and the last card was a potion.
 * Loss: HP minus the value of every monster left in the dungeon (deck + room).
 */
export function scoreFor(state: GameState): number {
  if (state.status === 'won') {
    const last = state.lastResolved;
    if (state.hp === state.rules.maxHp && last && kindOf(last) === 'potion') return state.hp + last.rank;
    return state.hp;
  }
  const remaining = [...state.deck, ...roomCards(state)]
    .filter((c) => kindOf(c) === 'monster')
    .reduce((sum, c) => sum + c.rank, 0);
  return state.hp - remaining;
}
