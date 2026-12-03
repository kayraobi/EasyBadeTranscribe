'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

// ffmpeg-static returns the path to a bundled ffmpeg binary for the current platform.
let ffmpegPath = null;
try { ffmpegPath = require('ffmpeg-static'); } catch { /* resolved later */ }

/**
 * Resolve the whisper-cli binary.
 *  - dev (not packaged): use the locally built vendor binary
 *  - packaged: process.resourcesPath/bin/whisper-cli(.exe)  (from extraResources)
 */
function whisperBinary(app) {
  const exe = process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli';
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'bin', exe);
  }
  const plat = process.platform === 'win32' ? 'win' : (process.platform === 'darwin' ? 'mac' : 'linux');
  return path.join(app.getAppPath(), 'resources', 'bin', `${plat}-${os.arch()}`, exe);
}

// In a packaged app the ffmpeg path points inside the asar; electron-builder unpacks it.
function resolveFfmpeg() {
  if (!ffmpegPath) return null;
  return ffmpegPath.replace('app.asar', 'app.asar.unpacked');
}

// Convert any input to 16 kHz mono wav (what whisper.cpp expects). onLog(line) optional.
function toWav(input, outWav, onLog) {
  return new Promise((resolve, reject) => {
    const ff = resolveFfmpeg();
    if (!ff || !fs.existsSync(ff)) { reject(new Error('ffmpeg bulunamadı')); return; }
    const args = ['-y', '-i', input, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', outWav];
    const p = spawn(ff, args);
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); onLog && onLog(d.toString()); });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) resolve(outWav);
      else reject(new Error('Ses dönüştürme hatası (ffmpeg):\n' + err.slice(-800)));
    });
  });
}

/**
 * Transcribe a media file.
 * opts: { input, model, language, task, binary, outDir }
 *   language: ISO code ('tr','en',...) or 'auto'
 *   task: 'transcribe' | 'translate'  (translate = çeviri -> İngilizce)
 * callbacks: onProgress(pct 0..1), onLog(text), onStage(name)
 * Returns { text, txtPath, srtPath }. Honors controller.cancelled.
 */
function transcribe(opts, cb, controller) {
  const { input, model, language, task, binary, outDir } = opts;
  const onProgress = cb.onProgress || (() => {});
  const onLog = cb.onLog || (() => {});
  const onStage = cb.onStage || (() => {});

  return new Promise(async (resolve, reject) => {
    const base = path.join(outDir, path.parse(input).name + '_' + Date.now());
    const wav = base + '.16k.wav';
    let child = null;

    controller.kill = () => { controller.cancelled = true; if (child) try { child.kill('SIGKILL'); } catch {} };

    try {
      onStage('convert');
      onLog('Ses 16kHz mono WAV formatına dönüştürülüyor...\n');
      await toWav(input, wav, onLog);
      if (controller.cancelled) { cleanup(); reject(new Error('İptal edildi')); return; }

      onStage('transcribe');
      const args = [
        '-m', model,
        '-f', wav,
        '-of', base,
        '-otxt', '-osrt',
        '-pp',            // print progress
      ];
      if (language && language !== 'auto') args.push('-l', language);
      else args.push('-l', 'auto');
      if (task === 'translate') args.push('-tr');
      // reasonable defaults
      args.push('-t', String(Math.max(2, Math.min(8, os.cpus().length - 2))));

      child = spawn(binary, args);
      let stderr = '';
      const progRe = /progress\s*=\s*(\d+)%/i;

      child.stdout.on('data', (d) => onLog(d.toString()));
      child.stderr.on('data', (d) => {
        const s = d.toString();
        stderr += s;
        onLog(s);
        const m = s.match(progRe);
        if (m) onProgress(Math.min(0.99, parseInt(m[1], 10) / 100));
      });
      child.on('error', (e) => { cleanup(); reject(e); });
      child.on('close', (code) => {
        if (controller.cancelled) { cleanup(); reject(new Error('İptal edildi')); return; }
        if (code !== 0) { cleanup(); reject(new Error('Whisper hatası (kod ' + code + '):\n' + stderr.slice(-800))); return; }
        const txtPath = base + '.txt';
        const srtPath = base + '.srt';
        let text = '';
        try { text = fs.readFileSync(txtPath, 'utf8'); } catch {}
        onProgress(1);
        // keep txt/srt, drop the temp wav
        try { fs.unlinkSync(wav); } catch {}
        resolve({ text: text.trim(), txtPath, srtPath });
      });
    } catch (e) {
      cleanup();
      reject(e);
    }

    function cleanup() { try { fs.unlinkSync(wav); } catch {} }
  });
}

module.exports = { whisperBinary, transcribe, resolveFfmpeg };
