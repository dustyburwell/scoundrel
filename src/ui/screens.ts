import { audio } from '../audio/audio';
import { kindOf } from '../core/cards';
import { MAX_HP, RULES, roomCards, type Difficulty, type GameState } from '../core/game';
import { loadStats, type RunMode, type Stats } from '../storage/scores';
import { dateKey, parseSeedCode, seedCode } from '../core/seed';
import { el, icon } from './hud';
import { cardName } from '../art/cardArt';

export interface RunInfo {
  mode: RunMode;
  difficulty: Difficulty;
  seed: number;
  /** Daily runs: YYYY-MM-DD. */
  day?: string;
}

export interface ScreenHandlers {
  newRun(opts?: Partial<RunInfo>): void;
  resume(): void;
  abandon(): void;
}

/** Full-screen DOM panels: title, rules, hall of fame, menu, end of run. */
export class Screens {
  private layer = el('div', 'screen-layer');
  private current: HTMLElement | null = null;
  /** Where "Back" goes from rules / scores. */
  private backTo: () => void = () => this.title();

  constructor(
    parent: HTMLElement,
    private h: ScreenHandlers,
  ) {
    parent.append(this.layer);
  }

  get open() {
    return this.current !== null;
  }

  close() {
    this.current?.remove();
    this.current = null;
    this.layer.classList.remove('show');
  }

  private show(panel: HTMLElement, cls = '') {
    this.close();
    const wrap = el('div', `screen ${cls}`);
    wrap.append(panel);
    this.layer.append(wrap);
    this.layer.classList.add('show');
    this.current = wrap;
  }

  private button(label: string, onClick: () => void, cls = '') {
    const b = el('button', `btn big ${cls}`, label);
    b.onclick = () => {
      audio.unlock();
      audio.play('click');
      onClick();
    };
    return b;
  }

  private soundToggles() {
    const row = el('div', 'row');
    const sfx = el('button', 'btn icon-btn');
    const music = el('button', 'btn icon-btn');
    const paint = () => {
      sfx.innerHTML = icon(audio.settings.sfx ? 'soundOn' : 'soundOff');
      sfx.title = `Sound effects: ${audio.settings.sfx ? 'on' : 'off'}`;
      music.innerHTML = icon(audio.settings.music ? 'musicOn' : 'musicOff');
      music.title = `Music: ${audio.settings.music ? 'on' : 'off'}`;
    };
    sfx.onclick = () => {
      audio.unlock();
      audio.setSettings({ sfx: !audio.settings.sfx });
      audio.play('click');
      paint();
    };
    music.onclick = () => {
      audio.unlock();
      audio.setSettings({ music: !audio.settings.music });
      paint();
    };
    paint();
    row.append(sfx, music);
    return row;
  }

  /** Chosen difficulty for ordinary runs (persisted). */
  get difficulty(): Difficulty {
    const d = localStorage.getItem('scoundrel.difficulty');
    return d === 'easy' || d === 'hard' ? d : 'normal';
  }
  set difficulty(d: Difficulty) {
    localStorage.setItem('scoundrel.difficulty', d);
  }

  private difficultyPicker() {
    const wrap = el('div', 'stack');
    const row = el('div', 'difficulty');
    const note = el('div', 'difficulty-note');
    const notes: Record<Difficulty, string> = {
      easy: `${RULES.easy.maxHp} HP · weapons can also hit an equal foe`,
      normal: `${RULES.normal.maxHp} HP · the classic rules`,
      hard: `${RULES.hard.maxHp} HP · for the battle-scarred`,
    };
    const paint = () => {
      row
        .querySelectorAll('button')
        .forEach((b) => b.classList.toggle('on', b.dataset.d === this.difficulty));
      note.textContent = notes[this.difficulty];
    };
    for (const d of ['easy', 'normal', 'hard'] as Difficulty[]) {
      const b = el('button', 'btn', d[0].toUpperCase() + d.slice(1));
      b.dataset.d = d;
      b.onclick = () => {
        audio.unlock();
        audio.play('click');
        this.difficulty = d;
        paint();
      };
      row.append(b);
    }
    paint();
    wrap.append(row, note);
    return wrap;
  }

