import { blank, put, type PixelImage } from './sprite';

/** 3x5 pixel glyphs for ranks and damage numbers. */
const GLYPHS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '-': ['...', '...', '###', '...', '...'],
  '<': ['..#', '.#.', '#..', '.#.', '..#'],
  '≤': ['.##', '#..', '.##', '...', '###'],
};

/** 5x6 suit pips. */
export const PIPS: Record<string, string[]> = {
  S: ['..#..', '.###.', '#####', '#####', '..#..', '.###.'],
  C: ['..#..', '.###.', '##.##', '#####', '..#..', '.###.'],
  H: ['.#.#.', '#####', '#####', '.###.', '..#..', '.....'],
  D: ['..#..', '.###.', '#####', '.###.', '..#..', '.....'],
};

export function drawGlyphs(img: PixelImage, rows: string[], x: number, y: number, color: string) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch === '#' && put(img, x + i, y + j, color)));
}

/** Width in pixels of a string in the 3x5 font (1px spacing). */
export function textWidth(text: string): number {
  return text.length * 4 - 1;
}

export function drawText(img: PixelImage, text: string, x: number, y: number, color: string) {
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch];
    if (g) drawGlyphs(img, g, x + i * 4, y, color);
  });
}

/** Render text as its own outlined image (for floating numbers). */
export function textImage(text: string, color: string, outlineColor: string): PixelImage {
  const img = blank(textWidth(text) + 2, 7);
  drawText(img, text, 1, 1, color);
  const out = blank(img.w, img.h);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (img.px[y * img.w + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        if (img.px[(y + dy) * img.w + (x + dx)] && x + dx >= 0 && x + dx < img.w) {
          put(out, x, y, outlineColor);
          break;
        }
    }
  for (let i = 0; i < img.px.length; i++) if (img.px[i]) out.px[i] = img.px[i];
  return out;
}
