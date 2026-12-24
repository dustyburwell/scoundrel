import { Container, Graphics, Rectangle, Sprite, type Texture } from 'pixi.js';
import { cardFrames } from '../art/cardArt';
import { PALETTE as P } from '../art/palette';
import {
  CARD_H,
  CARD_W,
  CIRCLE_CX,
  CIRCLE_CY,
  KIND_COLOR,
  cardBack,
  cardFace,
  runeCircle,
} from '../art/tiles';
import { kindOf, type Card } from '../core/cards';
import { SPRITE_SPACE } from './layout';
import { texture } from './textures';
import type { Tweener } from './tween';

const CIRCLE_FRAMES = 12;
/** Summoned figures are projected at double pixel size. */
export const FIGURE_SCALE = 2;
const circleTextures = (): Texture[] =>
  Array.from({ length: CIRCLE_FRAMES }, (_, i) =>
    texture(`circle${i}`, () => runeCircle(i / CIRCLE_FRAMES)),
  );

/**
 * A card lying on the table with its creature/item summoned above it.
 * The container origin is the card's top-left corner.
 */
export class CardView extends Container {
  readonly face: Sprite;
  readonly circle: Sprite;
  readonly beam = new Graphics();
  readonly shadow = new Graphics();
  /** Holds the summoned sprite; positioned at the circle center. */
  readonly summon = new Container();
  readonly figure: Sprite;
  private frames: Texture[];
  private circleTex = circleTextures();
  private phase = Math.random() * Math.PI * 2;
  private reveal = new Graphics();
  /** 0..1: how materialized the summoned figure is. */
  manifest = 1;
  /** 0..1: rune glow strength. */
  glow = 1;
  hovered = false;
  /** Card whose action popup is open. */
  selected = false;
  /** Tutorial pointer: pulsing gold outline. */
  hinted = false;
  dimmed = false;
  /** Eased hover/selection float, separate from animation `lift`. */
  private hoverLift = 0;
  /** 0..1 press squash, decays each frame. */
  squash = 0;
  private outline = new Graphics();
  /** Extra upward float in art px (e.g. on hover). */
  lift = 0;
  /** Whether to show the floating figure at all (kills stacks don't). */
  showFigure = true;
  readonly color: string;

  constructor(
    readonly card: Card,
    faceUp = true,
  ) {
    super();
    this.color = KIND_COLOR[kindOf(card)];
    this.face = new Sprite(
      faceUp ? texture(`face:${card.id}`, () => cardFace(card)) : texture('back', cardBack),
    );
    this.circle = new Sprite(this.circleTex[0]);
    this.circle.anchor.set(0.5);
    this.circle.position.set(CIRCLE_CX, CIRCLE_CY);
    this.circle.tint = this.color;
    this.circle.blendMode = 'add';

    this.shadow.position.set(CIRCLE_CX, CIRCLE_CY);
    this.beam.blendMode = 'add';
    this.beam.position.set(CIRCLE_CX, CIRCLE_CY);

    this.frames = cardFrames(card).map((img, i) => texture(`fig:${card.id}:${i}`, () => img));
    this.figure = new Sprite(this.frames[0]);
    this.figure.anchor.set(0.5, 1);
    this.figure.scale.set(FIGURE_SCALE);
    this.summon.position.set(CIRCLE_CX, CIRCLE_CY + 2);
    this.summon.addChild(this.figure);
    this.summon.mask = this.reveal;

    this.addChild(
      this.outline,
      this.face,
      this.shadow,
      this.circle,
      this.beam,
      this.summon,
      this.reveal,
    );
    this.outline.visible = false;
    this.outline
      .rect(-1, -1, CARD_W + 2, CARD_H + 1)
      .stroke({ color: 0xffffff, width: 1, alignment: 1 });
    this.on('pointerdown', () => (this.squash = 1));
    this.hitArea = new Rectangle(0, -SPRITE_SPACE, CARD_W, SPRITE_SPACE + CARD_H);
  }

