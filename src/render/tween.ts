import type { Ticker } from 'pixi.js';

export type Ease = (t: number) => number;
export const ease = {
  linear: (t: number) => t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inQuad: (t: number) => t * t,
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  outBack: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
};

interface Active {
  elapsed: number;
  duration: number;
  update: (t: number) => void;
  resolve: () => void;
}

/**
 * Minimal tween runner on the Pixi ticker. `speed` > 1 fast-forwards everything,
 * which is how player input skips animations.
 */
export class Tweener {
  private active = new Set<Active>();
  speed = 1;

  constructor(ticker: Ticker) {
    ticker.add((t) => this.tick(t.deltaMS));
  }

  get busy() {
    return this.active.size > 0;
  }

  /** Run `update(eased t)` over `ms`. Resolves when complete. */
  run(ms: number, update: (t: number) => void, e: Ease = ease.outQuad): Promise<void> {
    return new Promise((resolve) => {
      if (ms <= 0) {
        update(1);
        resolve();
        return;
      }
      this.active.add({ elapsed: 0, duration: ms, update: (t) => update(e(t)), resolve });
    });
  }

  /** Tween numeric props of an object (supports nested via getter/setter objects). */
  to<T extends object>(target: T, props: Partial<Record<keyof T, number>>, ms: number, e?: Ease) {
    const start: Record<string, number> = {};
    for (const k in props) start[k] = (target as Record<string, number>)[k];
    return this.run(
      ms,
      (t) => {
        for (const k in props) {
          const end = props[k] as number;
          (target as Record<string, number>)[k] = start[k] + (end - start[k]) * t;
        }
      },
      e,
    );
  }

  wait(ms: number) {
    return this.run(ms, () => {});
  }

  /** Finish everything immediately. */
  flush() {
    const all = [...this.active];
    this.active.clear();
    for (const a of all) {
      safely(() => a.update(1));
      a.resolve();
    }
  }

  private tick(dt: number) {
    for (const a of [...this.active]) {
      a.elapsed += dt * this.speed;
      const t = Math.min(1, a.elapsed / a.duration);
      // a tween whose target was destroyed (e.g. a run left mid-animation) must not stall the rest
      if (!safely(() => a.update(t)) || t >= 1) {
        this.active.delete(a);
        a.resolve();
      }
    }
  }
}

function safely(fn: () => void) {
  try {
    fn();
    return true;
  } catch (err) {
    if (import.meta.env.DEV) console.warn('tween dropped:', err);
    return false;
  }
}
