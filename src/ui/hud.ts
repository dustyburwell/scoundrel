import { iconDataUrl, type IconName } from '../art/icons';
import { cardName } from '../art/cardArt';
import { kindOf, rankLabel, SUIT_SYMBOL, type Card } from '../core/cards';
import { MAX_HP, canRun, type GameState } from '../core/game';
import { limitText } from '../core/options';
import type { CardOption } from '../core/options';
import type { Layout } from '../render/layout';
import { CARD_H, CARD_W } from '../art/tiles';

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  html = '',
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

const iconCache = new Map<string, string>();
export function icon(name: IconName, cls = 'icon') {
  const key = name;
  let url = iconCache.get(key);
  if (!url) {
    url = iconDataUrl(name, 4);
    iconCache.set(key, url);
  }
  return `<img class="${cls}" src="${url}" alt="" draggable="false">`;
}

export function cardTitle(card: Card) {
  return `${cardName(card)} <span class="dim">${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}</span>`;
}

export interface HudHandlers {
  flee(): void;
  menu(): void;
  choose(option: CardOption): void;
  cancel(): void;
}

/** DOM heads-up display layered over the Pixi canvas. */
export class Hud {
  readonly root = el('div', 'hud-layer');
  private bar = el('div', 'hud-bar');
  private hpFill = el('div', 'hp-fill');
  private hpGhost = el('div', 'hp-ghost');
  private hpText = el('span', 'hp-text');
  private hpBox = el('div', 'hud-hp');
  private weapon = el('div', 'hud-chip hud-weapon');
  private deck = el('div', 'hud-chip');
  private roomNo = el('div', 'hud-chip');
  private potion = el('div', 'hud-chip hud-potion');
  private menuBtn = el('button', 'btn icon-btn');
  readonly fleeBtn = el('button', 'btn flee-btn');
  private tip = el('div', 'tooltip');
  private popup = el('div', 'popup');
  private flashEl = el('div', 'screen-flash');
  private coach = el('div', 'coach');
  /** Keyboard hints (1–4) under each room slot. */
  private slotKeys = [1, 2, 3, 4].map((n) => el('kbd', 'slot-key', String(n)));
  private shownHp = MAX_HP;
  maxHp = MAX_HP;
  private layout!: Layout;

