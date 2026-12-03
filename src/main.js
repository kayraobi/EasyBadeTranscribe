'use strict';
const { app, BrowserWindow, Menu, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const { spawn, execFileSync } = require('child_process');
const crypto = require('crypto');

// Fix the app name early so the macOS menu bar / About panel say EasyBadeTranscribe
// (the dock tooltip still reads "Electron" in dev; packaged builds use productName).
app.setName('EasyBadeTranscribe');

const hardware = require('./hardware');
const models = require('./models');
const whisper = require('./whisper');

let win;
const downloads = new Map();     // id -> { cancel }
let activeTranscribe = null;     // controller

// --- history (persisted list of past transcriptions) ----------------------
function historyFile() { return path.join(app.getPath('userData'), 'history.json'); }
function readHistory() {
  try { return JSON.parse(fs.readFileSync(historyFile(), 'utf8')); } catch { return []; }
}
function writeHistory(arr) {
  try { fs.writeFileSync(historyFile(), JSON.stringify(arr, null, 2)); } catch {}
}
function addHistory(entry) {
  const arr = readHistory();
  arr.unshift(entry);
  writeHistory(arr.slice(0, 200)); // keep last 200
}

function createWindow() {
  win = new BrowserWindow({
    width: 1040,
    height: 760,
    minWidth: 860,
    minHeight: 620,
    title: 'EasyBadeTranscribe',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ label: 'EasyBadeTranscribe', submenu: [
      { role: 'about', label: 'EasyBadeTranscribe Hakkında' },
      { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
      { type: 'separator' }, { role: 'quit', label: 'Çıkış' },
    ] }] : []),
    { label: 'Düzen', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Görünüm', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { role: 'window', label: 'Pencere', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'close' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  app.setAboutPanelOptions({ applicationName: 'EasyBadeTranscribe', applicationVersion: app.getVersion(), credits: 'Kayra Yılmaz' });
  // Dev dock/taskbar icon (packaged builds use build/icon.icns|ico via electron-builder).
  if (process.platform === 'darwin' && app.dock) {
    try { app.dock.setIcon(path.join(__dirname, '..', 'build', 'icon.png')); } catch {}
  }
  buildMenu();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// --- IPC -------------------------------------------------------------------

ipcMain.handle('get-specs', () => hardware.getSpecs());

ipcMain.handle('recommend', (_e, language) => {
  const specs = hardware.getSpecs();
  return hardware.recommendModel(specs, language);
});

ipcMain.handle('engine-ready', () => {
  const bin = whisper.whisperBinary(app);
  const ff = whisper.resolveFfmpeg();
  return {
    whisper: fs.existsSync(bin),
    whisperPath: bin,
    ffmpeg: !!ff && fs.existsSync(ff),
    ffmpegPath: ff,
  };
});

ipcMain.handle('list-models', () => models.listModels(app.getPath('userData')));

ipcMain.handle('download-model', async (_e, id) => {
  const ud = app.getPath('userData');
  try {
    const { promise, cancel } = models.downloadModel(ud, id, (p) => {
      win && win.webContents.send('download-progress', { id, ...p });
    });
    downloads.set(id, { cancel });
    const res = await promise;
    downloads.delete(id);
    return { ok: true, ...res };
  } catch (e) {
    downloads.delete(id);
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('cancel-download', (_e, id) => {
  const d = downloads.get(id);
  if (d) { d.cancel(); downloads.delete(id); }
  return true;
});

ipcMain.handle('delete-model', (_e, id) => {
  try { models.deleteModel(app.getPath('userData'), id); return { ok: true }; }
  catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('pick-file', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters: [
      { name: 'Ses/Video', extensions: ['mp3', 'm4a', 'wav', 'flac', 'ogg', 'aac', 'mp4', 'mov', 'mkv', 'webm', 'avi', 'opus', 'wma'] },
      { name: 'Tüm dosyalar', extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return null;
  return r.filePaths[0];
});

ipcMain.handle('transcribe', async (_e, opts) => {
  const ud = app.getPath('userData');
  const modelPath = models.modelPath(ud, opts.modelId);
  if (!modelPath || !fs.existsSync(modelPath)) {
    return { ok: false, error: 'Seçili model indirilmemiş. Önce modeli indir.' };
  }
  const binary = whisper.whisperBinary(app);
  if (!fs.existsSync(binary)) return { ok: false, error: 'whisper motoru bulunamadı: ' + binary };

  const outDir = path.join(app.getPath('documents'), 'EasyBadeTranscribe');
  fs.mkdirSync(outDir, { recursive: true });

  const controller = { cancelled: false, kill: null };
  activeTranscribe = controller;

  try {
    const res = await whisper.transcribe(
      { input: opts.filePath, model: modelPath, language: opts.language, task: opts.task, binary, outDir },
      {
        onProgress: (p) => win && win.webContents.send('transcribe-progress', p),
        onLog: (t) => win && win.webContents.send('transcribe-log', t),
        onStage: (s) => win && win.webContents.send('transcribe-stage', s),
      },
      controller,
    );
    activeTranscribe = null;
    addHistory({
      id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
      date: new Date().toISOString(),
      file: path.basename(opts.filePath),
      sourcePath: opts.filePath,
      model: opts.modelId,
      language: opts.language,
      task: opts.task,
      txtPath: res.txtPath,
      srtPath: res.srtPath,
      chars: (res.text || '').length,
      preview: (res.text || '').slice(0, 160),
    });
    return { ok: true, ...res, outDir };
  } catch (e) {
    activeTranscribe = null;
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('cancel-transcribe', () => {
  if (activeTranscribe && activeTranscribe.kill) activeTranscribe.kill();
  return true;
});

ipcMain.handle('reveal-path', (_e, p) => { if (p && fs.existsSync(p)) shell.showItemInFolder(p); return true; });
ipcMain.handle('open-path', (_e, p) => { if (p && fs.existsSync(p)) shell.openPath(p); return true; });
ipcMain.handle('read-text', (_e, p) => { try { return { ok: true, text: fs.readFileSync(p, 'utf8') }; } catch (e) { return { ok: false, error: e.message }; } });

ipcMain.handle('confirm', async (_e, { title, message, okLabel, cancelLabel, danger }) => {
  const r = await dialog.showMessageBox(win, {
    type: danger ? 'warning' : 'question',
    buttons: [okLabel || 'OK', cancelLabel || 'Cancel'],
    defaultId: 1, cancelId: 1,
    title: title || '', message: message || '',
  });
  return r.response === 0;
});

// history
ipcMain.handle('get-history', () => {
  // drop entries whose txt no longer exists, keep the list honest
  const arr = readHistory().filter((h) => { try { return fs.existsSync(h.txtPath); } catch { return false; } });
  return arr;
});
ipcMain.handle('delete-history-item', (_e, id) => {
  writeHistory(readHistory().filter((h) => h.id !== id));
  return { ok: true };
});
ipcMain.handle('clear-history', () => { writeHistory([]); return { ok: true }; });

// --- Claude Code binary (subscription path — no API cost) ------------------
const CLAUDE_BASE = 'https://downloads.claude.ai/claude-code-releases';
function claudePlatform() {
  const a = os.arch() === 'arm64' ? 'arm64' : 'x64';
  if (process.platform === 'darwin') return 'darwin-' + a;
  if (process.platform === 'win32') return 'win32-' + a;
  return 'linux-' + a;
}
function claudeBinDir() { const d = path.join(app.getPath('userData'), 'claude-bin'); fs.mkdirSync(d, { recursive: true }); return d; }
function downloadedClaudePath() { return path.join(claudeBinDir(), process.platform === 'win32' ? 'claude.exe' : 'claude'); }

// System-installed claude (if the user already has it, e.g. a developer).
let _sysClaude;
function findSystemClaude() {
  if (_sysClaude !== undefined) return _sysClaude;
  const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const cands = process.platform === 'win32'
    ? [path.join(process.env.LOCALAPPDATA || '', 'claude', exe)]
    : ['/opt/homebrew/bin/claude', '/usr/local/bin/claude', path.join(os.homedir(), '.claude', 'local', 'claude'), path.join(os.homedir(), '.local', 'bin', 'claude')];
  for (const c of cands) { try { if (c && fs.existsSync(c)) { _sysClaude = c; return c; } } catch {} }
  try {
    const p = execFileSync(process.env.SHELL || '/bin/zsh', ['-lc', 'command -v claude'], { encoding: 'utf8', timeout: 5000 }).trim();
    if (p && fs.existsSync(p)) { _sysClaude = p; return p; }
  } catch {}
  _sysClaude = null;
  return null;
}
// Prefer the app-downloaded binary, else a system install.
function resolveClaudeBin() {
  const dl = downloadedClaudePath();
  if (fs.existsSync(dl)) return dl;
  return findSystemClaude();
}

function httpsText(url) {
  return new Promise((resolve, reject) => {
    const get = (u, r) => {
      if (r > 6) return reject(new Error('çok fazla yönlendirme'));
      https.get(u, { headers: { 'User-Agent': 'EasyBadeTranscribe' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) { res.resume(); return get(res.headers.location, r + 1); }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
        let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve(d));
      }).on('error', reject);
    };
    get(url, 0);
  });
}

const claudeDl = { aborted: false, req: null };
function downloadClaudeBinary(url, dest, total, sha256, onProgress) {
  return new Promise((resolve, reject) => {
    const tmp = dest + '.part';
    const file = fs.createWriteStream(tmp);
    const hash = crypto.createHash('sha256');
    let received = 0, speedT = Date.now(), speedBytes = 0, speed = 0;
    const get = (u, r) => {
      if (r > 6) return reject(new Error('çok fazla yönlendirme'));
      const req = https.get(u, { headers: { 'User-Agent': 'EasyBadeTranscribe' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode)) { res.resume(); return get(res.headers.location, r + 1); }
        if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
        if (res.headers['content-length']) total = parseInt(res.headers['content-length'], 10) || total;
        res.on('data', (chunk) => {
          received += chunk.length; speedBytes += chunk.length; hash.update(chunk);
          const dt = (Date.now() - speedT) / 1000; if (dt >= 1) { speed = speedBytes / dt; speedBytes = 0; speedT = Date.now(); }
          onProgress && onProgress({ received, total, pct: total ? Math.min(1, received / total) : 0, speed });
        });
        res.on('error', reject);
        res.pipe(file);
        file.on('finish', () => file.close(() => {
          const got = hash.digest('hex');
          if (sha256 && got !== sha256) { try { fs.unlinkSync(tmp); } catch {} return reject(new Error('sha256 eşleşmedi (bozuk indirme)')); }
          try { fs.renameSync(tmp, dest); } catch (e) { return reject(e); }
          resolve();
        }));
      });
      claudeDl.req = req;
      req.on('error', (e) => { try { fs.unlinkSync(tmp); } catch {} reject(claudeDl.aborted ? new Error('İptal edildi') : e); });
    };
    get(url, 0);
  });
}

ipcMain.handle('claude-status', () => {
  const dl = downloadedClaudePath();
  if (fs.existsSync(dl)) return { ready: true, source: 'downloaded' };
  const sys = findSystemClaude();
  return { ready: !!sys, source: sys ? 'system' : null, platform: claudePlatform() };
});

ipcMain.handle('download-claude', async () => {
  try {
    claudeDl.aborted = false;
    const v = (await httpsText(CLAUDE_BASE + '/latest')).trim();
    if (!/^\d+\.\d+\.\d+/.test(v)) throw new Error('sürüm alınamadı');
    const plat = claudePlatform();
    const manifest = JSON.parse(await httpsText(`${CLAUDE_BASE}/${v}/manifest.json`));
    const entry = manifest.platforms && manifest.platforms[plat];
    if (!entry) throw new Error('platform desteklenmiyor: ' + plat);
    await downloadClaudeBinary(`${CLAUDE_BASE}/${v}/${plat}/claude`, downloadedClaudePath(), entry.size, entry.checksum,
      (p) => win && win.webContents.send('claude-progress', p));
    if (process.platform !== 'win32') { try { fs.chmodSync(downloadedClaudePath(), 0o755); } catch {} }
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('cancel-claude-download', () => { claudeDl.aborted = true; if (claudeDl.req) try { claudeDl.req.destroy(new Error('aborted')); } catch {} return true; });

// Open an interactive login (browser OAuth) in a terminal — `setup-token` stores a
// long-lived subscription token under ~/.claude that `claude -p` then uses.
ipcMain.handle('claude-login', () => {
  const bin = resolveClaudeBin();
  if (!bin) return { ok: false, error: 'Önce Claude indirilmeli.' };
  try {
    if (process.platform === 'darwin') {
      execFileSync('osascript', ['-e', 'tell application "Terminal" to activate',
        '-e', `tell application "Terminal" to do script ${JSON.stringify('"' + bin + '" setup-token')}`]);
    } else if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '"Claude login"', 'cmd', '/k', `"${bin}" setup-token`], { detached: true, windowsHide: false });
    } else {
      spawn('x-terminal-emulator', ['-e', `${bin} setup-token`], { detached: true });
    }
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

function analyzeCli(text, prompt) {
  return new Promise((resolve) => {
    const bin = resolveClaudeBin();
    if (!bin) { resolve({ ok: false, error: 'Claude Code bulunamadı. Önce «İndir» ile kur, sonra «Giriş yap».' }); return; }
    const full = `${prompt}\n\n----- METİN / TEXT -----\n${text}`;
    const child = spawn(bin, ['-p'], { env: { ...process.env, PATH: (process.env.PATH || '') + ':/opt/homebrew/bin:/usr/local/bin' } });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => resolve({ ok: false, error: 'claude çalıştırılamadı: ' + e.message }));
    child.on('close', (code) => {
      if (code === 0) resolve({ ok: true, text: out.trim() || '(boş yanıt)' });
      else resolve({ ok: false, error: (err.trim() || ('claude çıkış kodu ' + code)) + '\n(Giriş yapmadıysan terminalde `claude` ile giriş yap.)' });
    });
    try { child.stdin.write(full); child.stdin.end(); } catch (e) { resolve({ ok: false, error: e.message }); }
  });
}

// --- Claude analyze — subscription (CLI) or API key; no preset prompt ------
ipcMain.handle('analyze', (_e, { provider, key, model, text, prompt }) => {
  if (provider === 'cli') return analyzeCli(text, prompt);
  return new Promise((resolve) => {
    if (!key) { resolve({ ok: false, error: 'API anahtarı yok' }); return; }
    const body = JSON.stringify({
      model: model || 'claude-sonnet-5',
      max_tokens: 8000,
      // Neutral system line — the user's prompt is the only instruction.
      system: 'Follow the user\'s instruction about the text they provide. Answer in the language of the user\'s instruction.',
      messages: [{ role: 'user', content: `${prompt}\n\n----- METİN / TEXT -----\n${text}` }],
    });
    const req = https.request('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-length': Buffer.byteLength(body),
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          const j = JSON.parse(data);
          if (res.statusCode !== 200) {
            const msg = j.error?.message || ('HTTP ' + res.statusCode);
            resolve({ ok: false, error: msg });
            return;
          }
          if (j.stop_reason === 'refusal') { resolve({ ok: false, error: 'Model bu isteği reddetti.' }); return; }
          const out = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
          resolve({ ok: true, text: out || '(boş yanıt)' });
        } catch (e) { resolve({ ok: false, error: 'Yanıt çözümlenemedi: ' + e.message }); }
      });
    });
    req.on('error', (e) => resolve({ ok: false, error: e.message }));
    req.write(body);
    req.end();
  });
});

ipcMain.handle('export-pdf', async (_e, { html, title }) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: (title || 'analiz') + '.pdf',
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  const doc = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,"Segoe UI",sans-serif;padding:40px;line-height:1.6;color:#111;max-width:760px;margin:auto}
    h1,h2,h3{line-height:1.3;margin:16px 0 8px} code{background:#f0f0f0;padding:1px 5px;border-radius:4px;font-size:90%}
    pre{background:#f5f5f5;padding:12px;border-radius:8px;overflow:auto} ul,ol{line-height:1.7}
    table{border-collapse:collapse} td,th{border:1px solid #ccc;padding:6px 10px}</style></head><body>${html || ''}</body></html>`;
  const tmp = path.join(app.getPath('temp'), 'ebt_pdf_' + Date.now() + '.html');
  fs.writeFileSync(tmp, doc, 'utf8');
  const pdfWin = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  try {
    await pdfWin.loadFile(tmp);
    const data = await pdfWin.webContents.printToPDF({ printBackground: true });
    fs.writeFileSync(r.filePath, data);
    return { ok: true, path: r.filePath };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally {
    pdfWin.destroy();
    try { fs.unlinkSync(tmp); } catch {}
  }
});

ipcMain.handle('save-text', async (_e, { text, suggested }) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: suggested || 'transkript.txt',
    filters: [{ name: 'Metin', extensions: ['txt'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, text, 'utf8');
  return { ok: true, path: r.filePath };
});
