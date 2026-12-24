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
  box.style.cssText =
    'background:#0d0a14;padding:4px;display:flex;flex-direction:column;align-items:center';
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

// Idle animation frames: base frame beside each idle frame, for every monster.
import { cardFrames } from '../art/cardArt';
import { ICONS, iconDataUrl, type IconName } from '../art/icons';

const heading = (text: string) => {
  const h = document.createElement('div');
  h.textContent = text;
  h.style.cssText = 'width:100%;padding:8px 4px 2px;font-weight:bold';
  root.append(h);
};
heading('Idle frames');
for (const suit of ['C', 'S'] as const) {
  for (let rank = 2; rank <= 14; rank++) {
    const card = makeCard(suit, rank);
    const box = document.createElement('div');
    box.style.cssText = 'background:#0d0a14;padding:4px;display:flex;gap:4px;align-items:flex-end';
    for (const f of cardFrames(card)) {
      const c = toCanvas(f);
      c.style.cssText = `width:${f.w * 3}px;height:${f.h * 3}px;image-rendering:pixelated`;
      box.append(c);
    }
    root.append(box);
  }
}

// HUD icons at 1x, 2x and 4x (via iconDataUrl), on the dark UI background.
heading('Icons');
for (const name of Object.keys(ICONS) as IconName[]) {
  const box = document.createElement('div');
  box.style.cssText =
    'background:#0d0a14;padding:6px;display:flex;flex-direction:column;align-items:center;gap:4px';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:6px;align-items:flex-end';
  for (const s of [1, 2, 4]) {
    const im = document.createElement('img');
    im.src = iconDataUrl(name, s);
    row.append(im);
  }
  const l = document.createElement('div');
  const { w, h } = ICONS[name];
  l.textContent = `${name} ${w}x${h}`;
  box.append(row, l);
  root.append(box);
}
