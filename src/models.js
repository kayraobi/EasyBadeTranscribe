'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const BASE = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/';

// Curated catalog. sizeMB = on-disk download size; ramGB = rough peak RAM while running.
// quant models use Q5 to shrink large models while keeping quality close to the fp16 original.
const MODELS = [
  { id: 'tiny',             file: 'ggml-tiny.bin',              label: 'Tiny',            sizeMB: 75,   ramGB: 1, speed: 'En hızlı', quality: 'Düşük',      note: 'Hızlı taslak / test için.',
    speedEn: 'Fastest', qualityEn: 'Low', noteEn: 'For quick drafts / testing.' },
  { id: 'base',             file: 'ggml-base.bin',              label: 'Base',            sizeMB: 142,  ramGB: 1, speed: 'Çok hızlı', quality: 'Orta-düşük', note: 'Zayıf makineler için güvenli.',
    speedEn: 'Very fast', qualityEn: 'Low-mid', noteEn: 'Safe for weak machines.' },
  { id: 'small',            file: 'ggml-small.bin',             label: 'Small',           sizeMB: 466,  ramGB: 2, speed: 'Hızlı',     quality: 'Orta',       note: 'Türkçe için pratik minimum.',
    speedEn: 'Fast', qualityEn: 'Medium', noteEn: 'Practical minimum for non-English.' },
  { id: 'medium',          file: 'ggml-medium.bin',            label: 'Medium',          sizeMB: 1530, ramGB: 3, speed: 'Orta',      quality: 'İyi',        note: 'CPU makinelerde iyi denge.',
    speedEn: 'Medium', qualityEn: 'Good', noteEn: 'Good balance on CPU-only machines.' },
  { id: 'large-v3-turbo',   file: 'ggml-large-v3-turbo.bin',    label: 'Large v3 Turbo',  sizeMB: 1620, ramGB: 4, speed: 'Hızlı (GPU)', quality: 'Çok iyi',  note: 'Large kalitesine yakın, çok daha hızlı. Önerilen.',
    speedEn: 'Fast (GPU)', qualityEn: 'Very good', noteEn: 'Near-large quality, much faster. Recommended.' },
  { id: 'large-v3-turbo-q5', file: 'ggml-large-v3-turbo-q5_0.bin', label: 'Large v3 Turbo (Q5)', sizeMB: 574, ramGB: 2, speed: 'Hızlı', quality: 'Çok iyi', note: 'Turbo\'nun sıkıştırılmış hali — az yer, benzer kalite.',
    speedEn: 'Fast', qualityEn: 'Very good', noteEn: 'Compressed Turbo — small size, similar quality.' },
  { id: 'large-v3',         file: 'ggml-large-v3.bin',          label: 'Large v3',        sizeMB: 2960, ramGB: 5, speed: 'Yavaş (GPU ister)', quality: 'En yüksek', note: 'En doğru. Güçlü GPU / bol RAM ister.',
    speedEn: 'Slow (needs GPU)', qualityEn: 'Highest', noteEn: 'Most accurate. Needs a strong GPU / lots of RAM.' },
];

