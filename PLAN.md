# Scoundrel — Game Plan

A web-based, single-player version of **Scoundrel** (Zach Gage & Kurt Bieg, 2011): a roguelike dungeon crawl played with cards.
It uses retro, D&D-flavored pixel art. Cards lie on a stone table, and each card "summons" its monster or item above it in a rune circle.

Tasks are tracked as GitHub Issues on `dustyburwell/scoundrel`, grouped into milestones M0–M6, with the `later` label for deferred work. Mark active work with the `in progress` label and close an issue when it's done. Run `scripts/tasks-pane.sh` to show a live board (it refreshes every 30s). This file holds the decisions the issues are based on.

## Decisions

| Area | Decision |
|---|---|
| Stack | TypeScript + Vite + PixiJS (WebGL). HUD/menus in DOM/CSS overlaid on the canvas. |
| Responsiveness | Layout adapts from phone portrait to desktop widescreen; snappy, juicy feedback (60fps tweens, shake, damage numbers). Not in v1: PWA/offline. |
| Input | Mouse + touch (pointer events). Keyboard shortcuts are a nice-to-have. |
| Art | Original pixel sprites authored in code (palette-indexed data → textures), nearest-neighbor scaling, integer zoom. |
| Card presentation | "Summoning circle": each card is a rune-inscribed tile on the table; when dealt, a pixel summon animation materializes the creature/item above it, idling with a bob/glow. |
| Audio | Generated chiptune SFX + music (WebAudio). |
| Persistence | Local high scores + stats in localStorage. |
| Font | VT323 for all UI text, sized in 4px steps so it stays crisp. Pixelify Sans was too hard to read. |
| Onboarding | Pixel-styled "How to Play" rules screen only. |
| Hosting | Local (`npm run dev`), LAN share (`npm run share`), and GitHub Pages via Actions once pushed. |
| Post-v1 (M7, done) | Daily + shareable seeded dungeons, difficulty modes (Easy 25 HP lenient binding / Normal / Hard 15 HP), PWA offline, keyboard shortcuts, interactive tutorial. |

## Rules (as implemented)

**Deck.** Standard 52 cards, minus the red face cards and red aces, leaving **44 cards**.
- ♠ ♣ **Monsters**, 2–14 (J=11, Q=12, K=13, A=14). Their damage equals their value.
- ♦ **Weapons**, 2–10.
- ♥ **Potions**, 2–10. A potion heals its value, capped at max HP.

**Health.** Start at 20; max 20.

**Rooms.** A room is 4 face-up cards. The player resolves 3 of them, and the 4th carries over into the next room, which is refilled to 4.

**Running.** Only before any card in the room has been resolved, the player may avoid the room. All 4 cards go to the **bottom of the deck** in order. The player cannot avoid two rooms in a row.

**Combat.**
- With a weapon equipped, the player chooses **weapon** or **barehanded** each fight.
- Barehanded: take the monster's full value as damage.
- Weapon: take `max(0, monster − weapon)` damage. The monster is placed on the weapon's stack.
- **Binding (strict):** once a weapon has slain a monster, it can only be used on monsters **strictly lower** than the last monster it slew. Otherwise the fight must be barehanded.
- Equipping a new weapon discards the old weapon and its stack.

**Potions.** Only one potion per room. Once one has been drunk, the other potions in the room are **not selectable**.
- Edge case: if the only cards left to resolve are blocked potions (e.g. a room of 3 potions + 1 monster), the blocked potions become selectable as a **discard** (no heal). At most one potion can carry forward as the 4th card.

**End of deck.** When the deck can't refill a room to 4, the player plays out the remaining cards, and every card must be resolved.

**Win / lose.** The player wins when the deck and the room are empty. They lose when HP ≤ 0.

**Scoring (original).**
- Win: remaining HP. If HP is 20 and the last card resolved was a potion, add that potion's value.
- Loss: HP − the sum of the monsters remaining in the deck and the room (negative).

## Architecture sketch

```
src/
  core/        pure, deterministic game logic (no rendering): deck, rng, state machine, rules, scoring — unit tested
  render/      Pixi scene: table, card tiles, summon circles, sprites, FX, layout/resize
  art/         pixel sprite data + palette → textures
  audio/       WebAudio chiptune SFX + music sequencer
  ui/          DOM HUD (HP, weapon + stack, deck count, room #, run/flee), menus, rules screen, game over
  storage/     localStorage high scores + stats
```

- The core is an action → state reducer (`resolveCard(i, mode)`, `avoidRoom()`), with all legality checks there and `legalActions(state)` driving the UI.
- Rendering subscribes to state diffs and plays animations; input is locked during resolving animations, but animations are short and skippable so the game stays snappy.
- Vitest covers rule edge cases.
