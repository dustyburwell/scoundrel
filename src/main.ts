import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import './ui/styles.css';
import { Application, TextureSource } from 'pixi.js';
import { Controller } from './game/controller';
import { iconDataUrl } from './art/icons';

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
  await document.fonts.load('16px "Pixelify Sans"').catch(() => {});
  new Controller(app, document.getElementById('ui')!);
}

boot();

// favicon + home-screen icon drawn from the crest sprite
for (const [rel, scale] of [['icon', 2], ['apple-touch-icon', 6]] as const) {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = iconDataUrl('crest', scale);
  document.head.append(link);
}

if (import.meta.env.DEV) import('./dev/hmrBadge');