  /** Called whenever the title screen opens. */
  onTitle: () => void = () => {};

  title() {
    this.onTitle();
    document.body.classList.remove('run-won', 'run-lost', 'low-hp');
    const p = el('div', 'panel title-panel');
    p.innerHTML = `${icon('crest', 'crest')}<h1 class="logo">Scoundrel</h1><p class="sub">A dungeon of forty-four cards</p>`;
    const menu = el('div', 'stack');
    const challenge = parseSeedCode(new URLSearchParams(location.search).get('dungeon') ?? '');
    if (challenge !== null) {
      menu.append(
        el('div', 'banner', `A challenge awaits: dungeon <b>${seedCode(challenge)}</b>`),
        this.button(
          'Accept Challenge',
          () => {
            history.replaceState(null, '', location.pathname); // don't re-offer it on return
            this.h.newRun({ mode: 'seeded', seed: challenge });
          },
          'primary',
        ),
      );
    }
    const today = dateKey();
    const played = loadStats().daily?.[today];
    const daily = this.button(
      `Daily Dungeon <small>${played ? `today: ${played.score}` : 'new today'}</small>`,
      () => this.h.newRun({ mode: 'daily' }),
      challenge === null && !played ? 'daily' : '',
    );
    const newbie = !localStorage.getItem('scoundrel.tutorialDone') && loadStats().runs < 3;
    if (newbie && challenge === null)
      menu.append(
        this.button(
          'Tutorial <small>new here?</small>',
          () => this.h.newRun({ mode: 'tutorial' }),
          'daily',
        ),
      );
    menu.append(
      this.button('Descend', () => this.h.newRun(), challenge === null ? 'primary' : ''),
      this.difficultyPicker(),
      daily,
      this.button('How to Play', () => {
        this.backTo = () => this.title();
        this.rules();
      }),
      this.button('Hall of Fame', () => {
        this.backTo = () => this.title();
        this.scores();
      }),
    );
    const credits = el('p', 'credits');
    credits.innerHTML =
      'Scoundrel was designed by <b>Zach Gage</b> &amp; <b>Kurt Bieg</b> (2011).<br>' +
      'This version was made by <a href="https://github.com/dustyburwell/scoundrel" target="_blank" rel="noopener">Dusty Burwell</a>.';
    p.append(menu, this.soundToggles(), credits);
    this.show(p, 'title');
  }

  rules() {
    const p = el('div', 'panel rules-panel');
    p.innerHTML = `
      <h2>How to Play</h2>
      <div class="scroll">
      <p>Clear the dungeon: every one of the <b>44 cards</b> must be resolved. You begin with <b>${MAX_HP} HP</b> on Normal, and your health can never exceed it.</p>
      <h3>${icon('skull')} Monsters, ♠ ♣</h3>
      <p>Their value is their strength: 2–10, then J 11, Q 12, K 13, A 14. Bare-handed, you take damage equal to the monster's value.</p>
      <h3>${icon('sword')} Weapons, ♦</h3>
      <p>Choosing a weapon equips it, and your old weapon and its kills are discarded. Fighting with a weapon, you take the <b>monster minus the weapon</b> in damage (never below 0).</p>
      <p>Once a weapon has slain a monster, it can only strike monsters <b>weaker than the last one it slew</b>. You may always choose to fight bare-handed instead.</p>
      <h3>${icon('potion')} Potions, ♥</h3>
      <p>Heal by the potion's value. Only <b>one potion per room</b>: other potions can't be chosen. If only potions remain, the extras are poured out without healing.</p>
      <h3>${icon('door')} Rooms</h3>
      <p>Each room deals 4 cards. Resolve 3 of them in any order, and the 4th carries into the next room.</p>
      <p>Before touching a room you may <b>flee</b>: all 4 cards go to the bottom of the deck. You can't flee two rooms in a row.</p>
      <h3>${icon('crown')} Scoring</h3>
      <p><b>Survive:</b> your remaining HP. If you end at full health with a potion as your last card, add its value.<br><b>Die:</b> your HP minus every monster still in the dungeon.</p>
      <h3>Difficulty</h3>
      <p><b>Easy:</b> ${RULES.easy.maxHp} HP, and weapons can strike foes <i>equal</i> to their last kill. <b>Normal:</b> ${RULES.normal.maxHp} HP. <b>Hard:</b> ${RULES.hard.maxHp} HP. The Daily Dungeon and shared challenges are always Normal.</p>
      <h3>⌨ Keyboard</h3>
      <p><b>1–4</b> pick a card · <b>W</b> weapon · <b>F</b> fists · <b>E</b> equip · <b>D</b> drink · <b>Enter</b> first choice · <b>R</b> flee · <b>Esc</b> cancel / menu. Any key skips an animation.</p>
      </div>`;
    const row = el('div', 'row');
    row.style.justifyContent = 'center';
    row.append(
      this.button('Play Tutorial', () => this.h.newRun({ mode: 'tutorial' })),
      this.button('Back', () => this.backTo()),
    );
    p.append(row);
    this.show(p, 'rules');
  }

