import '@fontsource/vt323/400.css';
import './ui/styles.css';
import { Application, TextureSource } from 'pixi.js';
import { Controller } from './game/controller';

TextureSource.defaultOptions.scaleMode = 'nearest';

async function boot() {
  const app = new Application();
  await app.init({
    background: '#0d0a14',
    antialias: false,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    roundPixels: true,
    width: window.innerWidth,
    height: window.innerHeight,
  });
  document.getElementById('stage')!.appendChild(app.canvas);
  await document.fonts.load('16px "VT323"').catch(() => {});
  new Controller(app, document.getElementById('ui')!);
}

boot();

// Offline play (production only; needs HTTPS or localhost)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}

if (import.meta.env.DEV) import('./dev/hmrBadge');
