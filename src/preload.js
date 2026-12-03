'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  pathForFile: (file) => webUtils.getPathForFile(file),
  getSpecs: () => ipcRenderer.invoke('get-specs'),
  recommend: (language) => ipcRenderer.invoke('recommend', language),
  listModels: () => ipcRenderer.invoke('list-models'),
  downloadModel: (id) => ipcRenderer.invoke('download-model', id),
  cancelDownload: (id) => ipcRenderer.invoke('cancel-download', id),
  deleteModel: (id) => ipcRenderer.invoke('delete-model', id),
  pickFile: () => ipcRenderer.invoke('pick-file'),
  transcribe: (opts) => ipcRenderer.invoke('transcribe', opts),
  cancelTranscribe: () => ipcRenderer.invoke('cancel-transcribe'),
  revealPath: (p) => ipcRenderer.invoke('reveal-path', p),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  readText: (p) => ipcRenderer.invoke('read-text', p),
  saveText: (text, suggested) => ipcRenderer.invoke('save-text', { text, suggested }),
  confirm: (opts) => ipcRenderer.invoke('confirm', opts),
  getHistory: () => ipcRenderer.invoke('get-history'),
  deleteHistoryItem: (id) => ipcRenderer.invoke('delete-history-item', id),
  clearHistory: () => ipcRenderer.invoke('clear-history'),
  analyze: (opts) => ipcRenderer.invoke('analyze', opts),
  claudeStatus: () => ipcRenderer.invoke('claude-status'),
  downloadClaude: () => ipcRenderer.invoke('download-claude'),
  cancelClaudeDownload: () => ipcRenderer.invoke('cancel-claude-download'),
  claudeLogin: () => ipcRenderer.invoke('claude-login'),
  onClaudeProgress: (fn) => ipcRenderer.on('claude-progress', (_e, d) => fn(d)),
  exportPdf: (opts) => ipcRenderer.invoke('export-pdf', opts),
  engineReady: () => ipcRenderer.invoke('engine-ready'),

  // events
  onDownloadProgress: (fn) => ipcRenderer.on('download-progress', (_e, d) => fn(d)),
  onTranscribeProgress: (fn) => ipcRenderer.on('transcribe-progress', (_e, d) => fn(d)),
  onTranscribeLog: (fn) => ipcRenderer.on('transcribe-log', (_e, d) => fn(d)),
  onTranscribeStage: (fn) => ipcRenderer.on('transcribe-stage', (_e, d) => fn(d)),
});
