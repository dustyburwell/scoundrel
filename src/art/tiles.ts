import { kindOf, rankLabel, type Card, type CardKind } from '../core/cards';
import { drawGlyphs, drawText, PIPS, textWidth } from './font';
import { PALETTE as P } from './palette';
import { blank, put, rect, type PixelImage } from './sprite';

export const CARD_W = 38;
export const CARD_H = 26; // includes 2px edge thickness
const FACE_H = CARD_H - 2;
const INSET = 2; // top edge is narrower: a hint of perspective

/** Glow color per card kind, used for runes, beams and particles. */
export const KIND_COLOR: Record<CardKind, string> = {
  monster: P.R,
  weapon: P.c,
  potion: P.m,
};

/** Rune circle center on the card face. */
export const CIRCLE_CX = CARD_W / 2;
export const CIRCLE_CY = 12;

function inset(y: number) {
  return Math.round(INSET * (1 - y / (FACE_H - 1)));
}

/** Draw the slab shape (face + edge thickness) with the given face colors. */
function slab(face: string, light: string, dark: string, edge: string): PixelImage {
  const img = blank(CARD_W, CARD_H);
  for (let y = 0; y < CARD_H; y++) {
    const i = inset(Math.min(y, FACE_H - 1));
    for (let x = i; x < CARD_W - i; x++) {
      let c = face;
      if (y >= FACE_H) c = y === CARD_H - 1 ? P.k : edge;
      else if (y === 0 || x === i) c = light;
      else if (x === CARD_W - i - 1 || y === FACE_H - 1) c = dark;
      put(img, x, y, c);
    }
  }
  return img;
}

/** Speckle a face with deterministic noise for a stone texture. */
function speckle(img: PixelImage, seed: number, color: string, density = 0.06) {
  let s = seed;
  for (let y = 2; y < FACE_H - 2; y++)
    for (let x = 3; x < CARD_W - 3; x++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      if ((s % 1000) / 1000 < density && img.px[y * img.w + x]) put(img, x, y, color);
    }
}

/** Face-up card tile: slate slab with rank + suit in two corners. */
export function cardFace(card: Card): PixelImage {
  const img = slab(P.g, P.G, P.d, P.d);
  speckle(img, card.rank * 31 + card.suit.charCodeAt(0), P.d);
  const ink = KIND_COLOR[kindOf(card)];
  const label = rankLabel(card.rank);
  const pip = PIPS[card.suit];
  drawText(img, label, 4, 3, P.W);
  drawGlyphs(img, pip, 4, 9, ink);
  const rx = CARD_W - 4 - textWidth(label);
  drawText(img, label, rx, FACE_H - 8, P.W);
  drawGlyphs(img, pip, CARD_W - 9, FACE_H - 15, ink);
  return img;
}

/** Card back used for the dungeon deck. */
export function cardBack(): PixelImage {
  const img = slab(P.p, P.P, P.d, P.d);
  for (let y = 3; y < FACE_H - 3; y++)
    for (let x = 5; x < CARD_W - 5; x++) if ((x + y) % 4 === 0) put(img, x, y, P.d);
  drawGlyphs(img, ['..#..', '.#.#.', '#.#.#', '.#.#.', '..#..'], CARD_W / 2 - 2, FACE_H / 2 - 3, P.y);
  return img;
}

/** Empty slot outline etched into the table. */
export function slotMark(): PixelImage {
  const img = blank(CARD_W, CARD_H);
  for (let y = 0; y < FACE_H; y++) {
    const i = inset(y);
    for (let x = i; x < CARD_W - i; x++) {
      const border = y === 0 || y === FACE_H - 1 || x === i || x === CARD_W - i - 1;
      if (border && (x + y) % 2 === 0) put(img, x, y, P.b);
    }
  }
  return img;
}

/**
 * One frame of the summoning circle, drawn in white so it can be tinted per kind.
 * `phase` (0..1) rotates the runes.
 */
export function runeCircle(phase: number): PixelImage {
  const w = 26;
  const h = 13;
  const img = blank(w, h);
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const ring = (rx: number, ry: number, color: string) => {
    for (let a = 0; a < Math.PI * 2; a += 0.02)
      put(img, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, color);
  };
  ring(12, 6, P.W);
  ring(8, 3.6, P.w);
  const runes = 8;
  for (let i = 0; i < runes; i++) {
    const a = (i / runes + phase / runes) * Math.PI * 2;
    const x = cx + Math.cos(a) * 10;
    const y = cy + Math.sin(a) * 4.8;
    put(img, x, y, P.W);
    put(img, x + (i % 2 ? 1 : -1), y, P.w);
  }
  // a faint pentagram inside
  const pts = [0, 2, 4, 1, 3, 0].map((k) => {
    const a = -Math.PI / 2 + (k / 5) * Math.PI * 2 + phase * 0.4;
    return { x: cx + Math.cos(a) * 7, y: cy + Math.sin(a) * 3.2 };
  });
  for (let k = 0; k < 5; k++) {
    const p = pts[k];
    const q = pts[k + 1];
    for (let t = 0; t <= 1; t += 0.08) put(img, p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, P.G);
  }
  return img;
}

/** Wooden table surface of the given size, with a dark rim. */
export function tableSurface(w: number, h: number): PixelImage {
  const img = blank(w, h);
  const plank = 9;
  let s = 7;
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / plank);
    const seam = y % plank === plank - 1;
    for (let x = 0; x < w; x++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const offset = (row * 37) % 53;
      const joint = (x + offset) % 53 === 0;
      let c = row % 2 ? P.b : '#55331f';
      if ((s >> 4) % 13 === 0) c = P.B;
      if ((x * 3 + row * 5 + ((s >> 8) % 3)) % 29 === 0) c = '#3d2418';
      if (seam || joint) c = '#2a180f';
      put(img, x, y, c);
    }
  }
  // rim + bevel
  rect(img, 0, 0, w, 1, P.k);
  rect(img, 0, h - 1, w, 1, P.k);
  rect(img, 0, 0, 1, h, P.k);
  rect(img, w - 1, 0, 1, h, P.k);
  rect(img, 1, 1, w - 2, 1, P.B);
  rect(img, 1, h - 3, w - 2, 2, '#2a180f');
  return img;
}

/** 32x32 dungeon floor tile. */
export function floorTile(): PixelImage {
  const img = blank(32, 32);
  let s = 3;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const by = Math.floor(y / 8);
      const bx = Math.floor((x + (by % 2) * 8) / 16);
      const mortar = y % 8 === 7 || (x + (by % 2) * 8) % 16 === 15;
      let c = (bx + by) % 3 === 0 ? '#1a1424' : '#1e1729';
      if ((s >> 5) % 11 === 0) c = '#241c31';
      if (mortar) c = '#110d18';
      put(img, x, y, c);
    }
  return img;
}

/** Wall torch, 3 flame frames. */
export function torch(frame: number): PixelImage {
  const img = blank(7, 16);
  const flames = [
    ['..y..', '.yoy.', '.ooy.', 'oRoo.', '.RR..'],
    ['...y.', '.yy..', '.oyo.', '.Roo.', '.RRo.'],
    ['.y...', '..yo.', '.yoo.', '.ooR.', '..RR.'],
  ][frame % 3];
  flames.forEach((r, j) =>
    [...r].forEach((ch, i) => ch !== '.' && put(img, i + 1, j, P[ch as keyof typeof P])),
  );
  rect(img, 1, 5, 5, 2, P.G);
  rect(img, 2, 7, 3, 1, P.g);
  rect(img, 3, 8, 1, 8, P.b);
  put(img, 3, 8, P.B);
  return img;
}
