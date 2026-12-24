import { kindOf, type Card } from '../core/cards';
import { potionImage, potionName, WEAPON_NAMES, weaponImage } from './items';
import { MONSTERS } from './monsters';
import { BEAST, UNDEAD } from './palette';
import { outline, parseSprite, type PixelImage } from './sprite';

const cache = new Map<string, PixelImage>();
const frameCache = new Map<string, PixelImage[]>();

/** All idle-animation frames for a card's sprite (at least one). */
export function cardFrames(card: Card): PixelImage[] {
  let frames = frameCache.get(card.id);
  if (frames) return frames;
  frames = [cardSprite(card)];
  if (kindOf(card) === 'monster') {
    const def = MONSTERS[card.rank];
    const pal = card.suit === 'S' ? UNDEAD : BEAST;
    for (const rows of def.idle ?? []) frames.push(outline(parseSprite(rows, pal)));
  }
  frameCache.set(card.id, frames);
  return frames;
}

/** The outlined pixel sprite summoned above a card. */
export function cardSprite(card: Card): PixelImage {
  let img = cache.get(card.id);
  if (img) return img;
  switch (kindOf(card)) {
    case 'monster': {
      const def = MONSTERS[card.rank];
      img = outline(parseSprite(def.rows, card.suit === 'S' ? UNDEAD : BEAST));
      break;
    }
    case 'weapon':
      img = outline(weaponImage(card.rank));
      break;
    case 'potion':
      img = outline(potionImage(card.rank));
      break;
  }
  cache.set(card.id, img);
  return img;
}

export function cardName(card: Card): string {
  switch (kindOf(card)) {
    case 'monster':
      return MONSTERS[card.rank].names[card.suit as 'S' | 'C'];
    case 'weapon':
      return WEAPON_NAMES[card.rank];
    case 'potion':
      return potionName(card.rank);
  }
}
