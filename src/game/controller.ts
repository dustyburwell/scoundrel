import type { Application } from 'pixi.js';
import { audio } from '../audio/audio';
import { kindOf, makeCard, type Card, type Suit } from '../core/cards';
import { RULES, newGame, newGameFromDeck, step, type Action, type GameState } from '../core/game';
import { cardOptions, legalActions, type CardOption } from '../core/options';
import { randomSeed } from '../core/rng';
import { dailySeed, dateKey } from '../core/seed';
import type { RunInfo } from '../ui/screens';
import { TUTORIAL, TUTORIAL_DECK, matches, type TutorialStep } from './tutorial';
import { Scene } from '../render/scene';
import { recordRun } from '../storage/scores';
import { Hud } from '../ui/hud';
import { Screens } from '../ui/screens';

/** Owns the run: routes input to the rules engine and plays results on the scene. */
export class Controller {
  private state: GameState | null = null;
  private scene: Scene;
  private hud: Hud;
  private screens: Screens;
  private busy = false;
  private popupSlot: number | null = null;
  private hoverSlot: number | null = null;
  private shownHp = 20;
  /** Normal animation speed (dev: ?instant for screenshots). */
  private baseSpeed = 1;

  constructor(app: Application, ui: HTMLElement) {
    this.hud = new Hud(ui, {
      flee: () => this.act({ type: 'run' }),
      menu: () => this.openMenu(),
      choose: (o) => this.choose(o),
      cancel: () => this.closePopup(),
    });
    this.screens = new Screens(ui, {
      newRun: (opts) => this.newRun(opts),
      resume: () => this.screens.close(),
      abandon: () => this.leaveRun(),
    });
    this.scene = new Scene(app, {
      tap: (slot) => this.tap(slot),
      hover: (slot) => this.hover(slot),
    });
    this.scene.onLayout = (L) => {
      this.hud.setLayout(L);
      this.popupSlot = null;
    };
    this.hud.setLayout(this.scene.layout);
    this.scene.sfx = (n) => audio.play(n);
    this.scene.onHurt = (d) => {
      this.shownHp -= d;
      this.hud.setHp(this.shownHp);
      this.hud.flash('hurt');
    };
    this.scene.onRoomCleared = (n) => this.hud.toast(`Room ${n} cleared`, 'good');
    this.scene.onHeal = (a) => {
      this.shownHp += a;
      this.hud.setHp(this.shownHp);
      this.hud.flash('heal');
    };

    // Tapping empty space closes the popup and fast-forwards animations.
    app.stage.eventMode = 'static';
    app.canvas.addEventListener('pointerdown', () => {
      audio.unlock();
      if (this.busy) this.scene.tw.speed = this.baseSpeed * 4;
    });
    app.stage.on('pointertap', (e) => {
      if (e.target === app.stage) this.closePopup();
    });
    window.addEventListener('keydown', (e) => this.key(e));

    this.hud.visible(false);
    this.screens.onTitle = () => {
      if (!this.state || this.state.status !== 'playing') {
        if (this.state) this.scene.sync(emptyState());
        this.state = null;
        this.hud.visible(false);
      }
      this.scene.startShowcase();
    };
    if (import.meta.env.DEV) (window as unknown as { __ctl: Controller }).__ctl = this;
    const q = new URLSearchParams(location.search);
    if (import.meta.env.DEV && q.has('run')) this.devRun(q);
    else this.screens.title();
  }

  /** Dev only: ?run&seed=N&steps=K&tap=slot plays K random legal actions then optionally taps a slot. */
  private async devRun(q: URLSearchParams) {
    if (q.has('instant')) this.baseSpeed = this.scene.tw.speed = 1e6;
    const dbg = document.createElement('pre');
    dbg.id = 'debug';
    dbg.style.display = 'none';
    document.body.append(dbg);
    setInterval(() => {
      dbg.textContent = JSON.stringify({
        t: performance.now() | 0,
        busy: this.busy,
        tweens: this.scene.tw.busy,
        slots: this.scene.layout.slots,
        room: this.scene.room.map(
          (v) => v && { x: v.x, y: v.y, a: v.alpha, m: v.manifest, g: v.glow },
        ),
      });
    }, 250);
    // ?deck=S5,H9,D3 plays a scripted dungeon (top first)
    const deck = q
      .get('deck')
      ?.split(',')
      .map((t) => makeCard(t[0] as Suit, Number(t.slice(1))));
    await this.newRun({ mode: 'seeded', seed: Number(q.get('seed') ?? 1), deck });
    for (let i = 0; i < Number(q.get('steps') ?? 0) && this.state?.status === 'playing'; i++) {
      const acts = legalActions(this.state).filter((a) => a.type !== 'run');
      this.scene.tw.speed = this.baseSpeed * 50;
      await this.act(acts[(i * 7) % acts.length]);
    }
    if (q.has('tap')) this.tap(Number(q.get('tap')));
    if (q.has('hover')) this.hover(Number(q.get('hover')));
    if (q.has('menu')) this.screens[q.get('menu') as 'rules' | 'scores' | 'menu']();
  }

