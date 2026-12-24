/** Dev-only sprite gallery: http://localhost:5173/gallery.html */
import { buildDungeonDeck, rankLabel, SUIT_SYMBOL } from '../core/cards';
import { cardName, cardSprite } from '../art/cardArt';
import { toCanvas } from '../art/sprite';

const SCALE = Number(new URLSearchParams(location.search).get('scale') ?? 4);
const root = document.getElementById('g')!;
const order = { C: 0, S: 1, D: 2, H: 3 };
for (const card of buildDungeonDeck().sort((a, b) => order[a.suit] - order[b.suit])) {
  const img = cardSprite(card);
  const c = toCanvas(img);
  c.style.cssText = `width:${img.w * SCALE}px;height:${img.h * SCALE}px;image-rendering:pixelated`;
  const box = document.createElement('div');
  box.style.cssText =
    'display:flex;flex-direction:column;align-items:center;justify-content:flex-end;width:120px;height:140px;background:#0d0a14;padding:4px';
  const label = document.createElement('div');
  label.textContent = `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]} ${cardName(card)}`;
  box.append(c, label);
  root.append(box);
}

// Tiles, circles, props
import { cardBack, cardFace, runeCircle, slotMark, tableSurface, torch } from '../art/tiles';
import { makeCard } from '../core/cards';
import type { PixelImage } from '../art/sprite';

const show = (img: PixelImage, label: string, scale = SCALE) => {
  const c = toCanvas(img);
  c.style.cssText = `width:${img.w * scale}px;height:${img.h * scale}px;image-rendering:pixelated`;
  const box = document.createElement('div');
  box.style.cssText = 'background:#0d0a14;padding:4px;display:flex;flex-direction:column;align-items:center';
  const l = document.createElement('div');
  l.textContent = label;
  box.append(c, l);
  root.append(box);
};
for (const id of ['S14', 'C10', 'D7', 'H3']) {
  const card = makeCard(id[0] as 'S', Number(id.slice(1)));
  show(cardFace(card), id);
}
show(cardBack(), 'back');
show(slotMark(), 'slot');
show(runeCircle(0), 'circle');
show(torch(0), 'torch');
show(tableSurface(120, 40), 'table', 3);
