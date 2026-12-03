'use strict';
const t = (k, p) => window.I18N.t(k, p);
const langName = (c) => window.I18N.langName(c);
const $ = (id) => document.getElementById(id);

let selectedFile = null;
let specs = null;
let modelsCache = [];
let recommendedId = null;
let lastText = '';           // last transcript text (for Analyze → "use last text")

// ---------- inline icons ----------
const ICONS = {
  download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a2 2 0 002 2h6a2 2 0 002-2l1-13M9 7V4h6v3"/>',
  folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h10"/>',
  save: '<path d="M5 3h11l3 3v13a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z"/><path d="M8 3v5h7M8 21v-7h8v7"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h4"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.4l6-.9z"/>',
  sparkle: '<path d="M12 3l1.6 4.8L18 9l-4.4 1.2L12 15l-1.6-4.8L6 9l4.4-1.2z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
};
function icon(name, cls) {
  return `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

// ---------- static i18n ----------
function applyStaticI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
  $('helpBox').innerHTML = t('help_html');
  document.documentElement.lang = window.I18N.getLang();
  document.querySelectorAll('.lt').forEach((b) => b.classList.toggle('active', b.dataset.lang === window.I18N.getLang()));
  renderFileLabel();
  positionInk();
}

// ---------- tabs ----------
function positionInk() {
  const active = document.querySelector('.tab.active');
  const ink = $('tabInk');
  if (active && ink) { ink.style.left = active.offsetLeft + 'px'; ink.style.width = active.offsetWidth + 'px'; }
}
document.querySelectorAll('.tab').forEach((tb) => {
  tb.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((x) => x.classList.remove('active'));
    tb.classList.add('active');
    $('tab-' + tb.dataset.tab).classList.add('active');
    positionInk();
    if (tb.dataset.tab === 'history') loadHistory();
  });
});
window.addEventListener('resize', positionInk);

// ---------- language toggle ----------
document.querySelectorAll('.lt').forEach((b) => {
  b.addEventListener('click', () => {
    window.I18N.setLang(b.dataset.lang);
    applyStaticI18n();
    fillLanguages(true);
    fillClaudeModels();
    updateTaskHint();
    applyProvider();
    loadEngine();
    loadSpecs();
    refreshRecommendation();
    if ($('tab-history').classList.contains('active')) loadHistory();
  });
});

// ---------- source language dropdown ----------
function fillLanguages(keep) {
  const sel = $('language');
  const prev = keep ? sel.value : 'tr';
  sel.innerHTML = '';
  for (const code of window.I18N.LANG_ORDER) {
    const o = document.createElement('option');
    o.value = code; o.textContent = langName(code);
    sel.appendChild(o);
  }
  sel.value = prev || 'tr';
  if (!sel.dataset.bound) { sel.addEventListener('change', () => { refreshRecommendation(); updateTaskHint(); }); sel.dataset.bound = '1'; }
}

function updateTaskHint() {
  const task = $('task').value, lang = $('language').value, hint = $('taskHint');
  if (task === 'translate') hint.innerHTML = lang === 'en' ? t('th_translate_warn') : t('th_translate');
  else hint.innerHTML = t('th_transcribe', { lang: lang === 'auto' ? t('lang_in_rec') : langName(lang) });
}

// ---------- engine status ----------
async function loadEngine() {
  const e = await window.api.engineReady();
  const dot = (ok) => `<span class="dot ${ok ? 'on' : 'off'}"></span>`;
  $('engineStatus').innerHTML =
    `${dot(e.whisper)}whisper.cpp ${e.whisper ? '' : t('engine_missing')}<br>${dot(e.ffmpeg)}ffmpeg ${e.ffmpeg ? '' : t('engine_missing')}`;
}

// ---------- specs ----------
async function loadSpecs() {
  specs = await window.api.getSpecs();
  const g = specs.gpu;
  const gpuLine = g.accelerated
    ? `${g.name} · ${g.kind === 'metal' ? 'Metal (' + t('gpu_unified') + ' ' + g.vramGB + 'GB)' : g.kind.toUpperCase() + (g.vramGB ? ' ' + g.vramGB + 'GB' : '')}`
    : `${g.name} ${t('gpu_noaccel')}`;
  const rows = [
    [t('sp_os'), specs.os], [t('sp_arch'), specs.arch], [t('sp_cpu'), specs.chip],
    [t('sp_cores'), String(specs.cores)], [t('sp_ram'), specs.ramGB + ' GB'], [t('sp_gpu'), gpuLine],
  ];
  $('specsCard').innerHTML = rows.map(([k, v]) => `<div class="spec-row"><span>${k}</span><span>${escapeHtml(v)}</span></div>`).join('');
}

// ---------- recommendation ----------
async function refreshRecommendation() {
  const lang = $('language').value;
  const rec = await window.api.recommend(lang);
  recommendedId = rec.modelId;
  const m = modelsCache.find((x) => x.id === rec.modelId);
  const reasonTxt = rec.reasonCodes.map((c) => t('r_' + c, { lang: langName(lang) })).join(' · ');
  $('recBanner').innerHTML =
    `<span class="star">${icon('star')}</span><div>${t('rec_banner', { lang: langName(lang), model: m ? m.label : rec.modelId })}` +
    `<br><span class="hint">${escapeHtml(reasonTxt)}</span></div>`;
  renderModels();
  renderModelSelect();
}

// ---------- models ----------
async function loadModels() { modelsCache = await window.api.listModels(); renderModels(); renderModelSelect(); }
function sizeTxt(mb) { return mb >= 1000 ? (mb / 1000).toFixed(1) + ' GB' : mb + ' MB'; }

const downloading = new Map();
function dlMetaText(st) {
  if (!st || !st.total) return t('dl_starting');
  const spd = st.speed ? ` · ${(st.speed / 1048576).toFixed(1)} MB/s` : '';
  return `${(st.received / 1048576).toFixed(0)} / ${(st.total / 1048576).toFixed(0)} MB (${(st.pct * 100).toFixed(0)}%)${spd}`;
}

function renderModels() {
  const list = $('modelList'); list.innerHTML = '';
  const useEn = window.I18N.getLang() !== 'tr';
  modelsCache.forEach((m, i) => {
    const el = document.createElement('div');
    el.className = 'model' + (m.id === recommendedId ? ' rec' : '');
    el.style.animationDelay = (i * 40) + 'ms';
    const badges =
      (m.id === recommendedId ? `<span class="badge">${t('badge_rec')}</span>` : '') +
      (m.installed ? `<span class="badge installed">${t('badge_installed')}</span>` : '') +
      (m.id.includes('q5') ? '<span class="badge q">Q5</span>' : '');
    const speed = useEn ? m.speedEn : m.speed, quality = useEn ? m.qualityEn : m.quality, note = useEn ? m.noteEn : m.note;
    el.innerHTML = `
      <div class="mi">
        <h3>${m.label} ${badges}</h3>
        <div class="meta">${sizeTxt(m.sizeMB)} · ~${m.ramGB} GB ${t('lbl_ram')} · ${t('lbl_speed')}: ${speed} · ${t('lbl_quality')}: ${quality}</div>
        <div class="note">${note}</div>
      </div>
      <div class="mactions" id="mact-${m.id}"></div>`;
    list.appendChild(el);
    renderModelActions(m);
  });
}

function renderModelActions(m) {
  const box = $('mact-' + m.id); if (!box) return;
  if (downloading.has(m.id)) {
    const st = downloading.get(m.id);
    box.innerHTML = `
      <div class="mini-bar"><div id="dlbar-${m.id}" style="width:${(st.pct * 100).toFixed(1)}%"></div></div>
      <div class="dl-meta" id="dlmeta-${m.id}">${dlMetaText(st)}</div>
      <button class="ghost sm" id="dlcancel-${m.id}">${t('dl_cancel')}</button>`;
    $('dlcancel-' + m.id).onclick = () => { window.api.cancelDownload(m.id); downloading.delete(m.id); renderModelActions(m); };
  } else if (m.installed) {
    box.innerHTML = `<button class="ghost sm" id="del-${m.id}">${icon('trash')}${t('btn_delete')}</button>`;
    $('del-' + m.id).onclick = async () => {
      const ok = await window.api.confirm({ title: t('confirm_del_model_title'), message: t('confirm_del_model_msg', { model: m.label }), okLabel: t('btn_yes'), cancelLabel: t('btn_no'), danger: true });
      if (!ok) return;
      await window.api.deleteModel(m.id); await loadModels(); refreshRecommendation();
    };
  } else {
    box.innerHTML = `<button class="primary" id="dl-${m.id}" style="padding:8px 16px;font-size:13px">${icon('download')}${t('btn_download')}</button>`;
    $('dl-' + m.id).onclick = () => startDownload(m.id);
  }
}

async function startDownload(id) {
  if (downloading.has(id)) return;
  downloading.set(id, { pct: 0, received: 0, total: 0, speed: 0 });
  const m = modelsCache.find((x) => x.id === id);
  if (m) renderModelActions(m);
  const res = await window.api.downloadModel(id);
  downloading.delete(id);
  if (res.ok) { await loadModels(); refreshRecommendation(); }
  else if (/iptal|abort|cancel/i.test(res.error || '')) { if (m) renderModelActions(m); }
  else {
    const box = $('mact-' + id);
    if (box) { box.innerHTML = `<div class="dl-meta" style="color:var(--bad)">${escapeHtml(res.error)}</div><button class="primary" id="rt-${id}" style="padding:8px 16px;font-size:13px">${icon('download')}${t('btn_retry')}</button>`; $('rt-' + id).onclick = () => startDownload(id); }
  }
}

window.api.onDownloadProgress((d) => {
  const st = downloading.get(d.id);
  if (st) { st.pct = d.pct; st.received = d.received; st.total = d.total; st.speed = d.speed; }
  const bar = $('dlbar-' + d.id), meta = $('dlmeta-' + d.id);
  if (bar) bar.style.width = (d.pct * 100).toFixed(1) + '%';
  if (meta) meta.textContent = dlMetaText(st || d);
});

// ---------- model select ----------
function renderModelSelect() {
  const sel = $('modelSelect'); const prev = sel.value; sel.innerHTML = '';
  for (const m of modelsCache) {
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = `${m.label} ${m.installed ? t('installed_mark') : t('not_installed')}${m.id === recommendedId ? ' ' + t('rec_suffix') : ''}`;
    sel.appendChild(o);
  }
  const installed = modelsCache.filter((m) => m.installed);
  let pick = prev && modelsCache.find((m) => m.id === prev) ? prev : null;
  if (!pick && recommendedId) pick = recommendedId;
  if (!pick && installed.length) pick = installed[0].id;
  if (pick) sel.value = pick;
  updateModelHint(); updateStartState();
}
function updateModelHint() {
  const sel = $('modelSelect'), hint = $('modelHint'), m = modelsCache.find((x) => x.id === sel.value);
  if (!m) { hint.textContent = ''; return; }
  if (m.installed) hint.innerHTML = t('mh_ready', { model: m.label });
  else {
    hint.innerHTML = t('mh_missing', { model: m.label, size: sizeTxt(m.sizeMB) }) + `<button class="link" id="inlineDl">${t('mh_dl_link')}</button>`;
    const btn = $('inlineDl'); if (btn) btn.onclick = () => { document.querySelector('.tab[data-tab="models"]').click(); startDownload(m.id); };
  }
}

// ---------- file selection ----------
function renderFileLabel() {
  const dz = $('dropZone');
  if (selectedFile) {
    dz.classList.add('has-file');
    $('fileLabel').innerHTML = `<b>${escapeHtml(baseName(selectedFile))}</b> — <button class="link" id="browseBtn2">${t('drop_change')}</button>`;
    $('browseBtn2').onclick = pick;
  } else {
    dz.classList.remove('has-file');
    $('fileLabel').innerHTML = `${t('drop_main_a')}<button class="link" id="browseBtn">${t('drop_browse')}</button>`;
    $('browseBtn').onclick = pick;
  }
}
function setFile(p) { selectedFile = p; renderFileLabel(); updateStartState(); }
async function pick() { const p = await window.api.pickFile(); if (p) setFile(p); }
$('dropZone').addEventListener('click', (e) => { if (e.target.tagName !== 'BUTTON' && !e.target.closest('button')) pick(); });
$('dropZone').addEventListener('dragover', (e) => { e.preventDefault(); $('dropZone').classList.add('hover'); });
$('dropZone').addEventListener('dragleave', () => $('dropZone').classList.remove('hover'));
$('dropZone').addEventListener('drop', (e) => { e.preventDefault(); $('dropZone').classList.remove('hover'); const f = e.dataTransfer.files[0]; if (f) { const p = window.api.pathForFile(f); if (p) setFile(p); } });

function updateStartState() {
  const m = modelsCache.find((x) => x.id === $('modelSelect').value);
  $('startBtn').disabled = !(selectedFile && m && m.installed);
}

// ---------- transcribe ----------
let running = false;
$('startBtn').onclick = async () => {
  if (running) return;
  running = true;
  $('startBtn').disabled = true; $('cancelBtn').hidden = false;
  $('resultWrap').hidden = true; $('progressWrap').hidden = false;
  $('bar').style.width = '0%'; $('pctLabel').textContent = '0%'; $('log').textContent = '';
  setStage('convert');
  const res = await window.api.transcribe({ filePath: selectedFile, modelId: $('modelSelect').value, language: $('language').value, task: $('task').value });
  running = false; $('cancelBtn').hidden = true;
  if (res.ok) {
    $('stageLabel').textContent = t('st_done');
    lastText = res.text || '';
    $('resultText').value = res.text || t('result_empty');
    $('resultWrap').hidden = false;
    $('savedHint').textContent = t('saved', { txt: res.txtPath, srt: res.srtPath });
    $('revealBtn').onclick = () => window.api.revealPath(res.txtPath);
  } else {
    $('stageLabel').textContent = t('st_error');
    $('log').textContent += '\n[ERROR] ' + res.error;
    const lb = document.querySelector('.logbox'); if (lb) lb.open = true;
  }
  updateStartState();
};
$('cancelBtn').onclick = () => window.api.cancelTranscribe();
$('task').addEventListener('change', updateTaskHint);
function setStage(s) { $('stageLabel').textContent = s === 'convert' ? t('stage_convert') : (s === 'transcribe' ? t('stage_transcribe') : s); }
window.api.onTranscribeStage((s) => setStage(s));
window.api.onTranscribeProgress((p) => { $('bar').style.width = (p * 100).toFixed(0) + '%'; $('pctLabel').textContent = (p * 100).toFixed(0) + '%'; });
window.api.onTranscribeLog((text) => { const pre = $('log'); pre.textContent += text; pre.scrollTop = pre.scrollHeight; });
$('copyBtn').onclick = () => navigator.clipboard.writeText($('resultText').value);
$('saveBtn').onclick = async () => { const r = await window.api.saveText($('resultText').value, baseName(selectedFile || 'transcript') + '.txt'); if (r.ok) $('savedHint').textContent = t('saved_simple', { path: r.path }); };
$('modelSelect').addEventListener('change', () => { updateModelHint(); updateStartState(); });

// ---------- history ----------
async function loadHistory() {
  const items = await window.api.getHistory();
  const list = $('historyList');
  $('histCount').textContent = items.length ? items.length + '' : '';
  $('clearHistBtn').style.display = items.length ? '' : 'none';
  if (!items.length) { list.innerHTML = `<div class="empty-state">${t('hist_empty')}</div>`; return; }
  list.innerHTML = '';
  items.forEach((h, i) => {
    const el = document.createElement('div');
    el.className = 'history-item'; el.style.animationDelay = (i * 30) + 'ms';
    const d = new Date(h.date);
    const dateStr = d.toLocaleString();
    const meta = `${dateStr} · ${h.model} · ${langName(h.language) || h.language}`;
    el.innerHTML = `
      <div class="hi">
        <div class="hname">${escapeHtml(h.file)}</div>
        <div class="hmeta">${escapeHtml(meta)}</div>
        ${h.preview ? `<div class="hprev">${escapeHtml(h.preview)}…</div>` : ''}
      </div>
      <div class="hactions">
        <button class="ghost sm" data-act="view">${icon('eye')}${t('hist_load')}</button>
        <button class="ghost sm" data-act="folder">${icon('folder')}</button>
        <button class="ghost sm" data-act="del">${icon('trash')}</button>
      </div>`;
    el.querySelector('[data-act="view"]').onclick = async () => {
      const r = await window.api.readText(h.txtPath);
      if (r.ok) {
        lastText = r.text;
        document.querySelector('.tab[data-tab="transcribe"]').click();
        $('resultText').value = r.text; $('resultWrap').hidden = false;
        $('savedHint').textContent = h.txtPath;
        $('revealBtn').onclick = () => window.api.revealPath(h.txtPath);
      }
    };
    el.querySelector('[data-act="folder"]').onclick = () => window.api.revealPath(h.txtPath);
    el.querySelector('[data-act="del"]').onclick = async () => {
      const ok = await window.api.confirm({ title: t('confirm_del_hist_title'), message: t('confirm_del_hist_msg'), okLabel: t('btn_yes'), cancelLabel: t('btn_no'), danger: true });
      if (!ok) return;
      await window.api.deleteHistoryItem(h.id); loadHistory();
    };
    list.appendChild(el);
  });
}
$('clearHistBtn').onclick = async () => {
  const ok = await window.api.confirm({ title: t('hist_clear'), message: t('confirm_clear_hist_msg'), okLabel: t('btn_yes'), cancelLabel: t('btn_no'), danger: true });
  if (!ok) return;
  await window.api.clearHistory(); loadHistory();
};

// ---------- analyze (Claude) ----------
const CLAUDE_MODELS = [
  { id: 'claude-opus-4-8', label: 'Opus 4.8 — en güçlü' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5 — dengeli' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5 — hızlı/ucuz' },
];
function fillClaudeModels() {
  const sel = $('claudeModel'); const prev = sel.value; sel.innerHTML = '';
  for (const m of CLAUDE_MODELS) { const o = document.createElement('option'); o.value = m.id; o.textContent = m.label; sel.appendChild(o); }
  sel.value = prev || localStorage.getItem('claudeModel') || 'claude-sonnet-5';
}
$('claudeModel') && $('claudeModel').addEventListener('change', () => localStorage.setItem('claudeModel', $('claudeModel').value));

let claudeStat = { ready: false };
let claudeDownloading = false;
async function setupProvider() {
  claudeStat = await window.api.claudeStatus();
  const sel = $('provider');
  sel.value = localStorage.getItem('analyzeProvider') || 'cli';
  applyProvider();
  sel.onchange = () => { localStorage.setItem('analyzeProvider', sel.value); applyProvider(); };
}
function applyProvider() {
  const isCli = $('provider').value === 'cli';
  $('apiCard').style.display = isCli ? 'none' : '';
  $('apiModelField').style.display = isCli ? 'none' : '';
  $('provHint').innerHTML = '';
  $('claudeSetup').style.display = isCli ? '' : 'none';
  if (isCli) renderClaudeSetup();
}
function renderClaudeSetup() {
  const box = $('claudeSetup');
  if (claudeDownloading) return;
  if (claudeStat.ready) {
    box.innerHTML = `<span class="hint" style="color:var(--good)">${t('an_claude_ready')}</span>
      <div style="margin-top:8px"><button class="ghost sm" id="loginBtn">${t('an_login')}</button></div>
      <span class="hint" id="loginHint" style="display:block;margin-top:6px"></span>`;
    $('loginBtn').onclick = async () => { const r = await window.api.claudeLogin(); if (r.ok) $('loginHint').textContent = t('an_login_started'); else toast(r.error); };
  } else {
    box.innerHTML = `<span class="hint" style="color:var(--warn)">${t('an_claude_need')}</span>
      <div style="margin-top:8px"><button class="primary" id="dlClaudeBtn" style="padding:8px 16px;font-size:13px">${t('an_dl_claude')}</button></div>`;
    $('dlClaudeBtn').onclick = startClaudeDownload;
  }
}
async function startClaudeDownload() {
  claudeDownloading = true;
  const box = $('claudeSetup');
  box.innerHTML = `<div class="mini-bar" style="width:100%"><div id="cldBar"></div></div>
    <div class="dl-meta" id="cldMeta" style="margin-top:6px">${t('an_dling')}</div>
    <button class="ghost sm" id="cldCancel" style="margin-top:6px">${t('dl_cancel')}</button>`;
  $('cldCancel').onclick = () => window.api.cancelClaudeDownload();
  const res = await window.api.downloadClaude();
  claudeDownloading = false;
  if (res.ok) { claudeStat = await window.api.claudeStatus(); renderClaudeSetup(); }
  else {
    box.innerHTML = `<span class="hint" style="color:var(--bad)">${escapeHtml(res.error)}</span>
      <div style="margin-top:8px"><button class="primary" id="dlClaudeBtn" style="padding:8px 16px;font-size:13px">${t('btn_retry')}</button></div>`;
    $('dlClaudeBtn').onclick = startClaudeDownload;
  }
}
window.api.onClaudeProgress((d) => {
  const bar = $('cldBar'), meta = $('cldMeta');
  if (bar) bar.style.width = (d.pct * 100).toFixed(1) + '%';
  if (meta) meta.textContent = `${(d.received / 1048576).toFixed(0)} / ${(d.total / 1048576).toFixed(0)} MB (${(d.pct * 100).toFixed(0)}%)${d.speed ? ' · ' + (d.speed / 1048576).toFixed(1) + ' MB/s' : ''}`;
});

$('saveKeyBtn').onclick = () => {
  const k = $('apiKey').value.trim();
  localStorage.setItem('anthropicKey', k);
  const hint = $('saveKeyBtn'); const old = hint.textContent;
  hint.textContent = t('an_apikey_saved'); setTimeout(() => hint.textContent = old, 1500);
};
$('useLastBtn').onclick = () => { $('analyzeSource').value = lastText || $('resultText').value || ''; };

let analyzing = false;
$('analyzeBtn').onclick = async () => {
  if (analyzing) return;
  const provider = $('provider').value;
  const key = ($('apiKey').value.trim() || localStorage.getItem('anthropicKey') || '').trim();
  const text = $('analyzeSource').value.trim();
  const prompt = $('analyzePrompt').value.trim();
  if (!text) return toast(t('an_need_text'));
  if (!prompt) return toast(t('an_need_prompt'));
  if (provider === 'api' && !key) return toast(t('an_need_key'));
  analyzing = true;
  const btn = $('analyzeBtn'); const label = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = `<span>${t('an_running')}</span>`;
  const res = await window.api.analyze({ provider, key, model: $('claudeModel').value, text, prompt });
  analyzing = false; btn.disabled = false; btn.innerHTML = label;
  if (res.ok) {
    $('analyzeResult').innerHTML = mdToHtml(res.text);
    $('analyzeResult').dataset.raw = res.text;
    $('analyzeResultWrap').hidden = false;
  } else { toast(res.error || 'error'); }
};
$('anCopyBtn').onclick = () => navigator.clipboard.writeText($('analyzeResult').dataset.raw || $('analyzeResult').innerText);
$('anPdfBtn').onclick = async () => {
  await window.api.exportPdf({ html: $('analyzeResult').innerHTML, title: 'EasyBadeTranscribe' });
};

// ---------- tiny helpers ----------
function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#2a2036;border:1px solid var(--bad);color:#fff;padding:10px 18px;border-radius:10px;z-index:50;box-shadow:0 8px 24px rgba(0,0,0,.4)'; document.body.appendChild(el); }
  el.textContent = msg; el.style.opacity = '1';
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; }, 2600);
}
function baseName(p) { return (p || '').split(/[\\/]/).pop(); }
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// minimal, safe markdown → html (escape first, then format)
function mdToHtml(src) {
  let s = escapeHtml(src || '');
  const blocks = [];
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => { blocks.push(c); return ' ' + (blocks.length - 1) + ' '; });
  s = s.replace(/^### (.*)$/gm, '<h3>$1</h3>').replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
  // lists
  s = s.replace(/(?:^|\n)((?:[-*] .*(?:\n|$))+)/g, (m, g) => '\n<ul>' + g.trim().split('\n').map((l) => '<li>' + l.replace(/^[-*] /, '') + '</li>').join('') + '</ul>');
  s = s.replace(/(?:^|\n)((?:\d+\. .*(?:\n|$))+)/g, (m, g) => '\n<ol>' + g.trim().split('\n').map((l) => '<li>' + l.replace(/^\d+\. /, '') + '</li>').join('') + '</ol>');
  s = s.split(/\n{2,}/).map((p) => (/^\s*<(h\d|ul|ol|pre)/.test(p) ? p : '<p>' + p.replace(/\n/g, '<br>') + '</p>')).join('\n');
  s = s.replace(/ (\d+) /g, (_, i) => '<pre><code>' + blocks[i] + '</code></pre>');
  return s;
}

// ---------- init ----------
(async function init() {
  applyStaticI18n();
  fillLanguages();
  fillClaudeModels();
  updateTaskHint();
  $('apiKey').value = localStorage.getItem('anthropicKey') || '';
  await setupProvider();
  await loadEngine();
  await loadSpecs();
  await loadModels();
  await refreshRecommendation();
  positionInk();
})();
