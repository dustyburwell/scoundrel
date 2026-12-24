import { kindOf, type Card } from './cards';
import {
  MAX_HP,
  canRun,
  damageFor,
  potionBlocked,
  resolveError,
  weaponCanHit,
  type Action,
  type FightMode,
  type GameState,
} from './game';

export interface CardOption {
  action: Action;
  /** Short verb for buttons, e.g. "Weapon", "Fists", "Drink", "Equip". */
  label: string;
  legal: boolean;
  reason?: string;
  /** HP change if taken (negative = damage). */
  hpDelta: number;
  /** One-line human description of the outcome. */
  detail: string;
}

/** Every way the card in `slot` could be resolved, with legality and outcome. */
export function cardOptions(state: GameState, slot: number): CardOption[] {
  const card = state.room[slot];
  if (!card) return [];
  switch (kindOf(card)) {
    case 'monster':
      return monsterOptions(state, slot, card);
    case 'weapon':
      return [weaponOption(state, slot)];
    case 'potion':
      return [potionOption(state, slot, card)];
  }
}

function monsterOptions(state: GameState, slot: number, card: Card): CardOption[] {
  const opts: CardOption[] = [];
  if (state.weapon) {
    const mode: FightMode = 'weapon';
    const legal = weaponCanHit(state.weapon, card);
    const dmg = damageFor(state, card, mode);
    opts.push({
      action: { type: 'resolve', slot, mode },
      label: 'Weapon',
      legal,
      reason: legal ? undefined : `Weapon only hits foes below ${state.weapon.kills.at(-1)!.rank}`,
      hpDelta: -dmg,
      detail: legal
        ? `Take ${dmg} damage. Weapon will then only hit foes below ${card.rank}.`
        : `Weapon only hits foes below ${state.weapon.kills.at(-1)!.rank}.`,
    });
  }
  const dmg = damageFor(state, card, 'fists');
  opts.push({
    action: { type: 'resolve', slot, mode: 'fists' },
    label: 'Fists',
    legal: resolveError(state, slot, 'fists') === null,
    hpDelta: -dmg,
    detail: `Take ${dmg} damage bare-handed.${dmg >= state.hp ? ' This would kill you!' : ''}`,
  });
  return opts;
}

function weaponOption(state: GameState, slot: number): CardOption {
  const old = state.weapon;
  return {
    action: { type: 'resolve', slot },
    label: 'Equip',
    legal: resolveError(state, slot) === null,
    hpDelta: 0,
    detail: old
      ? `Equip, discarding your ${old.card.rank}${old.kills.length ? ` and ${old.kills.length} slain` : ''}.`
      : 'Equip this weapon.',
  };
}

function potionOption(state: GameState, slot: number, card: Card): CardOption {
  const err = resolveError(state, slot);
  if (state.potionUsedThisRoom) {
    const wasting = !potionBlocked(state);
    return {
      action: { type: 'resolve', slot },
      label: wasting ? 'Discard' : 'Drink',
      legal: err === null,
      reason: err ?? undefined,
      hpDelta: 0,
      detail: wasting
        ? 'Already drank this room: pour it out (no healing).'
        : 'Only one potion per room.',
    };
  }
  const heal = Math.min(MAX_HP, state.hp + card.rank) - state.hp;
  return {
    action: { type: 'resolve', slot },
    label: 'Drink',
    legal: err === null,
    reason: err ?? undefined,
    hpDelta: heal,
    detail: heal < card.rank ? `Heal ${heal} (capped at ${MAX_HP}).` : `Heal ${heal}.`,
  };
}

/** All legal actions in this state. */
export function legalActions(state: GameState): Action[] {
  const actions: Action[] = [];
  state.room.forEach((_, slot) => {
    for (const o of cardOptions(state, slot)) if (o.legal) actions.push(o.action);
  });
  if (canRun(state).ok) actions.push({ type: 'run' });
  return actions;
}
