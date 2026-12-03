'use strict';
// Renders assets/icon.svg -> build/icon.png (1024) and build/icon-512.png using Electron,
// then (on macOS) builds build/icon.icns via iconutil. Run: npx electron scripts/make-icon.js
const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const svg = fs.readFileSync(path.join(ROOT, 'assets', 'icon.svg'), 'utf8');

function pageFor(size) {
  const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}</style></head><body>${sized}</body></html>`;
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
}

async function renderPng(size) {
  const win = new BrowserWindow({ width: size, height: size, show: false, frame: false, transparent: true, backgroundColor: '#00000000', useContentSize: true });
  await win.loadURL(pageFor(size));
  await new Promise((r) => setTimeout(r, 400));
  const img = await win.webContents.capturePage();
  win.destroy();
  return img.toPNG();
}

app.whenReady().then(async () => {
  try {
    const png1024 = await renderPng(1024);
    fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), png1024);
    fs.writeFileSync(path.join(ROOT, 'build', 'icon-512.png'), await renderPng(512));
    console.log('wrote build/icon.png (1024) + build/icon-512.png');

    // Build .icns on macOS via iconutil (nice crisp dock icon + packaging).
    if (process.platform === 'darwin') {
      const iconset = path.join(ROOT, 'build', 'icon.iconset');
      fs.mkdirSync(iconset, { recursive: true });
      const sizes = [16, 32, 64, 128, 256, 512, 1024];
      for (const s of sizes) {
        const buf = nativeImage.createFromPath(path.join(ROOT, 'build', 'icon.png')).resize({ width: s, height: s }).toPNG();
        fs.writeFileSync(path.join(iconset, `icon_${s}x${s}.png`), buf);
        if (s <= 512) fs.writeFileSync(path.join(iconset, `icon_${s}x${s}@2x.png`),
          nativeImage.createFromPath(path.join(ROOT, 'build', 'icon.png')).resize({ width: s * 2, height: s * 2 }).toPNG());
      }
      try {
        execFileSync('iconutil', ['-c', 'icns', iconset, '-o', path.join(ROOT, 'build', 'icon.icns')]);
        console.log('wrote build/icon.icns');
      } catch (e) { console.log('iconutil failed (ok for dev):', e.message); }
    }
  } catch (e) {
    console.error('icon render failed:', e);
  }
  app.quit();
});