  /** The dungeon currently being played. */
  private run: RunInfo = { mode: 'random', seed: 0, difficulty: 'normal' };

  private async newRun(opts: Partial<RunInfo> & { deck?: Card[] } = {}) {
    const mode = opts.mode ?? 'random';
    const day = mode === 'daily' ? dateKey() : undefined;
    const seed = opts.seed ?? (mode === 'daily' ? dailySeed(day) : randomSeed());
    // daily and shared dungeons are always Normal so scores compare
    const difficulty = mode === 'random' ? this.screens.difficulty : 'normal';
    this.run = { mode, seed, day, difficulty };
    const deck = mode === 'tutorial' ? TUTORIAL_DECK : opts.deck;
    this.tutorialStep = mode === 'tutorial' ? 0 : null;
    this.hud.setCoach(null);
    this.scene.tw.flush(); // settle anything still animating from a run left mid-move
    this.scene.stopShowcase();
    this.screens.close();
    document.body.classList.remove('run-won', 'run-lost', 'low-hp');
    audio.unlock();
    const rules = RULES[difficulty];
    const { state, events } = deck ? newGameFromDeck(deck, { rules }) : newGame(seed, rules);
    this.state = state;
    this.shownHp = state.hp;
    this.hud.maxHp = state.rules.maxHp;
    this.scene.sync(emptyState(44));
    this.hud.visible(true);
    this.hud.render(state);
    this.busy = true;
    this.showCoach();
    await this.scene.play(events, state);
    this.busy = false;
    this.scene.tw.speed = this.baseSpeed;
    this.refresh();
    this.showCoach();
  }

  /* ------------------------------------------------------------ tutorial */

  /** Index into TUTORIAL while a tutorial run is active. */
  private tutorialStep: number | null = null;

  private get guide(): TutorialStep | null {
    return this.tutorialStep === null ? null : (TUTORIAL[this.tutorialStep] ?? null);
  }

  private showCoach() {
    const g = this.guide;
    if (!g) {
      this.hud.setCoach(null);
      this.scene.setHint(null);
      this.hud.hintFlee(false);
      return;
    }
    this.hud.setCoach(g.text, () => this.leaveRun(), this.tutorialStep! + 1, TUTORIAL.length);
    this.scene.setHint(typeof g.highlight === 'number' ? g.highlight : null);
    this.hud.hintFlee(g.highlight === 'flee');
  }

  /** Abandon the current run (or tutorial) and return to the title. */
  private leaveRun() {
    this.state = null;
    this.busy = false;
    this.scene.tw.flush();
    this.tutorialStep = null;
    this.showCoach();
    audio.setHeartbeat(false);
    document.body.classList.remove('run-won', 'run-lost', 'low-hp');
    this.scene.sync(emptyState());
    this.hud.visible(false);
    this.screens.title();
  }

  private refresh() {
    const s = this.state;
    if (!s) return;
    this.hud.render(s);
    const low = s.status === 'playing' && s.hp <= Math.ceil(s.rules.maxHp / 4);
    document.body.classList.toggle('low-hp', low);
    audio.setHeartbeat(low);
    this.scene.setDimmed(s.room.map((_, i) => !cardOptions(s, i).some((o) => o.legal)));
    this.scene.setWeaponLimit(s.weapon?.kills.at(-1)?.rank ?? null, s.rules.strictBinding);
    if (this.hoverSlot !== null) this.hover(this.hoverSlot);
  }

  private hover(slot: number | null) {
    this.hoverSlot = slot;
    this.scene.setHover(slot);
    const s = this.state;
    if (slot === null || !s || this.busy || this.hud.popupOpen || !s.room[slot]) {
      this.hud.hideTip();
      return;
    }
    if (matchMedia('(hover: none)').matches) return;
    audio.play('hover');
    this.hud.showTip(s.room[slot]!, this.scene.layout.slots[slot], cardOptions(s, slot));
  }

  private tap(slot: number) {
    const s = this.state;
    if (!s || s.status !== 'playing' || this.screens.open) return;
    if (this.busy) return;
    const card = s.room[slot];
    if (!card) return;
    if (this.popupSlot === slot) return this.closePopup();
    const options = cardOptions(s, slot);
    const legal = options.filter((o) => o.legal);
    if (!legal.length) {
      audio.play('deny');
      this.hud.toast(options[0]?.reason ?? "Can't do that");
      return;
    }
    const kind = kindOf(card);
    const confirm = kind === 'monster' || (kind === 'weapon' && s.weapon !== null);
    if (!confirm) return void this.act(legal[0].action);
    audio.play('click');
    this.popupSlot = slot;
    this.scene.setSelected(slot);
    this.hud.showPopup(card, this.scene.layout.slots[slot], options);
  }

