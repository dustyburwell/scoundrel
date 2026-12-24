import { Application, Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import { PALETTE as P } from '../art/palette';
import {
  CARD_H,
  CARD_W,
  CIRCLE_CX,
  CIRCLE_CY,
  cardBack,
  floorTile,
  slotMark,
  tableSurface,
  torch,
} from '../art/tiles';
import { buildDungeonDeck, makeCard, type Card } from '../core/cards';
import { shuffle } from '../core/rng';
import type { GameEvent, GameState, Weapon } from '../core/game';
import { CardView } from './cardView';
import { Fx } from './fx';
import { computeLayout, type Layout, type Pt } from './layout';
import { freshTexture, texture } from './textures';
import { textImage } from '../art/font';
import { Tweener, ease } from './tween';

const Z_ROOM = 100;
const Z_WEAPON = 50;

export interface SceneHandlers {
  tap(slot: number): void;
  hover(slot: number | null): void;
}

/** The dungeon table: renders game state and plays event animations. */
export class Scene {
  readonly tw: Tweener;
  readonly fx: Fx;
  layout!: Layout;
  private world = new Container();
  private bg = new Container();
  private floor = new TilingSprite({ texture: texture('floor', floorTile) });
  private table = new Sprite();
  private torches: Sprite[] = [];
  private torchGlow = new Graphics();
  private slotMarks: Sprite[] = [];
  private cards = new Container();
  private deckPile = new Container();
  room: (CardView | null)[] = [null, null, null, null];
  weaponView: CardView | null = null;
  kills: CardView[] = [];
  private deckCount = 0;
  private time = 0;
  /** Called after any layout change so DOM overlays can follow. */
  onLayout: (l: Layout) => void = () => {};

  constructor(
    private app: Application,
    private handlers: SceneHandlers,
  ) {
    this.tw = new Tweener(app.ticker);
    this.fx = new Fx(app.ticker, this.tw);
    this.bg.addChild(this.floor, this.torchGlow, this.table);
    for (let i = 0; i < 2; i++) {
      const t = new Sprite(texture('torch0', () => torch(0)));
      this.torches.push(t);
      this.bg.addChild(t);
    }
    for (let i = 0; i < 4; i++) {
      const m = new Sprite(texture('slot', slotMark));
      this.slotMarks.push(m);
      this.bg.addChild(m);
    }
    this.cards.sortableChildren = true;
    this.world.addChild(this.bg, this.deckPile, this.cards, this.limitBadge, this.fx.layer);
    app.stage.addChild(this.world);
    app.ticker.add((t) => this.tick(t.deltaMS / 1000));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.app.renderer.resize(w, h);
    this.layout = computeLayout(w, h);
    const L = this.layout;
    this.world.scale.set(L.scale);
    this.floor.width = Math.ceil(L.vw) + 1;
    this.floor.height = Math.ceil(L.vh) + 1;
    this.table.texture?.destroy(true);
    this.table.texture = freshTexture(tableSurface(L.table.w, L.table.h));
    this.table.position.set(L.table.x, L.table.y);
    this.torches.forEach((t, i) => {
      const p = L.torches[i];
      t.visible = !!p;
      if (p) t.position.set(p.x, p.y);
    });
    this.slotMarks.forEach((m, i) => m.position.set(L.slots[i].x, L.slots[i].y));
    this.room.forEach((v, i) => v?.position.set(L.slots[i].x, L.slots[i].y));
    this.placeWeapon(false);
    this.drawDeck(this.deckCount);
    this.setWeaponLimit(this.lastKill);
    this.onLayout(L);
  }

  /** Card top-left (art px) → CSS px rect, for DOM overlays. */
  cssRect(p: Pt, w = CARD_W, h = CARD_H) {
    const s = this.layout.scale;
    return { x: p.x * s, y: p.y * s, w: w * s, h: h * s };
  }

  /** Snap to a state without animation (new game / resize). */
  sync(state: GameState) {
    this.stopShowcase();
    this.cards.removeChildren().forEach((c) => c.destroy());
    this.room = state.room.map((card, i) => (card ? this.makeRoomView(card, i) : null));
    this.weaponView = null;
    this.kills = [];
    if (state.weapon) this.setWeapon(state.weapon);
    this.drawDeck(state.deck.length);
    this.setWeaponLimit(state.weapon?.kills.at(-1)?.rank ?? null, state.rules.strictBinding);
  }

  private makeRoomView(card: Card, slot: number) {
    const v = new CardView(card);
    const p = this.layout.slots[slot];
    v.position.set(p.x, p.y);
    v.eventMode = 'static';
    v.cursor = 'pointer';
    v.on('pointertap', () => this.handlers.tap(slot));
    v.on('pointerover', () => this.handlers.hover(slot));
    v.on('pointerout', () => this.handlers.hover(null));
    v.zIndex = Z_ROOM;
    this.cards.addChild(v);
    return v;
  }

  private setWeapon(w: Weapon) {
    const v = new CardView(w.card);
    v.zIndex = Z_WEAPON;
    this.cards.addChild(v);
    this.weaponView = v;
    this.kills = w.kills.map((k, i) => {
      const kv = new CardView(k);
      kv.showFigure = false;
      kv.zIndex = Z_WEAPON - 1 - i;
      this.cards.addChild(kv);
      return kv;
    });
    this.placeWeapon(false);
  }

  private killPos(i: number): Pt {
    const L = this.layout;
    // Kills tuck behind the weapon, fanned right so each one's corner rank peeks out.
    return { x: L.weapon.x + 12 + i * L.killStep, y: L.weapon.y };
  }

  private placeWeapon(animate: boolean) {
    if (!this.layout) return;
    const L = this.layout;
    if (this.weaponView && !animate) this.weaponView.position.set(L.weapon.x, L.weapon.y);
    this.kills.forEach((k, i) => {
      const p = this.killPos(i);
      if (!animate) k.position.set(p.x, p.y);
    });
  }

  drawDeck(n: number) {
    this.deckCount = n;
    for (const c of this.deckPile.removeChildren())
      c.destroy({ texture: c instanceof Sprite && c.texture.label === 'fresh' });
    if (!this.layout) return;
    const { x, y } = this.layout.deck;
    if (n <= 0) return;
    const layers = Math.min(6, Math.ceil(n / 7));
    // the stack's edge: alternating card edges
    const edge = new Graphics();
    for (let i = 0; i < layers; i++)
      edge.rect(x, y + CARD_H - 2 - i, CARD_W, 1).fill(i % 2 ? P.p : P.d);
    this.deckPile.addChild(edge);
    const top = new Sprite(texture('back', cardBack));
    top.position.set(x, y - layers);
    this.deckPile.addChild(top);
    const count = new Sprite(freshTexture(textImage(String(n), P.Y, P.k)));
    count.anchor.set(0.5, 0);
    count.position.set(x + CARD_W / 2, y + CARD_H + 1);
    this.deckPile.addChild(count);
  }

  /** Top of the deck pile, where cards are dealt from. */
  private deckTop(): Pt {
    const { x, y } = this.layout.deck;
    return { x, y: y - Math.min(6, Math.ceil(this.deckCount / 7)) };
  }

  setHover(slot: number | null) {
    this.room.forEach((v, i) => v && (v.hovered = i === slot));
  }

  /* ------------------------------------------------------------ title showcase */

  private showcase: CardView[] = [];
  private showcaseTimer: number | null = null;

  /** Decorative summons idling on the table behind the title screen. */
  startShowcase() {
    if (this.showcaseTimer !== null) return;
    const L = this.layout;
    if (L.portrait) return; // the title fills a phone screen; no room for decor
    const spots = [L.slots[0], L.slots[3], L.weapon];
    const pool = shuffle(buildDungeonDeck(), Math.random);
    const summon = async (i: number) => {
      const v = new CardView(pool.pop() ?? makeCard('S', 14));
      v.eventMode = 'none';
      v.position.set(spots[i].x, spots[i].y);
      this.cards.addChild(v);
      this.showcase[i] = v;
      await v.materialize(this.tw);
    };
    spots.forEach((_, i) => setTimeout(() => summon(i), 300 + i * 350));
    let next = 0;
    this.showcaseTimer = window.setInterval(async () => {
      const i = next++ % spots.length;
      const old = this.showcase[i];
      if (!old) return;
      await old.dematerialize(this.tw, 300);
      old.destroy();
      if (this.showcaseTimer !== null) await summon(i);
    }, 2600);
  }

  stopShowcase() {
    if (this.showcaseTimer !== null) clearInterval(this.showcaseTimer);
    this.showcaseTimer = null;
    for (const v of this.showcase) if (v && !v.destroyed) v.destroy();
    this.showcase = [];
  }

  setHint(slot: number | null) {
    this.room.forEach((v, i) => v && (v.hinted = i === slot));
    if (this.weaponView) this.weaponView.hinted = false;
  }

  setSelected(slot: number | null) {
    this.room.forEach((v, i) => v && (v.selected = i === slot));
  }

  /** Small "<N" badge under the weapon showing what it can still strike. */
  private limitBadge = new Sprite();
  private lastKill: number | null = null;
  private strictLimit = true;
  setWeaponLimit(lastKill: number | null, strict = this.strictLimit) {
    const L = this.layout;
    this.lastKill = lastKill;
    this.strictLimit = strict;
    if (this.limitBadge.texture?.label === 'fresh') this.limitBadge.texture.destroy(true);
    if (lastKill === null || !this.weaponView) {
      this.limitBadge.visible = false;
      return;
    }
    const label = `${strict ? '<' : '≤'}${({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[lastKill] ?? lastKill}`;
    this.limitBadge.texture = freshTexture(textImage(label, P.c, P.k));
    this.limitBadge.visible = true;
    this.limitBadge.anchor.set(0.5, 0);
    this.limitBadge.position.set(L.weapon.x + CARD_W / 2, L.weapon.y + CARD_H + 2);
  }

  setDimmed(dimmed: boolean[]) {
    this.room.forEach((v, i) => v && (v.dimmed = dimmed[i]));
  }

  /* ------------------------------------------------------------ animation */

  private async slide(v: Container, to: Pt, ms: number, e = ease.outCubic) {
    const from = { x: v.x, y: v.y };
    await this.tw.run(
      ms,
      (t) => {
        v.x = Math.round(from.x + (to.x - from.x) * t);
        v.y = Math.round(from.y + (to.y - from.y) * t);
      },
      e,
    );
  }

  /** Play a batch of events from one action, in order. */
  async play(events: GameEvent[], state: GameState) {
    const deals = events.filter((e) => e.type === 'deal');
    for (const e of events) {
      if (e.type === 'deal') continue;
      await this.playOne(e);
    }
    if (deals.length)
      await this.deal(
        deals.map((d) => ({ slot: d.slot, card: d.card })),
        state.deck.length,
      );
  }

  async deal(items: { slot: number; card: Card }[], deckAfter: number) {
    let remaining = this.deckCount;
    const arrivals: Promise<void>[] = [];
    for (const { slot, card } of items) {
      const v = this.makeRoomView(card, slot);
      this.room[slot] = v;
      v.manifest = 0;
      v.glow = 0;
      const from = this.deckTop();
      v.position.set(from.x, from.y);
      this.drawDeck(--remaining);
      const target = this.layout.slots[slot];
      arrivals.push(
        this.slide(v, target, 200).then(async () => {
          this.fx.burst(target.x + CIRCLE_CX, target.y + CIRCLE_CY, v.color, 6, {
            speed: 20,
            up: 10,
            gravity: 0,
            life: 0.4,
          });
          await v.materialize(this.tw);
        }),
      );
      this.sfx('deal');
      await this.tw.wait(70);
    }
    this.drawDeck(deckAfter);
    await Promise.all(arrivals);
  }

  private async playOne(e: GameEvent) {
    switch (e.type) {
      case 'fight':
        return e.mode === 'weapon'
          ? this.weaponFight(e.slot, e.damage)
          : this.fistFight(e.slot, e.damage);
      case 'equip':
        return this.equip(e.slot);
      case 'heal':
        return this.heal(e.slot, e.amount);
      case 'wastePotion':
        return this.waste(e.slot);
      case 'run':
        return this.flee();
      case 'roomCleared':
        this.sfx('clear');
        this.onRoomCleared(e.roomNumber);
        return;
      case 'won':
        return this.victoryFx();
      default:
        return;
    }
  }

  private center(v: CardView): Pt {
    return { x: v.x + CIRCLE_CX, y: v.y + CIRCLE_CY - 10 };
  }

  private hurt(at: Pt, damage: number) {
    if (damage > 0) {
      this.fx.number(at.x, at.y - 8, `-${damage}`, P.R);
      this.fx.shake(Math.min(6, 1 + damage / 3));
      this.fx.burst(at.x, at.y, P.R, 4 + damage, { speed: 50, up: 30 });
      this.onHurt(damage);
    } else {
      this.fx.number(at.x, at.y - 8, '0', P.W);
    }
  }

  private async fistFight(slot: number, damage: number) {
    const v = this.room[slot]!;
    this.room[slot] = null;
    const home = { x: v.x, y: v.y };
    // the monster lunges at you
    this.sfx('lunge');
    await this.tw.run(110, (t) => (v.lift = -6 * t), ease.inQuad);
    this.sfx('hit');
    this.hurt(this.center(v), damage);
    v.flash(this.tw);
    await this.tw.run(140, (t) => (v.lift = -6 * (1 - t)));
    // you beat it down
    this.fx.burst(home.x + CIRCLE_CX, home.y + CIRCLE_CY - 6, P.W, 8, { speed: 30 });
    await v.dematerialize(this.tw);
    await this.discard(v);
  }

  private async weaponFight(slot: number, damage: number) {
    const v = this.room[slot]!;
    this.room[slot] = null;
    const w = this.weaponView!;
    const wHome = { x: w.x, y: w.y };
    const target = this.center(v);
    // weapon figure strikes at the monster
    const dx = v.x - w.x;
    const dy = v.y - w.y;
    this.sfx('lunge');
    await this.tw.run(
      120,
      (t) => {
        w.x = Math.round(wHome.x + dx * 0.8 * t);
        w.y = Math.round(wHome.y + dy * 0.8 * t);
      },
      ease.inQuad,
    );
    this.sfx('slash');
    this.slashFx(target);
    v.flash(this.tw);
    this.hurt(target, damage);
    await this.tw.run(160, (t) => {
      w.x = Math.round(wHome.x + dx * 0.8 * (1 - t));
      w.y = Math.round(wHome.y + dy * 0.8 * (1 - t));
    });
    await v.dematerialize(this.tw, 180);
    // the slain card joins the weapon's stack
    const p = this.killPos(this.kills.length);
    v.showFigure = false;
    v.eventMode = 'none';
    this.kills.push(v);
    await this.slide(v, p, 220);
    v.zIndex = Z_WEAPON - this.kills.length;
  }

  private slashFx(at: Pt) {
    const g = new Graphics();
    for (let i = -6; i <= 6; i++) g.rect(at.x + i, at.y - i, 1, 1).fill(P.W);
    this.fx.layer.addChild(g);
    this.tw.run(160, (t) => (g.alpha = 1 - t)).then(() => g.destroy());
    this.fx.burst(at.x, at.y, P.S, 8, { speed: 45, up: 10 });
  }

  private async equip(slot: number) {
    const v = this.room[slot]!;
    this.room[slot] = null;
    const old = this.weaponView;
    const oldKills = this.kills;
    this.weaponView = v;
    this.kills = [];
    v.eventMode = 'none';
    v.hovered = false;
    if (old) {
      for (const c of [old, ...oldKills]) {
        this.tw
          .run(220, (t) => {
            c.alpha = 1 - t;
            c.y += 1;
          })
          .then(() => c.destroy());
      }
    }
    this.sfx('equip');
    await this.slide(v, this.layout.weapon, 260, ease.outBack);
    v.zIndex = Z_WEAPON;
    this.fx.burst(v.x + CIRCLE_CX, v.y + CIRCLE_CY - 8, P.c, 10, {
      speed: 30,
      up: 10,
      gravity: 20,
    });
  }

  private async heal(slot: number, amount: number) {
    const v = this.room[slot]!;
    this.room[slot] = null;
    const at = this.center(v);
    this.sfx('heal');
    await this.tw.run(260, (t) => (v.lift = 8 * t));
    for (let i = 0; i < 3; i++)
      this.fx.burst(at.x, at.y - 6, i % 2 ? P.m : P.W, 5, {
        speed: 25,
        up: 25,
        gravity: -10,
        life: 0.8,
      });
    this.fx.number(at.x, at.y - 14, `+${amount}`, P.l);
    this.onHeal(amount);
    await v.dematerialize(this.tw, 200);
    await this.discard(v);
  }

  private async waste(slot: number) {
    const v = this.room[slot]!;
    this.room[slot] = null;
    const at = this.center(v);
    this.sfx('shatter');
    this.fx.burst(at.x, at.y, P.R, 12, { speed: 50, up: 20 });
    this.fx.burst(at.x, at.y, P.w, 6, { speed: 40, up: 20 });
    await v.dematerialize(this.tw, 120);
    await this.discard(v);
  }

  private async flee() {
    this.sfx('flee');
    const views = this.room.filter((v): v is CardView => !!v);
    this.room = [null, null, null, null];
    await Promise.all(views.map((v) => v.dematerialize(this.tw, 150)));
    const to = this.deckTop();
    await Promise.all(
      views.map(async (v, i) => {
        await this.tw.wait(i * 50);
        await this.slide(v, to, 220, ease.inQuad);
        v.destroy();
      }),
    );
  }

  private async victoryFx() {
    const L = this.layout;
    for (let i = 0; i < 6; i++) {
      const x = L.table.x + Math.random() * L.table.w;
      const y = L.table.y + Math.random() * L.table.h * 0.6;
      this.fx.burst(x, y, i % 2 ? P.y : P.Y, 14, { speed: 60, up: 40, gravity: 60, life: 1.1 });
      await this.tw.wait(90);
    }
  }

  private async discard(v: CardView) {
    v.eventMode = 'none';
    await this.tw.run(180, (t) => {
      v.alpha = 1 - t;
      v.y = Math.round(v.y + t * 2);
    });
    v.destroy();
  }

  /** Hooks for HUD/audio reactions. */
  onHurt: (damage: number) => void = () => {};
  onRoomCleared: (room: number) => void = () => {};
  onHeal: (amount: number) => void = () => {};
  sfx: (name: string) => void = () => {};

  private tick(dt: number) {
    this.time += dt;
    this.world.position.set(this.fx.shakeX * this.layout.scale, this.fx.shakeY * this.layout.scale);
    for (const v of this.room) v?.update(this.time);
    this.weaponView?.update(this.time);
    for (const k of this.kills) k.update(this.time);
    for (const v of this.showcase) if (v && !v.destroyed) v.update(this.time);
    // torches
    const tick = Math.floor(this.time * 10);
    const f = tick % 3;
    if (tick !== this.torchTick) {
      this.torchTick = tick;
      this.drawTorches(f);
    }
    this.ambient(dt);
  }

  private torchTick = -1;
  private drawTorches(f: number) {
    this.torchGlow.clear();
    this.torches.forEach((t, i) => {
      if (!t.visible) return;
      t.texture = texture(`torch${(f + i) % 3}`, () => torch((f + i) % 3));
      const flicker = 0.08 + Math.random() * 0.03;
      for (let r = 4; r >= 1; r--)
        this.torchGlow.circle(t.x + 3, t.y + 3, r * 12).fill({ color: P.o, alpha: flicker / r });
    });
  }

  /** Ambient motes rising from summoning circles. */
  private ambient(dt: number) {
    if (Math.random() < dt * 3) {
      const live = this.room.filter((v): v is CardView => !!v && v.manifest >= 1);
      const v = live[Math.floor(Math.random() * live.length)];
      if (v) this.fx.mote(v.x + CIRCLE_CX + (Math.random() - 0.5) * 18, v.y + CIRCLE_CY, v.color);
    }
  }
}
