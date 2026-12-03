'use strict';
// Stub window.api so the real renderer boots with sample data (README screenshots only).
const SAMPLE_MODELS = [
  { id: 'tiny', label: 'Tiny', sizeMB: 75, ramGB: 1, speed: 'En hızlı', quality: 'Düşük', note: 'Hızlı taslak / test için.', installed: false, actualMB: 0 },
  { id: 'small', label: 'Small', sizeMB: 466, ramGB: 2, speed: 'Hızlı', quality: 'Orta', note: 'Türkçe için pratik minimum.', installed: true, actualMB: 466 },
  { id: 'large-v3-turbo', label: 'Large v3 Turbo', sizeMB: 1620, ramGB: 4, speed: 'Hızlı (GPU)', quality: 'Çok iyi', note: 'Large kalitesine yakın, çok daha hızlı. Önerilen.', installed: true, actualMB: 1620 },
  { id: 'large-v3-turbo-q5', label: 'Large v3 Turbo (Q5)', sizeMB: 574, ramGB: 2, speed: 'Hızlı', quality: 'Çok iyi', note: "Turbo'nun sıkıştırılmış hali — az yer, benzer kalite.", installed: false, actualMB: 0 },
  { id: 'large-v3', label: 'Large v3', sizeMB: 2960, ramGB: 5, speed: 'Yavaş (GPU ister)', quality: 'En yüksek', note: 'En doğru. Güçlü GPU / bol RAM ister.', installed: false, actualMB: 0 },
];
const SAMPLE_SPECS = {
  chip: 'Apple M3 Pro', os: 'macOS 15.1 (Sequoia)', osName: 'macOS 15.1',
  gpu: { kind: 'metal', name: 'Apple M3 Pro GPU', vramGB: 18, accelerated: true },
  cores: 12, ramGB: 18, arch: 'arm64', platform: 'darwin',
};
window.api = {
  pathForFile: (f) => (f && f.name) || '',
  getSpecs: async () => SAMPLE_SPECS,
  recommend: async () => ({ id: 'large-v3-turbo', reason: 'Apple Silicon GPU algılandı — Turbo en iyi hız/kalite dengesi.' }),
  listModels: async () => SAMPLE_MODELS,
  downloadModel: async () => ({ ok: true }),
  cancelDownload: async () => ({}),
  deleteModel: async () => ({ ok: true }),
  pickFile: async () => null,
  transcribe: async () => ({ text: '', txtPath: '', srtPath: '' }),
  cancelTranscribe: async () => ({}),
  revealPath: async () => ({}), openPath: async () => ({}),
  readText: async () => '', saveText: async () => ({ ok: true, path: '' }),
  confirm: async () => true,
  getHistory: async () => [],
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