  constructor(
    parent: HTMLElement,
    private h: HudHandlers,
  ) {
    const meter = el('div', 'hp-meter');
    meter.append(this.hpGhost, this.hpFill);
    this.hpBox.innerHTML = icon('heart');
    this.hpBox.append(meter, this.hpText);
    this.menuBtn.innerHTML = icon('menu');
    this.menuBtn.title = 'Menu';
    this.menuBtn.onclick = () => this.h.menu();
    const spacer = el('div', 'spacer');
    this.bar.append(
      this.hpBox,
      this.weapon,
      spacer,
      this.potion,
      this.deck,
      this.roomNo,
      this.menuBtn,
    );
    this.fleeBtn.onclick = () => this.h.flee();
    this.root.append(
      this.flashEl,
      this.coach,
      this.bar,
      this.fleeBtn,
      ...this.slotKeys,
      this.tip,
      this.popup,
    );
    parent.append(this.root);
    this.popup.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  setLayout(L: Layout) {
    this.layout = L;
    document.documentElement.style.setProperty('--px', `${L.scale}px`);
    // VT323 stays crisp in 4px steps; aim for ~8 art pixels of text height
    const fs = Math.max(16, Math.round((L.scale * 8) / 4) * 4);
    document.documentElement.style.setProperty('--fs', `${fs}px`);
    // menus use the same pixel grid, capped so the title screen (~265 art px tall) fits the window
    const step = (window.devicePixelRatio || 1) >= 2 ? 0.5 : 1;
    const fit = Math.max(1, Math.floor(window.innerHeight / 265 / step) * step);
    // never below 2x: on short landscape phones a little scrolling beats unreadable text
    const ui = Math.min(L.scale, Math.max(2, fit));
    document.documentElement.style.setProperty('--ui-px', `${ui}px`);
    document.documentElement.style.setProperty(
      '--ui-fs',
      `${Math.max(16, Math.round((ui * 8) / 4) * 4)}px`,
    );
    requestAnimationFrame(() => this.placeCoach());
    const r = L.runButton;
    Object.assign(this.fleeBtn.style, {
      left: `${(r.x + r.w / 2) * L.scale}px`,
      top: `${r.y * L.scale}px`,
    });
    this.slotKeys.forEach((k, i) => {
      k.style.left = `${(L.slots[i].x + 19) * L.scale}px`;
      k.style.top = `${(L.slots[i].y + 27) * L.scale}px`;
    });
    this.hidePopup();
    this.hideTip();
  }

  visible(on: boolean) {
    this.root.classList.toggle('hidden', !on);
  }

  render(s: GameState) {
    this.maxHp = s.rules.maxHp;
    this.hpBox.style.setProperty('--hpmax', String(this.maxHp));
    this.setHp(s.hp);
    const w = s.weapon;
    if (w) {
      const last = w.kills.at(-1);
      this.weapon.innerHTML = `${icon('sword')}<b>${w.card.rank}</b>${
        last
          ? `<span class="dim"> hits&nbsp;${s.rules.strictBinding ? '&lt;' : '≤'}${rankLabel(last.rank)}</span>`
          : '<span class="dim"> fresh</span>'
      }`;
      this.weapon.title = `${cardName(w.card)} (${w.card.rank}). ${
        last ? `Can only strike foes ${limitText(s, last.rank)}.` : 'Can strike any foe.'
      }`;
    } else {
      this.weapon.innerHTML = `${icon('shield')}<span class="dim">unarmed</span>`;
      this.weapon.title = 'No weapon: all fights are bare-handed.';
    }
    this.deck.innerHTML = `${icon('deck')}<b>${s.deck.length}</b>`;
    this.deck.title = `${s.deck.length} cards left in the dungeon`;
    this.roomNo.innerHTML = `${icon('door')}<b>${s.roomNumber}</b>`;
    this.roomNo.title = `Room ${s.roomNumber}`;
    this.potion.innerHTML = icon(s.potionUsedThisRoom ? 'potionUsed' : 'potion');
    this.potion.title = s.potionUsedThisRoom
      ? 'Potion already drunk this room'
      : 'A potion may be drunk this room';
    this.potion.classList.toggle('used', s.potionUsedThisRoom);

    const run = canRun(s);
    this.fleeBtn.innerHTML = `${icon('flee')}<span>Flee</span><kbd>R</kbd>`;
    this.fleeBtn.disabled = !run.ok;
    this.fleeBtn.title = run.ok ? 'Flee: send this room to the bottom of the deck' : run.reason!;
  }

  setHp(hp: number) {
    const prev = this.shownHp;
    this.shownHp = hp;
    const pct = Math.max(0, hp) / this.maxHp;
    this.hpFill.style.width = `${pct * 100}%`;
    if (hp < prev) {
      this.hpGhost.style.transition = 'none';
      this.hpGhost.style.width = `${(Math.max(0, prev) / this.maxHp) * 100}%`;
      requestAnimationFrame(() => {
        this.hpGhost.style.transition = '';
        this.hpGhost.style.width = `${pct * 100}%`;
      });
    } else this.hpGhost.style.width = `${pct * 100}%`;
    this.hpText.textContent = `${Math.max(0, hp)}/${this.maxHp}`;
    this.hpBox.classList.toggle('low', hp <= Math.ceil(this.maxHp / 4));
    if (hp !== prev) this.bump(this.hpBox, hp < prev ? 'hurt' : 'healed');
  }

  private bump(e: HTMLElement, cls: string) {
    e.classList.remove('hurt', 'healed');
    void e.offsetWidth;
    e.classList.add(cls);
  }

  flash(kind: 'hurt' | 'heal') {
    this.flashEl.className = 'screen-flash';
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add(kind);
  }

  private anchor(slotPos: { x: number; y: number }) {
    const s = this.layout.scale;
    return { x: (slotPos.x + 19) * s, top: (slotPos.y - 36) * s, bottom: (slotPos.y + 26) * s };
  }

  showTip(card: Card, slotPos: { x: number; y: number }, options: CardOption[]) {
    const best = options.find((o) => o.legal) ?? options[0];
    const kind = kindOf(card);
    const lines = options
      .map(
        (o) =>
          `<div class="${o.legal ? '' : 'bad'}">${options.length > 1 ? `<b>${o.label}:</b> ` : ''}${o.legal ? o.detail : (o.reason ?? o.detail)}</div>`,
      )
      .join('');
    this.tip.innerHTML = `<div class="tip-title ${kind}">${cardTitle(card)}</div>${lines}`;
    this.tip.classList.toggle('blocked', !best?.legal);
    const a = this.anchor(slotPos);
    this.tip.style.left = `${a.x}px`;
    this.tip.style.top = `${a.top}px`;
    this.tip.classList.add('show');
  }

  hideTip() {
    this.tip.classList.remove('show');
  }

  get popupOpen() {
    return this.popup.classList.contains('show');
  }

  /** Action chooser above a card. */
  showPopup(card: Card, slotPos: { x: number; y: number }, options: CardOption[]) {
    this.hideTip();
    this.popup.innerHTML = '';
    const title = el('div', `tip-title ${kindOf(card)}`, cardTitle(card));
    this.popup.append(title);
    for (const o of options) {
      const b = el('button', `btn choice ${o.legal ? '' : 'illegal'}`);
      const ic: IconName =
        o.label === 'Weapon'
          ? 'sword'
          : o.label === 'Fists'
            ? 'skull'
            : o.label === 'Equip'
              ? 'sword'
              : 'potion';
      const delta =
        o.hpDelta < 0
          ? `<b class="neg">${o.hpDelta}</b>`
          : o.hpDelta > 0
            ? `<b class="pos">+${o.hpDelta}</b>`
            : `<b>±0</b>`;
      b.innerHTML = `${icon(ic)}<span>${o.label}</span>${delta}<kbd>${o.label[0]}</kbd>`;
      b.title = o.legal ? o.detail : (o.reason ?? '');
      b.disabled = !o.legal;
      b.onclick = () => this.h.choose(o);
      this.popup.append(b);
      if (!o.legal && o.reason) this.popup.append(el('div', 'reason', o.reason));
    }
    const note = options.find((o) => o.legal)?.detail;
    if (note) this.popup.append(el('div', 'reason', note));
    const a = this.anchor(slotPos);
    this.popup.style.left = `${a.x}px`;
    this.popup.style.top = `${a.top}px`;
    this.popup.classList.add('show');
  }

  hidePopup() {
    this.popup.classList.remove('show');
  }

  /** Tutorial coach panel; null hides it. */
  setCoach(html: string | null, onSkip?: () => void, step = 0, total = 0) {
    this.coach.classList.toggle('show', html !== null);
    if (html === null) return;
    this.coach.innerHTML = `<div class="coach-head"><span>Tutorial ${step}/${total}</span></div><div class="coach-text">${html}</div>`;
    const skip = el('button', 'btn coach-skip', 'Skip');
    skip.onclick = () => onSkip?.();
    this.coach.querySelector('.coach-head')!.append(skip);
    this.coach.classList.remove('pop');
    this.placeCoach(); // measure before the slide-in animation offsets it
    void this.coach.offsetWidth;
    this.coach.classList.add('pop');
  }

  /**
   * The coach sits at the bottom unless it would hide the cards or the Flee button
   * (short landscape screens), in which case it moves to the top. It never takes taps
   * either way, apart from its Skip button.
   */
  placeCoach() {
    const L = this.layout;
    if (!L || !this.coach.classList.contains('show')) return;
    this.coach.classList.remove('top');
    const anim = this.coach.classList.contains('pop');
    this.coach.classList.remove('pop');
    const box = this.coach.getBoundingClientRect();
    if (anim) this.coach.classList.add('pop');
    const origin = this.root.getBoundingClientRect();
    const S = L.scale;
    const keep = [
      this.fleeBtn.getBoundingClientRect(),
      ...L.slots.map(
        (p) => new DOMRect(origin.left + p.x * S, origin.top + p.y * S, CARD_W * S, CARD_H * S),
      ),
    ];
    const hits = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    if (keep.some((r) => hits(box, r))) this.coach.classList.add('top');
  }

  hintFlee(on: boolean) {
    this.fleeBtn.classList.toggle('hint', on);
  }

  toast(text: string, kind: 'bad' | 'good' = 'bad') {
    const t = el('div', `toast ${kind}`, text);
    this.root.append(t);
    setTimeout(() => t.remove(), 1600);
  }
}
