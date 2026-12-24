import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

/**
 * Dev-only: pause live reload while playtesting.
 * Paused while the file `.hmr-paused` exists in the project root. Toggle via
 * `npm run reload:pause` / `npm run reload:resume`, or the badge in the page.
 * Changes made while paused are held, then applied as one full reload on resume.
 */
export function hmrPause(): Plugin {
  let root = process.cwd();
  let flag = '';
  let pending = 0;
  let server: ViteDevServer | undefined;

  const paused = () => fs.existsSync(flag);
  const broadcast = () =>
    server?.ws.send({ type: 'custom', event: 'hmr-pause:state', data: { paused: paused(), pending } });
  const onFlagChange = () => {
    if (!paused() && pending > 0) {
      pending = 0;
      server?.ws.send({ type: 'full-reload' });
    }
    broadcast();
  };

  return {
    name: 'hmr-pause',
    apply: 'serve',
    configResolved(c) {
      root = c.root;
      flag = path.join(root, '.hmr-paused');
    },
    configureServer(s) {
      server = s;
      s.watcher.add(flag);
      s.watcher.on('add', (f) => f === flag && onFlagChange());
      s.watcher.on('unlink', (f) => f === flag && onFlagChange());
      s.ws.on('hmr-pause:hello', broadcast);
      s.middlewares.use('/__hmr-pause/toggle', (_req, res) => {
        if (paused()) fs.rmSync(flag, { force: true });
        else fs.writeFileSync(flag, `paused ${new Date().toISOString()}\n`);
        onFlagChange();
        res.end(JSON.stringify({ paused: paused() }));
      });
    },
    handleHotUpdate(ctx) {
      if (ctx.file === flag) return [];
      if (!paused()) return;
      pending++;
      broadcast();
      return []; // swallow the update
    },
  };
}