function modelsDir(userDataPath) {
  const dir = path.join(userDataPath, 'models');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function modelPath(userDataPath, id) {
  const m = MODELS.find((x) => x.id === id);
  if (!m) return null;
  return path.join(modelsDir(userDataPath), m.file);
}

function listModels(userDataPath) {
  const dir = modelsDir(userDataPath);
  return MODELS.map((m) => {
    const p = path.join(dir, m.file);
    let installed = false;
    let actualMB = 0;
    try {
      const st = fs.statSync(p);
      // treat a reasonably-sized file as installed (guards against partial downloads)
      if (st.size > m.sizeMB * 1024 * 1024 * 0.7) { installed = true; actualMB = Math.round(st.size / 1048576); }
    } catch { /* not installed */ }
    return { ...m, installed, actualMB };
  });
}

function deleteModel(userDataPath, id) {
  const p = modelPath(userDataPath, id);
  if (p && fs.existsSync(p)) fs.unlinkSync(p);
  return true;
}

/**
 * Download a model, resumable + self-healing on slow/flaky connections.
 *  - resumes from a .part file via HTTP Range
 *  - a 20s stall watchdog aborts and retries (resuming), many times
 *  - onProgress({received,total,pct,speed}) — speed in bytes/sec
 * Returns { promise, cancel }.
 */
function downloadModel(userDataPath, id, onProgress) {
  const m = MODELS.find((x) => x.id === id);
  if (!m) return { promise: Promise.reject(new Error('Bilinmeyen model: ' + id)), cancel() {} };
  const dest = path.join(modelsDir(userDataPath), m.file);
  const tmp = dest + '.part';
  const url = BASE + m.file;
  const state = { aborted: false, req: null };
  const MAX_ATTEMPTS = 60;

  const promise = new Promise((resolve, reject) => {
    let attempt = 0;
    let total = m.sizeMB * 1048576; // fallback until Content-Length is known

    const attemptOnce = () => {
      if (state.aborted) { reject(new Error('İptal edildi')); return; }

      let start = 0;
      try { start = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0; } catch {}
      const headers = { 'User-Agent': 'EasyBadeTranscribe' };
      if (start > 0) headers['Range'] = 'bytes=' + start + '-';

      let settled = false;
      let file = null;
      let received = start;
      let lastData = Date.now();
      let speed = 0, speedBytes = 0, speedT = Date.now();
      let watchdog = null;

      const cleanupStreams = () => { if (watchdog) clearInterval(watchdog); try { if (file) file.close(); } catch {} };

      const retryOrFail = (err, retryable) => {
        if (settled) return; settled = true;
        cleanupStreams();
        if (state.aborted) { reject(new Error('İptal edildi')); return; }
        if (retryable && attempt < MAX_ATTEMPTS) {
          attempt++;
          setTimeout(attemptOnce, Math.min(3000, 400 * attempt));
        } else { reject(err); }
      };

      const finishOk = () => {
        if (settled) return; settled = true;
        cleanupStreams();
        try {
          const sz = fs.statSync(tmp).size;
          if (total && sz < total) { settled = false; retryOrFail(new Error('eksik'), true); return; }
          fs.renameSync(tmp, dest);
        } catch (e) { reject(e); return; }
        resolve({ id, path: dest });
      };

      const get = (u, redirects) => {
        if (redirects > 6) { retryOrFail(new Error('Çok fazla yönlendirme'), false); return; }
        const req = https.get(u, { headers }, (res) => {
          const sc = res.statusCode;
          if ([301, 302, 303, 307, 308].includes(sc)) { res.resume(); return get(res.headers.location, redirects + 1); }
          if (sc === 416) { finishOk(); res.resume(); return; } // range beyond file = already complete
          if (sc !== 200 && sc !== 206) { res.resume(); retryOrFail(new Error('HTTP ' + sc), sc >= 500 || sc === 429); return; }

          // The server may ignore Range and send the whole file (200) — then restart from 0.
          const append = (sc === 206);
          if (!append) { received = 0; start = 0; }
          if (sc === 206 && res.headers['content-range']) {
            const mo = /\/(\d+)\s*$/.exec(res.headers['content-range']); if (mo) total = parseInt(mo[1], 10);
          } else if (res.headers['content-length']) {
            total = parseInt(res.headers['content-length'], 10);
          }
          file = fs.createWriteStream(tmp, { flags: append ? 'a' : 'w' });
          file.on('error', (e) => retryOrFail(e, false));

          res.on('data', (chunk) => {
            received += chunk.length; speedBytes += chunk.length; lastData = Date.now();
            const dt = (Date.now() - speedT) / 1000;
            if (dt >= 1) { speed = speedBytes / dt; speedBytes = 0; speedT = Date.now(); }
            onProgress && onProgress({ received, total, pct: total ? Math.min(1, received / total) : 0, speed });
          });
          res.on('error', (e) => retryOrFail(e, true));
          res.pipe(file, { end: true });
          file.on('finish', finishOk);

          watchdog = setInterval(() => {
            if (Date.now() - lastData > 20000) { try { req.destroy(new Error('stall')); } catch {} }
          }, 5000);
        });
        state.req = req;
        req.on('error', (e) => retryOrFail(e, true));
        req.setTimeout(30000, () => { try { req.destroy(new Error('timeout')); } catch {} });
      };

      get(url, 0);
    };

    attemptOnce();
  });

  const cancel = () => {
    state.aborted = true;
    if (state.req) { try { state.req.destroy(new Error('aborted')); } catch {} }
    try { fs.unlinkSync(tmp); } catch {}
  };

  return { promise, cancel };
}

module.exports = { MODELS, listModels, deleteModel, downloadModel, modelPath, modelsDir };
