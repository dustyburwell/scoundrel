import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import './ui/styles.css';
import { Application, Graphics, TextureSource } from 'pixi.js';

TextureSource.defaultOptions.scaleMode = 'nearest';

async function boot() {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: '#0d0a14',
    antialias: false,
    resolution: window.devicePixelRatio || 1,
    autoDensity: true,
    roundPixels: true,
  });
  document.getElementById('stage')!.appendChild(app.canvas);
  const g = new Graphics().rect(10, 10, 20, 20).fill('#b3263b');
  app.stage.addChild(g);
}

boot();
