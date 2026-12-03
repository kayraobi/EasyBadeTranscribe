'use strict';
// Renders the real renderer (src/renderer/index.html) with a stubbed window.api so we
// can capture authentic UI screenshots for the README — no whisper binary / models needed.
// Usage: npx electron scripts/shot.js
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'img');
fs.mkdirSync(OUT, { recursive: true });

// Sample data matching the shapes the renderer expects (see src/models.js, src/hardware.js).
const SAMPLE_MODELS = [
  { id: 'tiny', label: 'Tiny', sizeMB: 75, ramGB: 1, speed: 'En hızlı', quality: 'Düşük', note: 'Hızlı taslak / test için.', installed: false, actualMB: 0 },
  { id: 'small', label: 'Small', sizeMB: 466, ramGB: 2, speed: 'Hızlı', quality: 'Orta', note: 'Türkçe için pratik minimum.', installed: true, actualMB: 466 },
  { id: 'large-v3-turbo', label: 'Large v3 Turbo', sizeMB: 1620, ramGB: 4, speed: 'Hızlı (GPU)', quality: 'Çok iyi', note: 'Large kalitesine yakın, çok daha hızlı. Önerilen.', installed: true, actualMB: 1620 },
  { id: 'large-v3-turbo-q5', label: 'Large v3 Turbo (Q5)', sizeMB: 574, ramGB: 2, speed: 'Hızlı', quality: 'Çok iyi', note: "Turbo'nun sıkıştırılmış hali — az yer, benzer kalite.", installed: false, actualMB: 0 },
  { id: 'large-v3', label: 'Large v3', sizeMB: 2960, ramGB: 5, speed: 'Yavaş (GPU ister)', quality: 'En yüksek', note: 'En doğru. Güçlü GPU / bol RAM ister.', installed: false, actualMB: 0 },
];

const SAMPLE_SPECS = {
  chip: 'Apple M3 Pro', osName: 'macOS 15.1',
  gpu: { kind: 'metal', name: 'Apple M3 Pro GPU', vramGB: 18, accelerated: true },
  cores: 12, ramGB: 18, arch: 'arm64', platform: 'darwin',
};

const noop = () => {};
const AS = JSON.stringify;

// Build the preload-equivalent api stub as a string injected before renderer.js runs.
const STUB = `
window.api = {
  pathForFile: (f) => f && f.name || '',
  getSpecs: async () => (${AS(SAMPLE_SPECS)}),
  recommend: async () => ({ id: 'large-v3-turbo', reason: 'Apple Silicon GPU algılandı — Turbo en iyi hız/kalite dengesi.' }),
  listModels: async () => (${AS(SAMPLE_MODELS)}),
  downloadModel: async () => ({ ok: true }),
  cancelDownload: async () => ({}),
  deleteModel: async () => ({ ok: true }),
  pickFile: async () => null,
  transcribe: async () => ({ text: '', txtPath: '', srtPath: '' }),
  cancelTranscribe: async () => ({}),
  revealPath: async () => ({}), openPath: async () => ({}),
  readText: async () => '', saveText: async () => ({ ok: true, path: '' }),
  confirm: async () => true,
  getHistory: async () => ([]),
  deleteHistoryItem: async () => ({}), clearHistory: async () => ({}),
  analyze: async () => ({ ok: true, text: '' }),
  claudeStatus: async () => ({ ready: true, source: 'system', platform: 'mac-arm64' }),
  downloadClaude: async () => ({ ok: true }), cancelClaudeDownload: async () => ({}),
  claudeLogin: async () => ({ ok: true }),
  onClaudeProgress: () => {},
  exportPdf: async () => ({ ok: true, path: '' }),
  engineReady: async () => ({ whisper: true, whisperPath: '/bin/whisper-cli', ffmpeg: true, ffmpegPath: '/bin/ffmpeg' }),
  onDownloadProgress: () => {}, onTranscribeProgress: () => {},
  onTranscribeLog: () => {}, onTranscribeStage: () => {},
};
`;

const SAMPLE_TRANSCRIPT = `Bugünkü dersimizde ağ katmanındaki yönlendirme (routing) algoritmalarını ele alacağız. Öncelikle bir paketin kaynaktan hedefe nasıl ulaştığını, yönlendiricilerin yönlendirme tablolarını nasıl oluşturduğunu inceleyeceğiz.

Dijkstra algoritması, her düğümden diğer tüm düğümlere giden en kısa yolu bulmak için kullanılır. Bağlantı durumu (link-state) yönlendirmesinin temelini oluşturur; her yönlendirici, ağın tamamının topolojisini bilir ve en kısa yol ağacını kendisi hesaplar.

Buna karşılık mesafe-vektör (distance-vector) yönlendirmesinde her yönlendirici yalnızca komşularından gelen bilgiyi kullanır. Bellman-Ford denklemi ile tablolarını kademeli olarak günceller...`;

const SHOTS = [
  {
    name: 'transcribe',
    tab: 'transcribe',
    js: `
      // show a selected file + a finished transcript result
      (function(){
        var fl = document.getElementById('fileLabel'); if (fl) fl.textContent = 'Networkweek10.2.m4a';
        var drop = document.getElementById('dropZone'); if (drop) drop.classList.add('has-file');
        var sb = document.getElementById('startBtn'); if (sb) sb.disabled = false;
        var rw = document.getElementById('resultWrap'); if (rw) rw.hidden = false;
        var rt = document.getElementById('resultText'); if (rt) rt.value = ${AS(SAMPLE_TRANSCRIPT)};
        var sh = document.getElementById('savedHint'); if (sh) sh.textContent = 'Kaydedildi · Networkweek10.2_1796288254242.txt + .srt';
      })();
    `,
  },
  { name: 'models', tab: 'models', js: '' },
  { name: 'system', tab: 'system', js: '' },
];

async function capture(win, shot) {
  await win.webContents.executeJavaScript(`
    (function(){
      document.querySelectorAll('.tab').forEach(function(x){x.classList.remove('active')});
      document.querySelectorAll('.panel').forEach(function(x){x.classList.remove('active')});
      var tb = document.querySelector('.tab[data-tab="${shot.tab}"]'); if (tb) tb.classList.add('active');
      var pn = document.getElementById('tab-${shot.tab}'); if (pn) pn.classList.add('active');
      var ink = document.getElementById('tabInk');
      if (tb && ink) { ink.style.left = tb.offsetLeft+'px'; ink.style.width = tb.offsetWidth+'px'; }
    })();
  `);
  if (shot.js) await win.webContents.executeJavaScript(shot.js);
  await new Promise((r) => setTimeout(r, 450));
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(OUT, shot.name + '.png'), img.toPNG());
  console.log('wrote docs/img/' + shot.name + '.png');
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1120, height: 820, show: false,
    backgroundColor: '#0f1117',
    webPreferences: { preload: path.join(__dirname, 'shot-preload.js'), contextIsolation: false, nodeIntegration: false },
  });
  // Inject the api stub before any renderer script executes.
  win.webContents.on('did-start-loading', () => {});
  await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
  // Re-run init with the stub in place (preload set window.api already).
  await new Promise((r) => setTimeout(r, 700));
  for (const shot of SHOTS) {
    try { await capture(win, shot); } catch (e) { console.error('shot failed', shot.name, e.message); }
  }
  win.destroy();
  app.quit();
});
