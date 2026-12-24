/**
 * HUD / UI icons. Small fixed-palette pixel icons (9x9, hearts 9x8) plus a
 * larger title crest. Use `iconDataUrl` to get a crisp PNG for the DOM HUD.
 */
import { PALETTE } from './palette';
import { blank, blit, outline, parseSprite, put, toCanvas, type PixelImage } from './sprite';

export type IconName =
  | 'heart'
  | 'heartEmpty'
  | 'sword'
  | 'shield'
  | 'skull'
  | 'deck'
  | 'door'
  | 'flee'
  | 'potion'
  | 'potionUsed'
  | 'crown'
  | 'soundOn'
  | 'soundOff'
  | 'musicOn'
  | 'musicOff'
  | 'menu'
  | 'crest';

const HEART = [
  '.RR...RR.',
  'RmmR.RRRR',
  'RmRRRRRRr',
  'RRRRRRRRr',
  '.RRRRRRr.',
  '..RRRRr..',
  '...RRr...',
  '....r....',
];

const HEART_EMPTY = [
  '.gg...gg.',
  'gddg.gddg',
  'gdddgdddg',
  'gdddddddg',
  '.gdddddg.',
  '..gdddg..',
  '...gdg...',
  '....g....',
];

const SWORD = [
  '.......SW',
  '......SWS',
  '.....SWs.',
  '....SWs..',
  '.y.SWs...',
  '..yWs....',
  '..by.....',
  '.b..y....',
  'y........',
];

const SHIELD = [
  'sSSSSSSSs',
  'SuuuyuunS',
  'SuuuyuunS',
  'Syyyyyyys',
  'SuuuyuunS',
  '.Suuyuns.',
  '..Suyns..',
  '...Sys...',
  '....s....',
];

const SKULL = [
  '..WWWWW..',
  '.WWWWWWW.',
  'WWWWWWWWw',
  'WkkWWWkkw',
  'WkkWWWkkw',
  '.WWWkWWw.',
  '..WWWWw..',
  '..WkWkw..',
  '...www...',
];

const DECK = [
  '..wwwwwww',
  '..wpppppw',
  'wwwwwwwpw',
  'wpppppwpw',
  'wppyppwpw',
  'wpyYypwpw',
  'wppyppwww',
  'wpppppw..',
  'wwwwwww..',
];

const DOOR = [
  '..GGGGG..',
  '.GbBBBbG.',
  'GbBBbBBbG',
  'GBBBbBBBG',
  'GsssssssG',
  'GBBBbByBG',
  'GBBBbBBBG',
  'GsssssssG',
  'GBBBbBBBG',
];

const FLEE = [
  '.....y...',
  '.....yy..',
  'G....yYy.',
  '..yyyyyYy',
  'G.yyyyyyY',
  '..ooooooo',
  'G....ooo.',
  '.....oo..',
  '.....o...',
];

const POTION = [
  '...bBb...',
  '...wWw...',
  '...wdw...',
  '..wddWw..',
  '.wRRRRRw.',
  'wRmRRRRrw',
  'wRmRRRRrw',
  'wRRRRRrrw',
  '.wwwwwww.',
];

const POTION_USED = [
  '.........',
  '...gGg...',
  '...gdg...',
  '..gddGg..',
  '.gdddddg.',
  'gdGdddddg',
  'gdGdddddg',
  'gdddddrdg',
  '.ggggggg.',
];

const CROWN = [
  '.........',
  'Y...Y...Y',
  'y..yYy..y',
  'yy.yyy.yy',
  'yyyyyyyyy',
  'yRyycyyRy',
  'yyyyyyyyy',
  'ooooooooo',
  '.........',
];

const SPEAKER = [
  '....S....',
  '...SS....',
  '..SwS....',
  'SSwwS....',
  'SwwwS....',
  'SSwwS....',
  '..SwS....',
  '...SS....',
  '....S....',
];

/** Overlay `art` onto `base` (non-'.' chars of art win). */
function over(base: string[], art: string[]): string[] {
  return base.map((r, y) =>
    [...r].map((c, x) => (art[y]?.[x] && art[y][x] !== '.' ? art[y][x] : c)).join(''),
  );
}

/** Dim a sprite's light grays for a "disabled" look. */
function dim(rows: string[]): string[] {
  return rows.map((r) => r.replace(/S/g, 'G').replace(/w/g, 'g'));
}

const SOUND_ON = over(SPEAKER, [
  '.........',
  '.......S.',
  '........S',
  '......S.S',
  '......S.S',
  '......S.S',
  '........S',
  '.......S.',
  '.........',
]);

const SOUND_OFF = over(dim(SPEAKER), [
  '.........',
  '.........',
  '.........',
  '......R.R',
  '.......R.',
  '......R.R',
  '.........',
  '.........',
  '.........',
]);