  private choose(o: CardOption) {
    if (!o.legal) return;
    audio.play('click');
    this.act(o.action);
  }

  private closePopup() {
    this.popupSlot = null;
    this.scene.setSelected(null);
    this.hud.hidePopup();
  }

  private async act(action: Action) {
    const s = this.state;
    if (!s || this.busy || s.status !== 'playing') return;
    const g = this.guide;
    if (g && !matches(g, action)) {
      audio.play('deny');
      this.hud.toast('Follow the guide for now');
      this.closePopup();
      return;
    }
    let result;
    try {
      result = step(s, action);
    } catch (err) {
      audio.play('deny');
      this.hud.toast((err as Error).message);
      return;
    }
    this.closePopup();
    this.hud.hideTip();
    this.busy = true;
    this.state = result.state;
    this.scene.setHover(null);
    this.hud.fleeBtn.disabled = true;
    try {
      await this.scene.play(result.events, result.state);
    } catch (err) {
      if (this.state === result.state) throw err; // a real bug, not a torn-down table
    }
    // the run was left (Skip / Abandon / a new run) while this move animated
    if (this.state !== result.state) return;
    this.scene.tw.speed = this.baseSpeed;
    this.shownHp = result.state.hp;
    this.busy = false;
    this.refresh();
    if (g?.expect) {
      this.tutorialStep!++;
      this.showCoach();
    }
    if (result.state.status !== 'playing') this.finish(result.state);
  }

  private async finish(state: GameState) {
    const won = state.status === 'won';
    audio.setHeartbeat(false);
    document.body.classList.remove('low-hp');
    document.body.classList.add(won ? 'run-won' : 'run-lost');
    audio.play(won ? 'victory' : 'death');
    if (this.run.mode === 'tutorial') {
      this.tutorialStep = null;
      this.showCoach();
      localStorage.setItem('scoundrel.tutorialDone', '1');
      await this.scene.tw.wait(won ? 600 : 900);
      this.hud.visible(false);
      this.screens.tutorialDone(won, state.score!);
      return;
    }
    const { stats, rank, dailyFirst } = recordRun({
      mode: this.run.mode,
      day: this.run.day,
      difficulty: this.run.difficulty,
      score: state.score!,
      won,
      date: new Date().toISOString(),
      rooms: state.roomNumber,
      seed: state.seed,
    });
    await this.scene.tw.wait(won ? 600 : 900);
    this.hud.visible(false);
    this.screens.end(state, stats, rank, { ...this.run, dailyFirst });
  }

  private openMenu() {
    if (this.busy) return;
    this.closePopup();
    this.screens.menu();
  }

  /**
   * Keyboard: 1–4 pick a card · W/F/E/D (or Enter) choose in the popup · R flee ·
   * Esc closes the popup or opens/closes the menu · Enter activates a screen's main button.
   */
  private key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k !== 'escape') document.body.classList.add('kbd');
    if (k === 'escape') {
      if (this.hud.popupOpen) this.closePopup();
      else if (this.state?.status === 'playing' && !this.screens.open) this.openMenu();
      else if (this.screens.open && this.state?.status === 'playing') this.screens.close();
      return;
    }
    if (this.screens.open) {
      if (k === 'enter' || k === ' ') {
        (document.querySelector('.screen .btn.primary') as HTMLButtonElement | null)?.click();
        e.preventDefault();
      }
      return;
    }
    const s = this.state;
    if (!s || s.status !== 'playing') return;
    if (this.busy) {
      this.scene.tw.speed = this.baseSpeed * 4; // any key fast-forwards
      return;
    }
    if (k >= '1' && k <= '4') return this.tap(Number(k) - 1);
    if (k === 'r') return void this.act({ type: 'run' });
    if (this.popupSlot !== null) {
      const opts = cardOptions(s, this.popupSlot).filter((o) => o.legal);
      const pick =
        k === 'enter' || k === ' ' ? opts[0] : opts.find((o) => o.label[0].toLowerCase() === k);
      if (pick) {
        e.preventDefault();
        this.choose(pick);
      }
    }
  }
}

/** A blank table (title screen / between runs). */
function emptyState(deck = 44): GameState {
  return {
    seed: 0,
    rules: RULES.normal,
    deck: Array(deck).fill(null),
    room: [null, null, null, null],
    hp: 20,
    weapon: null,
    discard: [],
    resolvedThisRoom: 0,
    potionUsedThisRoom: false,
    ranLastRoom: false,
    roomNumber: 0,
    status: 'playing',
    lastResolved: null,
    score: null,
  };
}
