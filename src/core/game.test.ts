import { describe, expect, it } from 'vitest';
import { buildDungeonDeck, kindOf, makeCard, type Card, type Suit } from './cards';
import { mulberry32, shuffle } from './rng';
import {
  IllegalActionError,
  MAX_HP,
  RULES,
  newGame,
  newGameFromDeck,
  roomCards,
  step,
  type GameState,
} from './game';
import { cardOptions, legalActions } from './options';

/** Parse "S10 D5 H3" into cards. */
const cards = (s: string): Card[] =>
  s.split(/\s+/).map((t) => makeCard(t[0] as Suit, Number(t.slice(1))));

const filler = (n: number) =>
  cards(Array.from({ length: n }, (_, i) => `H${(i % 9) + 2}`).join(' '));

describe('deck', () => {
  it('has 44 cards: 26 monsters, 9 weapons, 9 potions', () => {
    const deck = buildDungeonDeck();
    expect(deck).toHaveLength(44);
    expect(new Set(deck.map((c) => c.id)).size).toBe(44);
    expect(deck.filter((c) => kindOf(c) === 'monster')).toHaveLength(26);
    expect(deck.filter((c) => kindOf(c) === 'weapon')).toHaveLength(9);
    expect(deck.filter((c) => kindOf(c) === 'potion')).toHaveLength(9);
    expect(deck.some((c) => (c.suit === 'D' || c.suit === 'H') && c.rank > 10)).toBe(false);
  });

  it('shuffles deterministically from a seed', () => {
    const a = shuffle(buildDungeonDeck(), mulberry32(42)).map((c) => c.id);
    const b = shuffle(buildDungeonDeck(), mulberry32(42)).map((c) => c.id);
    const c = shuffle(buildDungeonDeck(), mulberry32(43)).map((c) => c.id);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('newGame deals a room of 4 and starts at full health', () => {
    const { state, events } = newGame(1);
    expect(roomCards(state)).toHaveLength(4);
    expect(state.deck).toHaveLength(40);
    expect(state.hp).toBe(MAX_HP);
    expect(events.filter((e) => e.type === 'deal')).toHaveLength(4);
  });
});

describe('rooms', () => {
  it('after resolving 3 cards, the 4th carries over and 3 are dealt', () => {
    let { state } = newGameFromDeck(cards('H2 H3 S2 S3 S4 S5 S6 S7'));
    state = step(state, { type: 'resolve', slot: 0 }).state; // potion
    state = step(state, { type: 'resolve', slot: 2, mode: 'fists' }).state;
    const r = step(state, { type: 'resolve', slot: 3, mode: 'fists' });
    state = r.state;
    expect(state.room[1]?.id).toBe('H3'); // carried over, same slot
    expect(
      roomCards(state)
        .map((c) => c.id)
        .sort(),
    ).toEqual(['H3', 'S4', 'S5', 'S6'].sort());
    expect(state.roomNumber).toBe(2);
    expect(r.events.some((e) => e.type === 'roomCleared')).toBe(true);
  });

  it('at end of deck every remaining card must be resolved', () => {
    let { state } = newGameFromDeck(cards('S2 S3 H2 H3'));
    expect(state.deck).toHaveLength(0);
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    state = step(state, { type: 'resolve', slot: 1, mode: 'fists' }).state;
    state = step(state, { type: 'resolve', slot: 2 }).state;
    expect(state.status).toBe('playing');
    state = step(state, { type: 'resolve', slot: 3 }).state; // second potion: wasted, only potions left
    expect(state.status).toBe('won');
  });

  it('a short final refill leaves a room with fewer than 4 cards', () => {
    let { state } = newGameFromDeck(cards('S2 S3 S4 H5 S6'));
    for (const slot of [0, 1, 2])
      state = step(state, { type: 'resolve', slot, mode: 'fists' }).state;
    expect(roomCards(state).map((c) => c.id)).toEqual(['S6', 'H5']);
    expect(state.deck).toHaveLength(0);
  });
});

describe('combat', () => {
  const armed = (weapon: string, kills: string, room: string, deckRest = 8) =>
    newGameFromDeck([...cards(room), ...filler(deckRest)], {
      weapon: { card: cards(weapon)[0], kills: kills ? cards(kills) : [] },
    }).state;

  it('barehanded takes full monster value', () => {
    const s = step(armed('D5', '', 'S10 H2 H3 H4'), {
      type: 'resolve',
      slot: 0,
      mode: 'fists',
    }).state;
    expect(s.hp).toBe(10);
    expect(s.weapon?.kills).toHaveLength(0);
    expect(s.discard.map((c) => c.id)).toContain('S10');
  });

  it('weapon reduces damage by its value, floored at 0', () => {
    let s = step(armed('D8', '', 'S12 H2 H3 H4'), {
      type: 'resolve',
      slot: 0,
      mode: 'weapon',
    }).state;
    expect(s.hp).toBe(16);
    s = step(armed('D10', '', 'S3 H2 H3 H4'), { type: 'resolve', slot: 0, mode: 'weapon' }).state;
    expect(s.hp).toBe(20);
    expect(s.weapon?.kills.map((c) => c.id)).toEqual(['S3']);
  });

  it('binding is strict: only monsters strictly lower than the last kill', () => {
    const s = armed('D10', 'S8', 'C8 C7 S9 H2');
    expect(() => step(s, { type: 'resolve', slot: 0, mode: 'weapon' })).toThrow(IllegalActionError);
    expect(() => step(s, { type: 'resolve', slot: 2, mode: 'weapon' })).toThrow(IllegalActionError);
    const after = step(s, { type: 'resolve', slot: 1, mode: 'weapon' }).state;
    expect(after.weapon?.kills.map((c) => c.id)).toEqual(['S8', 'C7']);
  });

  it('fighting barehanded does not change the binding', () => {
    let s = armed('D10', 'S8', 'S13 C5 H2 H3');
    s = step(s, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    expect(s.weapon?.kills.map((c) => c.id)).toEqual(['S8']);
    expect(() => step(s, { type: 'resolve', slot: 1, mode: 'weapon' })).not.toThrow();
  });

  it('cannot use weapon mode without a weapon', () => {
    const s = newGameFromDeck([...cards('S5 H2 H3 H4'), ...filler(4)]).state;
    expect(() => step(s, { type: 'resolve', slot: 0, mode: 'weapon' })).toThrow(IllegalActionError);
  });

  it('equipping a weapon discards the old weapon and its kills', () => {
    const r = step(armed('D5', 'S9 S4', 'D7 H2 H3 H4'), { type: 'resolve', slot: 0 });
    expect(r.state.weapon).toEqual({ card: cards('D7')[0], kills: [] });
    expect(r.state.discard.map((c) => c.id)).toEqual(['D5', 'S9', 'S4']);
  });

  it('dying ends the run with a negative score', () => {
    const { state } = newGameFromDeck([...cards('S14 C10 H2 H3'), ...cards('S2 S3')], { hp: 5 });
    const r = step(state, { type: 'resolve', slot: 0, mode: 'fists' });
    expect(r.state.status).toBe('lost');
    // hp 5-14 = -9, minus remaining monsters 10+2+3
    expect(r.state.score).toBe(-9 - 15);
    expect(() => step(r.state, { type: 'resolve', slot: 1, mode: 'fists' })).toThrow();
  });
});

describe('potions', () => {
  it('heal is capped at max HP', () => {
    const { state } = newGameFromDeck([...cards('H10 S2 S3 S4'), ...filler(4)], { hp: 18 });
    expect(step(state, { type: 'resolve', slot: 0 }).state.hp).toBe(20);
  });

  it('second potion in a room is not selectable while other cards remain', () => {
    let { state } = newGameFromDeck([...cards('H5 H6 S2 S3'), ...filler(4)], { hp: 5 });
    state = step(state, { type: 'resolve', slot: 0 }).state;
    expect(state.hp).toBe(10);
    expect(() => step(state, { type: 'resolve', slot: 1 })).toThrow(IllegalActionError);
    expect(cardOptions(state, 1)[0].legal).toBe(false);
  });

  it('blocked potions can be discarded when only potions remain; one carries forward', () => {
    let { state } = newGameFromDeck([...cards('H5 H6 H7 S3'), ...filler(4)], { hp: 5 });
    state = step(state, { type: 'resolve', slot: 0 }).state; // drink 5 -> 10
    state = step(state, { type: 'resolve', slot: 3, mode: 'fists' }).state; // 10 -> 7
    expect(cardOptions(state, 1)[0]).toMatchObject({ legal: true, label: 'Discard' });
    const r = step(state, { type: 'resolve', slot: 1 });
    expect(r.events[0]).toMatchObject({ type: 'wastePotion' });
    expect(r.state.hp).toBe(7);
    expect(r.state.room[2]?.id).toBe('H7'); // carried forward
    expect(r.state.potionUsedThisRoom).toBe(false); // new room
  });
});

describe('running', () => {
  it('puts the room at the bottom of the deck in order and deals a new room', () => {
    const { state } = newGameFromDeck(cards('S2 S3 S4 S5 H2 H3 H4 H5 D2'));
    const r = step(state, { type: 'run' });
    expect(roomCards(r.state).map((c) => c.id)).toEqual(['H2', 'H3', 'H4', 'H5']);
    expect(r.state.deck.map((c) => c.id)).toEqual(['D2', 'S2', 'S3', 'S4', 'S5']);
    expect(r.state.ranLastRoom).toBe(true);
  });

  it('cannot run twice in a row', () => {
    const { state } = newGameFromDeck(cards('S2 S3 S4 S5 H2 H3 H4 H5 D2 D3 D4'));
    const s = step(state, { type: 'run' }).state;
    expect(() => step(s, { type: 'run' })).toThrow(IllegalActionError);
  });

  it('can run again after facing a room', () => {
    let { state } = newGameFromDeck(cards('S2 S3 S4 S5 H2 H3 H4 H5 D2 D3 D4 D5 D6'));
    state = step(state, { type: 'run' }).state;
    // Room is now H2 H3 H4 H5: drink one, then the rest are all potions and may be poured out.
    for (const slot of [0, 1, 2]) state = step(state, { type: 'resolve', slot }).state;
    expect(state.roomNumber).toBe(3);
    expect(state.ranLastRoom).toBe(false);
    expect(() => step(state, { type: 'run' })).not.toThrow();
  });

  it('cannot run after resolving a card in the room', () => {
    let { state } = newGameFromDeck([...cards('S2 S3 S4 S5'), ...filler(5)]);
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    expect(() => step(state, { type: 'run' })).toThrow(IllegalActionError);
  });
});

describe('scoring', () => {
  it('win scores remaining HP', () => {
    let { state } = newGameFromDeck(cards('S5'), {});
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    expect(state).toMatchObject({ status: 'won', score: 15 });
  });

  it('win at full HP with a potion last adds the potion value', () => {
    let { state } = newGameFromDeck(cards('S2 H9'), { hp: 13 });
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state; // 11
    state = step(state, { type: 'resolve', slot: 1 }).state; // 20
    expect(state).toMatchObject({ status: 'won', hp: 20, score: 29 });
  });

  it('win below full HP with a potion last gets no bonus', () => {
    let { state } = newGameFromDeck(cards('S9 H3'));
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    state = step(state, { type: 'resolve', slot: 1 }).state;
    expect(state).toMatchObject({ status: 'won', hp: 14, score: 14 });
  });
});

describe('random playouts', () => {
  const play = (seed: number): GameState => {
    const rand = mulberry32(seed * 7919);
    let { state } = newGame(seed);
    for (let i = 0; i < 500 && state.status === 'playing'; i++) {
      const actions = legalActions(state);
      expect(actions.length).toBeGreaterThan(0);
      state = step(state, actions[Math.floor(rand() * actions.length)]).state;
      const total =
        state.deck.length +
        roomCards(state).length +
        state.discard.length +
        (state.weapon ? 1 + state.weapon.kills.length : 0);
      expect(total).toBe(44);
    }
    return state;
  };

  it('always terminate with a score and conserve all 44 cards', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const s = play(seed);
      expect(s.status).not.toBe('playing');
      expect(typeof s.score).toBe('number');
    }
  });
});

describe('difficulty', () => {
  it('easy: lenient binding allows a monster equal to the last kill', () => {
    const { state } = newGameFromDeck([...cards('C8 C9 H2 H3'), ...filler(4)], {
      rules: RULES.easy,
      weapon: { card: cards('D10')[0], kills: cards('S8') },
    });
    expect(state.hp).toBe(25);
    expect(() => step(state, { type: 'resolve', slot: 0, mode: 'weapon' })).not.toThrow();
    expect(() => step(state, { type: 'resolve', slot: 1, mode: 'weapon' })).toThrow(IllegalActionError);
  });

  it('hard: starts at 15 and potions cap at 15; full-HP potion bonus uses the cap', () => {
    let { state } = newGame(7, RULES.hard);
    expect(state.hp).toBe(15);
    ({ state } = newGameFromDeck(cards('S2 H9'), { rules: RULES.hard, hp: 10 }));
    state = step(state, { type: 'resolve', slot: 0, mode: 'fists' }).state;
    state = step(state, { type: 'resolve', slot: 1 }).state;
    expect(state).toMatchObject({ status: 'won', hp: 15, score: 24 });
  });
});