  /** Per-frame animation. `time` in seconds. */
  update(time: number) {
    const k = this.glow;
    const frame = Math.floor(time * 6 + this.phase * 3) % CIRCLE_FRAMES;
    this.circle.texture = this.circleTex[frame];
    this.circle.alpha = k * (this.hovered ? 1 : 0.75 + Math.sin(time * 3 + this.phase) * 0.15);
    this.circle.visible = this.showFigure && k > 0.01;

    const bob = Math.round(Math.sin(time * 2.2 + this.phase) * 1.5);
    const h = this.figure.texture.height * FIGURE_SCALE;
    const focus = (this.hovered || this.selected) && !this.dimmed;
    this.hoverLift += ((focus ? 4 : 0) - this.hoverLift) * 0.25;
    this.squash *= 0.82;
    this.figure.scale.set(
      FIGURE_SCALE * (1 + this.squash * 0.08),
      FIGURE_SCALE * (1 - this.squash * 0.12),
    );
    this.figure.y = Math.round(-4 - this.lift - this.hoverLift) + bob;
    this.outline.visible = (focus || this.hinted) && this.showFigure;
    if (this.outline.visible) {
      this.outline.tint = this.hinted && !focus ? 0xf2c14e : this.color;
      this.outline.alpha = this.selected ? 1 : 0.55 + Math.sin(time * (this.hinted ? 5 : 8)) * 0.35;
    }
    if (this.frames.length > 1) {
      this.figure.texture = this.frames[Math.floor(time * 2 + this.phase) % this.frames.length];
    }
    this.summon.visible = this.showFigure && this.manifest > 0;

    // materialize from the bottom up
    const shown = Math.ceil((h + 8) * this.manifest);
    if (shown !== this.last.shown) {
      this.last.shown = shown;
      this.reveal
        .clear()
        .rect(CIRCLE_CX - 40, CIRCLE_CY + 2 - shown, 80, shown + 2)
        .fill(0xffffff);
    }

    // shadow under the figure shrinks as it floats higher
    const sw = Math.max(
      4,
      Math.round(
        Math.min(26, this.figure.texture.width * FIGURE_SCALE) * 0.4 - (bob + this.lift) * 0.5,
      ),
    );
    const sa = this.showFigure ? Math.round(this.manifest * 10) : 0;
    if (sw !== this.last.sw || sa !== this.last.sa) {
      this.last.sw = sw;
      this.last.sa = sa;
      this.shadow.clear();
      if (sa > 0) this.shadow.ellipse(0, 0, sw, 2).fill({ color: P.k, alpha: 0.045 * sa });
    }

    // light beam rising from the circle
    const a = this.showFigure && k > 0.01 ? Math.round((focus ? 0.22 : 0.1) * k * 100) / 100 : 0;
    if (a !== this.last.beam) {
      this.last.beam = a;
      this.beam.clear();
      for (let i = 0; i < 4; i++) {
        const bh = 8 + i * 10;
        this.beam.rect(-10 + i * 2, -bh, 20 - i * 4, bh).fill({ color: this.color, alpha: a });
      }
    }

    this.face.tint = this.dimmed ? 0x7a7088 : 0xffffff;
    this.figure.tint = this.flashT > 0 ? 0xffffff : this.dimmed ? 0x8a8098 : 0xffffff;
    this.figure.alpha = this.dimmed ? 0.65 : 1;
    if (this.flashT > 0) this.figure.blendMode = 'add';
    else this.figure.blendMode = 'normal';
  }

  /** Last drawn values, so Graphics are only rebuilt when they change. */
  private last = { shown: -1, sw: -1, sa: -1, beam: -1 };

  /** Brief white flash (on hit). */
  flashT = 0;
  async flash(tw: Tweener, ms = 90) {
    this.flashT = 1;
    await tw.wait(ms);
    this.flashT = 0;
  }

  /** Summon: circle ignites, beam flares, figure materializes from the bottom up. */
  async materialize(tw: Tweener) {
    this.manifest = 0;
    this.glow = 0;
    await tw.run(140, (t) => (this.glow = t * 1.6));
    await tw.run(
      260,
      (t) => (this.manifest = t),
      (t) => t,
    );
    await tw.run(160, (t) => (this.glow = 1.6 - 0.6 * t));
  }

  /** Dissolve the figure downward into the circle. */
  async dematerialize(tw: Tweener, ms = 220) {
    await tw.run(ms, (t) => {
      this.manifest = 1 - t;
      this.glow = 1 - t * 0.8;
    });
  }
}
