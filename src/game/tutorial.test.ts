import { describe, expect, it } from 'vitest';
import { newGameFromDeck, step } from '../core/game';
import { TUTORIAL, TUTORIAL_DECK } from './tutorial';

describe('tutorial script', () => {
  it('every guided step is legal and teaches what it says', () => {
    let { state } = newGameFromDeck(TUTORIAL_DECK);
    const hp: number[] = [];
    for (const s of TUTORIAL) {
      if (!s.expect) break;
      state = step(state, s.expect).state;
      hp.push(state.hp);
    }
    expect(hp).toEqual([20, 17, 20, 19, 10, 17, 17, 17, 15, 20]);
    expect(state.weapon?.card.id).toBe('D9');
    expect(state.status).toBe('playing');
  });

  it('the free-play ending is winnable by fighting strongest first', () => {
    let { state } = newGameFromDeck(TUTORIAL_DECK);
    for (const s of TUTORIAL) if (s.expect) state = step(state, s.expect).state;
    const ids = () => state.room.filter(Boolean).map((c) => c!.id).sort();
    expect(ids()).toEqual(['C12', 'S13', 'S14', 'S3'].sort());
    const slot = (id: string) => state.room.findIndex((c) => c?.id === id);
    for (const id of ['S14', 'S13', 'C12', 'S3'])
      state = step(state, { type: 'resolve', slot: slot(id), mode: 'weapon' }).state;
    // final room: C3 left; the weapon is bound below 3, so it's a punch
    state = step(state, { type: 'resolve', slot: slot('C3'), mode: 'fists' }).state;
    expect(state).toMatchObject({ status: 'won', score: 5 });
  });
});
