# Scoundrel

A retro pixel-art web version of **Scoundrel**, the single-player dungeon-crawl card game by Zach Gage and Kurt Bieg.
Cards lie on the table and summon their monster, weapon or potion above a rune circle.

## Run

```sh
npm install
npm run dev        # http://localhost:5173 (also on your LAN for phone testing)
npm test           # rules + storage tests
npm run build      # typecheck + production build into dist/
```

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` tests, builds and deploys `dist/` on every push to `main`. One-time setup:

1. Push the repo.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
   Pages on a private repo needs a paid plan; otherwise, make the repo public.
3. The site will be at `https://<user>.github.io/scoundrel/`. Asset URLs are relative (`base: './'`), so it also works under that subpath.

GitHub Pages is served over HTTPS, so it can be installed as an app and played offline.

## Dev tools

- **Pause live reload while playtesting:** click the badge in the bottom-left corner, or run `npm run reload:pause` and `npm run reload:resume`. Edits made while paused are applied as one reload when you resume.
- **Sprite gallery:** http://localhost:5173/gallery.html?scale=4
- **Jump into a run:** `/?run&seed=5&steps=6`. This starts a seeded run and auto-plays 6 moves. Add `&tap=1` or `&hover=1` to open a card's popup or tooltip, `&instant` to skip animations, `&menu=rules|scores|menu` to open a screen, and `&deck=S5,H9,D3` to play a scripted dungeon (top card first).

## Layout

```
src/core/     pure rules engine (reducer + legal actions), unit tested
src/art/      palette, sprite pipeline, bestiary, items, tiles, icons, 3x5 font
src/render/   Pixi scene: layout, card views, summoning, fx, tweens
src/ui/       DOM HUD, popups, screens, styles
src/audio/    WebAudio chiptune SFX + music
src/storage/  local high scores
src/game/     controller wiring state ⇄ scene ⇄ HUD
```

The plan and design decisions are in [PLAN.md](PLAN.md). Tasks are tracked as GitHub Issues.

## Credits

*Scoundrel* was designed by Zach Gage and Kurt Bieg (2011). This web version is by Dusty Burwell.