  scores() {
    const s = loadStats();
    const p = el('div', 'panel scores-panel');
    p.innerHTML = `<h2>${icon('crown')} Hall of Fame</h2>${this.statsLine(s)}`;
    const list = el('ol', 'scores');
    if (!s.top.length) list.innerHTML = '<li class="dim">No runs yet. The dungeon awaits.</li>';
    for (const e of s.top) {
      list.append(
        el(
          'li',
          e.won ? 'won' : 'lost',
          `<b>${e.score}</b><span>${e.won ? 'Escaped' : `Slain in room ${e.rooms}`}${e.difficulty && e.difficulty !== 'normal' ? ` <span class="tag ${e.difficulty}">${e.difficulty}</span>` : ''}${e.mode === 'daily' ? ` <span class="tag">daily ${e.day?.slice(5) ?? ''}</span>` : e.mode === 'seeded' ? ' <span class="tag">challenge</span>' : ''}</span><span class="dim">${new Date(e.date).toLocaleDateString()}</span>`,
        ),
      );
    }
    p.append(
      list,
      this.button('Back', () => this.backTo()),
    );
    this.show(p, 'scores');
  }

  /** Dungeon code + a link others can open to play the same deal. */
  private shareRow(run: RunInfo & { dailyFirst: boolean }) {
    const code = seedCode(run.seed);
    const link = `${location.origin}${location.pathname}?dungeon=${code}`;
    const box = el('div', 'share');
    const label =
      run.mode === 'daily'
        ? `Daily dungeon ${run.day}${run.dailyFirst ? '' : ' <span class="dim">(practice)</span>'}`
        : `Dungeon <b>${code}</b>`;
    box.innerHTML = `<div>${label}</div>`;
    const input = el('input', 'share-link');
    input.readOnly = true;
    input.value = link;
    const copy = el('button', 'btn', 'Copy link');
    copy.onclick = async () => {
      input.select();
      try {
        await navigator.clipboard.writeText(link);
      } catch {
        document.execCommand('copy'); // insecure contexts (LAN http) lack the clipboard API
      }
      audio.play('click');
      copy.textContent = 'Copied!';
      setTimeout(() => (copy.textContent = 'Copy link'), 1500);
    };
    const row = el('div', 'row');
    row.append(input, copy);
    box.append(row);
    return box;
  }

  private statsLine(s: Stats) {
    const rate = s.runs ? Math.round((s.wins / s.runs) * 100) : 0;
    return `<div class="stats"><div><b>${s.runs}</b><span>runs</span></div><div><b>${s.wins}</b><span>escapes</span></div><div><b>${rate}%</b><span>win rate</span></div><div><b>${s.best ?? '–'}</b><span>best</span></div></div>`;
  }

