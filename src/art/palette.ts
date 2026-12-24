/** Fixed retro palette. Each sprite character maps to one of these. */
export const PALETTE: Record<string, string> = {
  k: '#0d0a14', // outline / ink
  d: '#2b2140', // deep purple
  g: '#4a4458', // dark gray
  G: '#7d7a8a', // gray
  w: '#c9c4d6', // light gray
  W: '#f4f0e6', // bone white
  r: '#6b1a24', // dark red
  R: '#b3263b', // red
  o: '#e86a2b', // orange
  y: '#f2c14e', // gold
  Y: '#fff3a8', // pale yellow
  b: '#4b2e1f', // dark brown
  B: '#8a5a35', // brown
  t: '#c49163', // tan
  e: '#1f4d2b', // dark green
  E: '#3f8f3a', // green
  l: '#9bd34a', // lime
  n: '#1c2f5c', // navy
  u: '#2f6fb3', // blue
  c: '#59c7e0', // cyan
  p: '#5b2a7a', // purple
  P: '#a14bd1', // violet
  m: '#e07ab8', // pink
  s: '#8fa3b8', // steel
  S: '#d8e4ef', // bright steel
};

/**
 * Monster sprites use digits for "family" colors, swapped per suit:
 * 1 dark body, 2 mid body, 3 light body, 4 accent dark, 5 accent light, 6 eyes.
 */
export type FamilyPalette = Record<'1' | '2' | '3' | '4' | '5' | '6', string>;

/** Clubs: beasts of the wild depths. */
export const BEAST: FamilyPalette = {
  '1': PALETTE.e,
  '2': PALETTE.E,
  '3': PALETTE.l,
  '4': PALETTE.b,
  '5': PALETTE.t,
  '6': PALETTE.y,
};

/** Spades: the restless dead. */
export const UNDEAD: FamilyPalette = {
  '1': PALETTE.d,
  '2': PALETTE.G,
  '3': PALETTE.W,
  '4': PALETTE.p,
  '5': PALETTE.P,
  '6': PALETTE.c,
};
