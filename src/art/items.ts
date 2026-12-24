import { PALETTE as P } from './palette';
import { blank, parseSprite, put, type PixelImage } from './sprite';

/* ------------------------------------------------------------------ weapons */

export const WEAPON_NAMES: Record<number, string> = {
  2: 'Dagger',
  3: 'Cudgel',
  4: 'Short Sword',
  5: 'Hand Axe',
  6: 'Flanged Mace',
  7: 'Spear',
  8: 'Longsword',
  9: 'Warhammer',
  10: 'Greatsword',
};

const N = 20; // weapon canvas size

/** Point t steps along the up-right diagonal, starting at the pommel. */
const at = (t: number) => ({ x: 1 + t, y: N - 2 - t });

/** A 2px-thick diagonal stroke from t0 to t1 (inclusive). */
function stroke(img: PixelImage, t0: number, t1: number, lo: string, hi: string) {
  for (let t = t0; t <= t1; t++) {
    const p = at(t);
    put(img, p.x, p.y, lo);
    put(img, p.x, p.y - 1, hi);
  }
}

/** Pixels perpendicular to the shaft at step t, from -a to +b. */
function cross(img: PixelImage, t: number, a: number, b: number, color: string) {
  const p = at(t);
  for (let k = -a; k <= b; k++) {
    put(img, p.x + k, p.y + k - 1, color);
    if (k < b) put(img, p.x + k + 1, p.y + k - 1, color);
  }
}

function handle(img: PixelImage, len: number) {
  stroke(img, 0, len, P.b, P.B);
  put(img, at(0).x, at(0).y, P.y); // pommel
}

function sword(handleLen: number, guard: number, blade: number): PixelImage {
  const img = blank(N, N);
  handle(img, handleLen);
  const g = handleLen + 1;
  cross(img, g, guard, guard, P.y);
  stroke(img, g + 1, g + blade, P.s, P.S);
  const tip = at(g + blade + 1);
  put(img, tip.x, tip.y - 1, P.W);
  return img;
}

function axe(): PixelImage {
  const img = blank(N, N);
  handle(img, 11);
  for (let t = 8; t <= 11; t++) cross(img, t, 0, t === 8 || t === 11 ? 3 : 4, P.s);
  for (let t = 8; t <= 11; t++) {
    const p = at(t);
    put(img, p.x + 4, p.y + 3, P.S);
  }
  return img;
}

function mace(): PixelImage {
  const img = blank(N, N);
  handle(img, 10);
  for (let t = 10; t <= 13; t++) cross(img, t, 2, 2, t % 2 ? P.G : P.s);
  cross(img, 14, 1, 1, P.s);
  cross(img, 11, 3, 3, P.S);
  cross(img, 13, 3, 3, P.S);
  return img;
}

function spear(): PixelImage {
  const img = blank(N, N);
  stroke(img, 0, 13, P.b, P.t);
  cross(img, 13, 1, 1, P.R);
  stroke(img, 14, 16, P.s, P.S);
  cross(img, 15, 1, 1, P.s);
  const tip = at(17);
  put(img, tip.x, tip.y - 1, P.W);
  return img;
}

function hammer(): PixelImage {
  const img = blank(N, N);
  handle(img, 12);
  for (let t = 11; t <= 14; t++) cross(img, t, 4, 4, t === 11 || t === 14 ? P.G : P.s);
  cross(img, 12, 4, 4, P.S);
  return img;
}

function cudgel(): PixelImage {
  const img = blank(N, N);
  stroke(img, 0, 9, P.b, P.B);
  for (let t = 7; t <= 12; t++) cross(img, t, 1, t < 9 ? 0 : 1, t % 3 ? P.B : P.t);
  return img;
}

export function weaponImage(rank: number): PixelImage {
  switch (rank) {
    case 2:
      return sword(3, 1, 4);
    case 3:
      return cudgel();
    case 4:
      return sword(3, 2, 7);
    case 5:
      return axe();
    case 6:
      return mace();
    case 7:
      return spear();
    case 8:
      return sword(4, 2, 10);
    case 9:
      return hammer();
    default:
      return sword(4, 3, 12);
  }
}

/* ------------------------------------------------------------------ potions */

const BOTTLES = {
  vial: [
    '..BB..',
    '..tt..',
    '.wxxw.',
    '.wxxw.',
    'wxxxxw',
    'wxxxxw',
    'wxxxxw',
    'wxxxxw',
    '.wwww.',
  ],
  flask: [
    '...BB...',
    '...tt...',
    '..wxxw..',
    '.wxxxxw.',
    'wxxxxxxw',
    'wxxxxxxw',
    'wxxxxxxw',
    'wxxxxxxw',
    '.wxxxxw.',
    '..wwww..',
  ],
  elixir: [
    '....BB....',
    '...yBBy...',
    '....ww....',
    '...wxxw...',
    '..wxxxxw..',
    '.wxxxxxxw.',
    'wxxxxxxxxw',
    'wxxxxxxxxw',
    'wxxxxxxxxw',
    '.wxxxxxxw.',
    '..yyyyyy..',
  ],
};

export function potionName(rank: number): string {
  return rank <= 4 ? 'Healing Draught' : rank <= 7 ? 'Healing Potion' : 'Elixir of Life';
}

export function potionImage(rank: number): PixelImage {
  const shape = rank <= 4 ? BOTTLES.vial : rank <= 7 ? BOTTLES.flask : BOTTLES.elixir;
  const fill = [0.5, 0.75, 1][(rank - 2) % 3];
  const interiorRows = shape.map((r, y) => (r.includes('x') ? y : -1)).filter((y) => y >= 0);
  const firstLiquid = interiorRows[interiorRows.length - Math.max(1, Math.round(interiorRows.length * fill))];
  const liquid = rank >= 8 ? P.m : P.R;
  const shine = rank >= 8 ? P.W : P.m;
  const rows = shape.map((r, y) =>
    [...r]
      .map((ch, x) => {
        if (ch !== 'x') return ch;
        if (y < firstLiquid) return x === r.indexOf('x') && y === interiorRows[0] + 1 ? 'W' : 'g';
        if (y === firstLiquid) return 'L';
        return x === r.indexOf('x') ? 'M' : 'Q';
      })
      .join(''),
  );
  return parseSprite(rows, { L: shine, M: shine, Q: liquid });
}