  menu() {
    const p = el('div', 'panel menu-panel');
    p.innerHTML = '<h2>Paused</h2>';
    const menu = el('div', 'stack');
    menu.append(
      this.button('Resume', () => this.h.resume(), 'primary'),
      this.button('How to Play', () => {
        this.backTo = () => this.menu();
        this.rules();
      }),
      this.button('Abandon Run', () => this.h.abandon(), 'danger'),
    );
    p.append(menu, this.soundToggles());
    this.show(p, 'menu');
  }

  tutorialDone(won: boolean, score: number) {
    const p = el('div', `panel end-panel ${won ? 'won' : 'lost'}`);
    p.innerHTML = `${icon(won ? 'crown' : 'skull', 'end-icon')}
      <h1 class="logo ${won ? 'gold' : 'blood'}">${won ? 'Well Done!' : 'Slain'}</h1>
      <p class="sub">${won ? `You escaped the training dungeon with ${score} HP.` : 'Even scoundrels fall. You know the rules now.'}</p>
      <p class="sub">The real dungeon is shuffled, and it is far less kind.</p>`;
    const menu = el('div', 'stack');
    menu.append(
      this.button('Descend', () => this.h.newRun(), 'primary'),
      this.button('Replay Tutorial', () => this.h.newRun({ mode: 'tutorial' })),
      this.button('Title', () => this.title()),
    );
    p.append(menu);
    this.show(p, 'end');
  }

  end(state: GameState, stats: Stats, rank: number, run: RunInfo & { dailyFirst: boolean }) {
    const won = state.status === 'won';
    const p = el('div', `panel end-panel ${won ? 'won' : 'lost'}`);
    let breakdown: string;
    if (won) {
      const last = state.lastResolved;
      const bonus =
        state.hp === state.rules.maxHp && last && kindOf(last) === 'potion' ? last.rank : 0;
      breakdown = `${state.hp} HP${bonus ? ` + ${bonus} potion bonus` : ''}`;
    } else {
      const left = [...state.deck, ...roomCards(state)].filter((c) => kindOf(c) === 'monster');
      const sum = left.reduce((a, c) => a + c.rank, 0);
      breakdown = `${state.hp} HP − ${sum} from ${left.length} monsters left`;
    }
    p.innerHTML = `
      ${icon(won ? 'crown' : 'skull', 'end-icon')}
      <h1 class="logo ${won ? 'gold' : 'blood'}">${won ? 'Escaped!' : 'Slain'}</h1>
      ${state.rules.difficulty !== 'normal' ? `<span class="tag ${state.rules.difficulty}">${state.rules.difficulty} mode</span>` : ''}
      <p class="sub">${won ? 'You emerge from the dungeon alive.' : `Slain by ${state.lastResolved ? cardName(state.lastResolved) : 'the dark'} in room ${state.roomNumber}.`}</p>
      <div class="final-score"><span>Score</span><b>${state.score}</b><small>${breakdown}</small></div>
      ${rank === 0 && stats.runs > 1 ? '<div class="banner">New best!</div>' : rank >= 0 ? `<div class="banner dim">#${rank + 1} in the Hall of Fame</div>` : ''}
      ${this.statsLine(stats)}`;
    p.append(this.shareRow(run));
    const menu = el('div', 'stack');
    const again =
      run.mode === 'random'
        ? []
        : [
            this.button(
              run.mode === 'daily' ? 'Retry Daily (practice)' : 'Retry This Dungeon',
              () => this.h.newRun({ mode: run.mode, seed: run.seed }),
            ),
          ];
    menu.append(
      this.button('Descend Again', () => this.h.newRun(), 'primary'),
      ...again,
      this.button('Hall of Fame', () => {
        this.backTo = () => this.end(state, stats, rank, run);
        this.scores();
      }),
      this.button('Title', () => this.title()),
    );
    p.append(menu);
    this.show(p, 'end');
  }
}
