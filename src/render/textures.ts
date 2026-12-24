import { Texture } from 'pixi.js';
import { toCanvas, type PixelImage } from '../art/sprite';

const cache = new Map<string, Texture>();

/** Convert a pixel image to a nearest-filtered texture, cached by key. */
export function texture(key: string, make: () => PixelImage): Texture {
  let t = cache.get(key);
  if (!t) {
    t = Texture.from(toCanvas(make()));
    t.source.scaleMode = 'nearest';
    cache.set(key, t);
  }
  return t;
}

/** Uncached texture (for images that change with layout size). */
export function freshTexture(img: PixelImage): Texture {
  const t = Texture.from(toCanvas(img));
  t.label = 'fresh';
  t.source.scaleMode = 'nearest';
  return t;
}
