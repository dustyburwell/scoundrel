import { makeCard, type Card, type Suit } from '../core/cards';
import type { Action } from '../core/game';

/** The scripted tutorial dungeon, top card first. */
export const TUTORIAL_DECK: Card[] = 'D5 S8 H4 C3 S6 C9 H7 S13 C12 S14 D9 H8 C2 S3'
  .split(' ')
  .map((t) => makeCard(t[0] as Suit, Number(t.slice(1))));

export interface TutorialStep {
  /** Coach text (HTML). */
  text: string;
  /** The one action this step teaches; omitted = free play. */
  expect?: Action;
  /** What to point at: a room slot or the flee button. */
  highlight?: number | 'flee';
}

const same = (a: Action, b: Action) =>
  a.type === b.type &&
  (a.type === 'run' ||
    (b.type === 'resolve' && a.slot === b.slot && (a.mode ?? 'fists') === (b.mode ?? 'fists')));

export function matches(step: TutorialStep, action: Action) {
  return !step.expect || same(step.expect, action);
}

export const TUTORIAL: TutorialStep[] = [
  {
    text: 'Welcome, scoundrel. Each <b>room</b> deals 4 cards. You resolve 3, and the 4th waits for the next room.<br>First, arm yourself: tap the <b class="weapon">Hand Axe</b> to equip it.',
    expect: { type: 'resolve', slot: 0 },
    highlight: 0,
  },
  {
    text: 'A <b class="monster">monster</b> deals damage equal to its value. A weapon takes off its own value: <b>8 − 5 = 3</b>.<br>Tap the <b class="monster">Hellhound</b> and strike with your <b>Weapon</b>.',
    expect: { type: 'resolve', slot: 1, mode: 'weapon' },
    highlight: 1,
  },
  {
    text: '<b class="potion">Potions</b> heal by their value, but never above your maximum. Only <b>one potion per room</b>.<br>Drink it.',
    expect: { type: 'resolve', slot: 2 },
    highlight: 2,
  },
  {
    text: 'The 3 carried over, and 3 new cards arrived. Mind the badge under your weapon: once it has slain an 8, it only strikes foes <b>below 8</b>.<br>Use it on the <b class="monster">6</b> while you can: <b>strongest first</b>.',
    expect: { type: 'resolve', slot: 0, mode: 'weapon' },
    highlight: 0,
  },
  {
    text: 'Now the weapon only hits foes below 6, so the <b class="monster">9</b> must be fought with your <b>Fists</b>. It will hurt.',
    expect: { type: 'resolve', slot: 1, mode: 'fists' },
    highlight: 1,
  },
  {
    text: 'Patch yourself up with the potion.',
    expect: { type: 'resolve', slot: 2 },
    highlight: 2,
  },
  {
    text: 'This room is deadly. Before touching a room you may <b>Flee</b>: all 4 cards go to the bottom of the deck. You can never flee two rooms in a row.<br>Flee!',
    expect: { type: 'run' },
    highlight: 'flee',
  },
  {
    text: 'A <b class="weapon">9</b>! Equipping it discards your old weapon and its kills, so it starts fresh.<br>Take it.',
    expect: { type: 'resolve', slot: 0 },
    highlight: 0,
  },
  {
    text: 'Using a weapon on a weak foe dulls it for everything stronger. <b>Small fry are better punched.</b><br>Hit the <b class="monster">2</b> with your <b>Fists</b>.',
    expect: { type: 'resolve', slot: 2, mode: 'fists' },
    highlight: 2,
  },
  {
    text: 'Top up with the potion. The 3 will carry into the next room.',
    expect: { type: 'resolve', slot: 1 },
    highlight: 1,
  },
  {
    text: 'The monsters you fled from are back. You know the ropes: use your weapon on the <b>strongest first</b> and work down.<br><b>Clear every card</b> to escape. Your score is the HP you have left.',
  },
];
