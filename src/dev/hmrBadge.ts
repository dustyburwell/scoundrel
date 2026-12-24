/** Dev-only badge to pause/resume live reload while playtesting. */
if (import.meta.hot) {
  const b = document.createElement('button');
  b.style.cssText =
    'position:fixed;left:6px;bottom:6px;z-index:99;font:12px monospace;padding:3px 8px;border:2px solid #0d0a14;cursor:pointer;opacity:.8';
  let state = { paused: false, pending: 0 };
  const paint = () => {
    b.textContent = state.paused
      ? `⏸ live reload paused${state.pending ? ` · ${state.pending} change${state.pending > 1 ? 's' : ''} waiting` : ''}`
      : '● live reload';
    b.style.background = state.paused ? '#f2c14e' : '#2b2140';
    b.style.color = state.paused ? '#0d0a14' : '#9bd34a';
    b.title = state.paused ? 'Click to resume (reloads if anything changed)' : 'Click to pause live reload';
  };
  b.onclick = async (e) => {
    e.stopPropagation();
    state.paused = (await (await fetch('/__hmr-pause/toggle')).json()).paused;
    paint();
  };
  import.meta.hot.on('hmr-pause:state', (s: typeof state) => {
    state = s;
    paint();
  });
  import.meta.hot.send('hmr-pause:hello');
  paint();
  document.body.append(b);
}