const MUSIC = [
  '...SSSSSS',
  '...SSSSSS',
  '...S....S',
  '...S....S',
  '...S....S',
  '.SSS..SSS',
  'SSSS.SSSS',
  'SSSS.SSSS',
  '.SS...SS.',
];

const MUSIC_OFF = over(dim(MUSIC), [
  'R........',
  '.R.......',
  '..R......',
  '...R.....',
  '....R....',
  '.....R...',
  '......R..',
  '.......R.',
  '........R',
]);

const MENU = [
  '.........',
  'wwwwwwwww',
  'GGGGGGGGG',
  '.........',
  'wwwwwwwww',
  'GGGGGGGGG',
  '.........',
  'wwwwwwwww',
  'GGGGGGGGG',
];

/** Title emblem: a heater shield with a skull, over two crossed swords. */
function crest(): PixelImage {
  const W = 29;
  const H = 30;
  const C = 14; // center column
  const img = blank(W, H);
  const P = PALETTE;

  // Crossed swords (behind the shield): hilt bottom-left, tip top-right, and mirrored.
  const sword = (mirror: boolean) => {
    const X = (x: number) => (mirror ? W - 1 - x : x);
    for (let t = 0; t <= 20; t++) {
      const x = 6 + t;
      const y = 23 - t;
      put(img, X(x), y, mirror ? P.s : P.S);
      put(img, X(x), y - 1, mirror ? P.S : P.W);
    }
    // Crossguard, perpendicular to the blade.
    for (let i = -3; i <= 3; i++) put(img, X(5 + i), 23 + i, i === 0 ? P.Y : P.y);
    put(img, X(2), 25, P.o);
    put(img, X(8), 21, P.o);
    // Grip and pommel.
    put(img, X(4), 25, P.b);
    put(img, X(3), 26, P.B);
    put(img, X(2), 27, P.b);
    put(img, X(1), 28, P.y);
    put(img, X(0), 29, P.y);
    put(img, X(1), 29, P.o);
  };
  sword(false);
  sword(true);

  // Heater shield.
  const top = 4;
  const mid = 14;
  const bot = 26;
  const hw = 7;
  const half = (y: number) =>
    y < top || y > bot
      ? -1
      : y <= mid
        ? hw
        : Math.max(0, Math.round(hw * Math.sqrt(1 - ((y - mid) / (bot - mid + 1)) ** 2)));
  const inside = (x: number, y: number) => {
    const h = half(y);
    return h >= 0 && Math.abs(x - C) <= h;
  };
  for (let y = top; y <= bot; y++) {
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const inner =
        !edge && (!inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2));
      let c: string;
      if (edge) c = x < C || y === top ? P.S : P.s;
      else if (inner) c = P.y;
      else c = x < C ? P.R : x === C ? P.R : P.r;
      put(img, x, y, c);
    }
  }
  // Rivets on the rim.
  for (const [x, y] of [
    [C - hw, top],
    [C + hw, top],
    [C, top],
    [C - hw, mid],
    [C + hw, mid],
  ])
    put(img, x, y, P.y);

  // Skull on the field.
  blit(img, parseSprite(SKULL), C - 4, 8);
  // Crossbones below the skull.
  for (let i = 0; i <= 4; i++) {
    put(img, C - 2 + i, 19 + i, P.W);
    put(img, C + 2 - i, 19 + i, P.w);
  }
  for (const [x, y] of [
    [C - 3, 19],
    [C - 2, 18],
    [C + 3, 19],
    [C + 2, 18],
    [C - 3, 23],
    [C - 2, 24],
    [C + 3, 23],
    [C + 2, 24],
  ])
    put(img, x, y, P.W);
  return outline(img);
}

const plain = (rows: string[]) => parseSprite(rows);

export const ICONS: Record<IconName, PixelImage> = {
  heart: plain(HEART),
  heartEmpty: plain(HEART_EMPTY),
  sword: plain(SWORD),
  shield: plain(SHIELD),
  skull: plain(SKULL),
  deck: plain(DECK),
  door: plain(DOOR),
  flee: plain(FLEE),
  potion: plain(POTION),
  potionUsed: plain(POTION_USED),
  crown: plain(CROWN),
  soundOn: plain(SOUND_ON),
  soundOff: plain(SOUND_OFF),
  musicOn: plain(MUSIC),
  musicOff: plain(MUSIC_OFF),
  menu: plain(MENU),
  crest: crest(),
};

const urlCache = new Map<string, string>();

/** Render an icon to a PNG data URL, scaled up with nearest-neighbor (no smoothing). */
export function iconDataUrl(name: IconName, scale: number): string {
  const s = Math.max(1, Math.round(scale));
  const key = `${name}@${s}`;
  let url = urlCache.get(key);
  if (url) return url;
  const img = ICONS[name];
  const src = toCanvas(img);
  const canvas = document.createElement('canvas');
  canvas.width = img.w * s;
  canvas.height = img.h * s;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  url = canvas.toDataURL('image/png');
  urlCache.set(key, url);
  return url;
}
