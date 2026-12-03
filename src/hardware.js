'use strict';
const os = require('os');
const { execFileSync } = require('child_process');

function sh(cmd, args) {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', timeout: 5000 }).trim();
  } catch {
    return '';
  }
}

// --- platform-specific GPU / chip detection -------------------------------

function detectMac() {
  const chip = sh('sysctl', ['-n', 'machdep.cpu.brand_string']) ||
               sh('sysctl', ['-n', 'hw.model']);
  const isAppleSilicon = os.arch() === 'arm64';
  const osName = ((sh('sw_vers', ['-productName']) || 'macOS') + ' ' + (sh('sw_vers', ['-productVersion']) || '')).trim();
  // On Apple Silicon the GPU shares unified memory with the CPU.
  const gpu = {
    kind: isAppleSilicon ? 'metal' : 'cpu',
    name: isAppleSilicon ? (chip || 'Apple Silicon GPU') : 'Intel/AMD (CPU)',
    vramGB: isAppleSilicon ? Math.round(os.totalmem() / 1073741824) : 0,
    accelerated: isAppleSilicon,
  };
  return { chip: chip || 'Mac', gpu, osName };
}

function detectWindows() {
  // Query the primary video controller via PowerShell CIM.
  const raw = sh('powershell', [
    '-NoProfile', '-Command',
    "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json -Compress",
  ]);
  let name = 'GPU';
  let vramGB = 0;
  try {
    let data = JSON.parse(raw);
    if (Array.isArray(data)) {
      // pick the adapter with the most VRAM (usually the discrete GPU)
      data.sort((a, b) => (b.AdapterRAM || 0) - (a.AdapterRAM || 0));
      data = data[0];
    }
    if (data) {
      name = data.Name || name;
      vramGB = Math.round((data.AdapterRAM || 0) / 1073741824);
    }
  } catch { /* leave defaults */ }

  const lname = name.toLowerCase();
  const isNvidia = /nvidia|geforce|rtx|gtx|quadro|tesla/.test(lname);
  const isAmd = /radeon|amd|rx /.test(lname);
  const chip = sh('powershell', [
    '-NoProfile', '-Command',
    "(Get-CimInstance Win32_Processor | Select-Object -First 1).Name",
  ]);
  const osName = sh('powershell', [
    '-NoProfile', '-Command',
    "(Get-CimInstance Win32_OperatingSystem).Caption",
  ]).replace(/^Microsoft\s+/i, '') || ('Windows ' + os.release());
  // AdapterRAM is a 32-bit field and caps at ~4GB; trust the GPU name for high VRAM cards.
  if (isNvidia && vramGB < 4) vramGB = 4;
  const gpu = {
    kind: isNvidia ? 'cuda' : (isAmd ? 'amd' : 'cpu'),
    name,
    vramGB,
    accelerated: isNvidia, // whisper.cpp Windows build ships CUDA; AMD/Intel fall back to CPU
  };
  return { chip: chip || 'CPU', gpu, osName };
}

function detectLinux() {
  const chip = sh('bash', ['-lc', "grep -m1 'model name' /proc/cpuinfo | cut -d: -f2"]).trim();
  const nv = sh('bash', ['-lc', 'command -v nvidia-smi >/dev/null && nvidia-smi --query-gpu=name,memory.total --format=csv,noheader || true']);
  let gpu = { kind: 'cpu', name: 'CPU', vramGB: 0, accelerated: false };
  if (nv) {
    const [gname, gmem] = nv.split(',').map((s) => s.trim());
    gpu = { kind: 'cuda', name: gname || 'NVIDIA GPU', vramGB: Math.round(parseInt(gmem) / 1024) || 4, accelerated: true };
  }
  return { chip: chip || 'CPU', gpu, osName: `${os.type()} ${os.release()}` };
}

// --- public API ------------------------------------------------------------

function getSpecs() {
  const platform = os.platform(); // 'darwin' | 'win32' | 'linux'
  let info;
  if (platform === 'darwin') info = detectMac();
  else if (platform === 'win32') info = detectWindows();
  else info = detectLinux();

  const ramGB = Math.round(os.totalmem() / 1073741824);
  const cores = os.cpus()?.length || 1;

  return {
    platform,
    os: info.osName || `${os.type()} ${os.release()}`,
    arch: os.arch(),
    chip: info.chip,
    cores,
    ramGB,
    gpu: info.gpu,
  };
}

/**
 * Pick a recommended model id for the given specs.
 * Turkish (and other non-English) transcription needs a bigger model to be usable,
 * so when the selected language is not English we bump the recommendation up a tier.
 */
function recommendModel(specs, language = 'tr') {
  const { ramGB, cores, gpu } = specs;
  const accel = gpu.accelerated;
  // Only discrete-GPU (CUDA) VRAM counts as real VRAM; on Apple Silicon memory is unified,
  // so we drive the recommendation off total RAM instead of treating all of it as VRAM.
  const cudaVram = gpu.kind === 'cuda' ? (gpu.vramGB || 0) : 0;

  // Tier order used for bumping.
  const tiers = ['tiny', 'base', 'small', 'medium', 'large-v3-turbo', 'large-v3'];
  let idx;
  // reasonCodes are translated in the renderer so the app can switch UI language.
  const reasonCodes = [];

  if ((cudaVram >= 10) || ramGB >= 32) {
    idx = 5; reasonCodes.push('gpu_strong');
  } else if (accel && (cudaVram >= 6 || ramGB >= 16)) {
    idx = 4; reasonCodes.push('gpu_turbo');
  } else if (accel && ramGB >= 8) {
    idx = 3; reasonCodes.push('gpu_medium');
  } else if (ramGB >= 16 && cores >= 8) {
    idx = 3; reasonCodes.push('cpu_medium');
  } else if (ramGB >= 8) {
    idx = 2; reasonCodes.push('mid_small');
  } else if (ramGB >= 4) {
    idx = 1; reasonCodes.push('low_base');
  } else {
    idx = 0; reasonCodes.push('low_tiny');
  }

  // Non-English accuracy bump (cap at large-v3-turbo to keep it practical).
  if (language && language !== 'en' && language !== 'auto') {
    if (idx < 2) { idx = Math.min(idx + 1, 2); reasonCodes.push('bump'); }
    else if (idx === 2 || idx === 3) { idx = Math.min(idx + 1, 4); reasonCodes.push('bump'); }
  }

  return { modelId: tiers[idx], reasonCodes, language };
}

module.exports = { getSpecs, recommendModel };
