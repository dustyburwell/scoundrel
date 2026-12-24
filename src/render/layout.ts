import { CARD_H, CARD_W } from '../art/tiles';

/** Height of the DOM HUD bar, in art pixels. */
export const HUD_H = 20;
/** Space reserved above a card for its summoned sprite. */
export const SPRITE_SPACE = 50;
export const KILL_STEP = 9;

export interface Pt {
  x: number;
  y: number;
}
export interface Rect extends Pt {
  w: number;
  h: number;
}

export interface Layout {
  /** CSS px per art pixel (integer). */
  scale: number;
  /** Viewport size in art pixels. */
  vw: number;
  vh: number;
  portrait: boolean;
  /** Top-left of each room card. */
  slots: Pt[];
  deck: Pt;
  weapon: Pt;
  /** Card slot for the weapon's kills, extending to the right. */
  killStep: number;
  table: Rect;
  /** Where the flee button sits (art px, top-left), centered under the room. */
  runButton: Rect;
  torches: Pt[];
}

const GAP = 5;
const ROOM_W = CARD_W * 4 + GAP * 3;
const BLOCK_H = SPRITE_SPACE + CARD_H;
const BUTTON_H = 14;

function pickScale(w: number, h: number, needW: number, needH: number) {
  const dpr = window.devicePixelRatio || 1;
  // allow half-steps on hi-dpi screens, where they still land on whole device pixels
  const step = dpr >= 2 ? 0.5 : 1;
  const raw = Math.min(w / needW, h / needH);
  return Math.max(1, Math.floor(raw / step) * step);
}

export function computeLayout(cssW: number, cssH: number): Layout {
  const portrait = cssH > cssW * 1.05;
  const needW = portrait ? ROOM_W + 12 : ROOM_W + CARD_W * 2 + 6 * KILL_STEP + 72;
  const needH = portrait ? HUD_H + BLOCK_H * 2 + BUTTON_H + 40 : HUD_H + BLOCK_H + BUTTON_H + 48;
  const scale = pickScale(cssW, cssH, needW, needH);
  const vw = cssW / scale;
  const vh = cssH / scale;
  const cx = Math.round(vw / 2);

  if (!portrait) {
    const contentH = BLOCK_H + 8 + BUTTON_H;
    const top = Math.round(HUD_H + Math.max(6, (vh - HUD_H - contentH) / 2 - 6));
    const roomX = Math.round(cx - ROOM_W / 2);
    const cardY = top + SPRITE_SPACE;
    const slots = [0, 1, 2, 3].map((i) => ({ x: roomX + i * (CARD_W + GAP), y: cardY }));
    const deck = { x: roomX - CARD_W - 18, y: cardY };
    const weapon = { x: roomX + ROOM_W + 18, y: cardY };
    const tableW = Math.min(vw - 8, ROOM_W + 2 * (CARD_W + 18) + 6 * KILL_STEP + 40);
    const table = {
      x: Math.round(cx - tableW / 2),
      y: top + 10,
      w: Math.round(tableW),
      h: BLOCK_H + BUTTON_H + 4,
    };
    return {
      scale,
      vw,
      vh,
      portrait,
      slots,
      deck,
      weapon,
      killStep: KILL_STEP,
      table,
      runButton: { x: cx - 30, y: cardY + CARD_H + 6, w: 60, h: BUTTON_H },
      torches: [
        { x: table.x - 14, y: table.y - 2 },
        { x: table.x + table.w + 7, y: table.y - 2 },
      ],
    };
  }

  // portrait: room on top, deck + weapon row underneath
  const contentH = BLOCK_H * 2 + BUTTON_H + 16;
  const top = Math.round(HUD_H + Math.max(4, (vh - HUD_H - contentH) / 2));
  const roomX = Math.round(cx - ROOM_W / 2);
  const cardY = top + SPRITE_SPACE;
  const slots = [0, 1, 2, 3].map((i) => ({ x: roomX + i * (CARD_W + GAP), y: cardY }));
  const runButton = { x: cx - 30, y: cardY + CARD_H + 5, w: 60, h: BUTTON_H };
  const row2 = runButton.y + BUTTON_H + 6 + SPRITE_SPACE;
  const deck = { x: roomX, y: row2 };
  const weapon = { x: roomX + CARD_W + GAP + 10, y: row2 };
  const table = { x: roomX - 5, y: top + 8, w: ROOM_W + 10, h: row2 + CARD_H + 6 - (top + 8) };
  return {
    scale,
    vw,
    vh,
    portrait,
    slots,
    deck,
    weapon,
    killStep: KILL_STEP,
    table,
    runButton,
    torches: [],
  };
}
