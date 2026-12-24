import { PALETTE } from './palette';

export interface SpriteDef {
  /** Rows of palette characters; '.' or ' ' is transparent. */
  rows: string[];
}

export interface PixelImage {
  w: number;
  h: number;
  /** Color per pixel, or null for transparent. */
  px: (string | null)[];
}

const OUTLINE = PALETTE.k;

/** Parse rows into a pixel image using the base palette plus optional overrides. */
export function parseSprite(rows: string[], overrides: Record<string, string> = {}): PixelImage {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const px: (string | null)[] = new Array(w * h).fill(null);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = overrides[ch] ?? PALETTE[ch];
      if (!color) throw new Error(`Unknown sprite color '${ch}'`);
      px[y * w + x] = color;
    }
  });
  return { w, h, px };
}

/** Add a 1px outline around all opaque pixels (grows the image by 1 on each side). */
export function outline(img: PixelImage, color = OUTLINE): PixelImage {
  const w = img.w + 2;
  const h = img.h + 2;
  const px: (string | null)[] = new Array(w * h).fill(null);
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < img.w && y < img.h ? img.px[y * img.w + x] : null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const own = at(x - 1, y - 1);
      if (own) {
        px[y * w + x] = own;
        continue;
      }
      const near =
        at(x - 2, y - 1) || at(x, y - 1) || at(x - 1, y - 2) || at(x - 1, y);
      if (near) px[y * w + x] = color;
    }
  }
  return { w, h, px };
}

/** Mirror horizontally. */
export function flipX(img: PixelImage): PixelImage {
  const px = img.px.slice();
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) px[y * img.w + x] = img.px[y * img.w + (img.w - 1 - x)];
  return { ...img, px };
}

/** Replace every opaque pixel with one color (for silhouettes, flashes, shadows). */
export function tint(img: PixelImage, color: string): PixelImage {
  return { ...img, px: img.px.map((c) => (c ? color : null)) };
}

export function toCanvas(img: PixelImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.w;
  canvas.height = img.h;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const c = img.px[y * img.w + x];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  return canvas;
}

/** A blank image to draw into procedurally. */
export function blank(w: number, h: number): PixelImage {
  return { w, h, px: new Array(w * h).fill(null) };
}

export function put(img: PixelImage, x: number, y: number, color: string | null) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  img.px[y * img.w + x] = color;
}

export function rect(img: PixelImage, x: number, y: number, w: number, h: number, color: string) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(img, x + i, y + j, color);
}

/** Blit src onto dst at (x, y), skipping transparent pixels. */
export function blit(dst: PixelImage, src: PixelImage, x: number, y: number) {
  for (let j = 0; j < src.h; j++)
    for (let i = 0; i < src.w; i++) {
      const c = src.px[j * src.w + i];
      if (c) put(dst, x + i, y + j, c);
    }
}
