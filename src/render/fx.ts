import { Container, Sprite, Texture, type Ticker } from 'pixi.js';
import { textImage } from '../art/font';
import { PALETTE as P } from '../art/palette';
import { freshTexture } from './textures';
import type { Tweener } from './tween';

interface Particle {
  s: Sprite;
  vx: number;
  vy: number;
  g: number;
  life: number;
  max: number;
}

/** Particles, floating numbers and screen shake. Units are art pixels. */
export class Fx {
  readonly layer = new Container();
  private parts: Particle[] = [];
  private shakeAmt = 0;
  /** Offset to apply to the world container for screen shake. */
  shakeX = 0;
  shakeY = 0;
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    ticker: Ticker,
    private tw: Tweener,
  ) {
    ticker.add((t) => this.tick(t.deltaMS / 1000));
  }

  /** Burst of square particles. */
  burst(
    x: number,
    y: number,
    color: string,
    n: number,
    opts: { speed?: number; up?: number; gravity?: number; life?: number; size?: number } = {},
  ) {
    const { speed = 40, up = 20, gravity = 90, life = 0.6, size = 1 } = opts;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(Texture.WHITE);
      s.tint = color;
      s.width = s.height = size;
      s.position.set(x, y);
      this.layer.addChild(s);
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({
        s,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - up,
        g: gravity,
        life: life * (0.6 + Math.random() * 0.4),
        max: life,
      });
    }
  }

  /** A single slow-rising mote (idle ambience). */
  mote(x: number, y: number, color: string) {
    const s = new Sprite(Texture.WHITE);
    s.tint = color;
    s.width = s.height = 1;
    s.position.set(x, y);
    this.layer.addChild(s);
    this.parts.push({
      s,
      vx: (Math.random() - 0.5) * 4,
      vy: -8 - Math.random() * 8,
      g: 0,
      life: 1.4,
      max: 1.4,
    });
  }

  /** Floating number such as "-7" or "+5". */
  async number(x: number, y: number, text: string, color: string) {
    const s = new Sprite(freshTexture(textImage(text, color, P.k)));
    s.anchor.set(0.5);
    s.scale.set(2);
    s.position.set(Math.round(x), Math.round(y));
    this.layer.addChild(s);
    await this.tw.run(700, (t) => {
      s.y = Math.round(y - 14 * t);
      s.scale.set(t < 0.15 ? 2 + (0.15 - t) * 6 : 2);
      s.alpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
    });
    s.destroy({ texture: true });
  }

  shake(amount: number) {
    if (this.reducedMotion) return;
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  private tick(dt: number) {
    if (this.shakeAmt > 0.2) {
      this.shakeX = Math.round((Math.random() * 2 - 1) * this.shakeAmt);
      this.shakeY = Math.round((Math.random() * 2 - 1) * this.shakeAmt);
      this.shakeAmt *= Math.pow(0.0005, dt);
    } else {
      this.shakeAmt = this.shakeX = this.shakeY = 0;
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.s.destroy();
        this.parts.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.alpha = Math.min(1, (p.life / p.max) * 2);
    }
  }
}
