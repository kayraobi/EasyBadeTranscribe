<div align="center">

<img src="build/icon.png" alt="EasyBadeTranscribe" width="150" height="150" />

# EasyBadeTranscribe

**A desktop app that transcribes lecture recordings entirely on your own computer, offline.**
Audio/video in, text and subtitles out. No cloud, no account, nothing leaves your machine.

<p>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-5b8cff?style=flat-square" alt="platform" />
  <img src="https://img.shields.io/badge/Electron-33-47848f?style=flat-square&logo=electron&logoColor=white" alt="electron" />
  <img src="https://img.shields.io/badge/engine-whisper.cpp-27d16b?style=flat-square" alt="whisper.cpp" />
  <img src="https://img.shields.io/badge/100%25-offline-20263a?style=flat-square" alt="offline" />
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="license" />
</p>

</div>

<p align="center">
  <img src="docs/img/transcribe.png" alt="EasyBadeTranscribe interface" width="860" />
</p>

---

## Download

Grab the latest build from the [**Releases**](https://github.com/kayraobi/EasyBadeTranscribe/releases/latest) page.

- **macOS (Apple Silicon):** download the `.dmg`, open it, and drag the app into Applications.
  The build is unsigned, so on first launch right-click the app and choose **Open** to bypass Gatekeeper.

Windows builds and an Intel macOS build can be produced from source — see [Development](#development).

## Why

Most tools for turning lecture recordings into text are either paid, require uploading your recording to the cloud, or need a technical setup. EasyBadeTranscribe opens a single window, you drag a file in, and the local [whisper.cpp](https://github.com/ggerganov/whisper.cpp) engine does the rest. No internet, API key, or sign-up required — everything runs on your own machine.

## Features

- **Audio and video to text** — `mp3`, `m4a`, `wav`, `mp4`, `mov`, and more, all handled by a bundled ffmpeg.
- **`.txt` and `.srt` output** — plain text and time-coded subtitles produced together.
- **Fully offline** — transcription happens entirely on-device; no audio is ever sent anywhere.
- **GPU acceleration** — Metal on Apple Silicon, automatic hardware detection on Windows.
- **Smart model recommendation** — suggests the best Whisper model for your CPU/GPU/RAM and chosen language.
- **Built-in model manager** — download and remove models from `tiny` to `large-v3` inside the app.
- **Multilingual** — transcribe a recording in any language, or translate it to English.
- **History** — your recent transcriptions are saved and reopen with one click.
- **AI analysis** — send a transcript to Claude with a prompt you write yourself (summaries, questions, and so on), using a Claude Code subscription (free) or an API key.
- **Three UI languages** — Turkish, English, and Bosnian.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/img/models.png" alt="Model manager" /><p align="center"><b>Model manager</b></p></td>
    <td width="50%"><img src="docs/img/system.png" alt="Hardware detection" /><p align="center"><b>Hardware detection and recommendation</b></p></td>
  </tr>
</table>

## How it works

```
  audio/video  ──►  ffmpeg  ──►  16 kHz mono WAV  ──►  whisper.cpp  ──►  .txt + .srt
  (mp3/mp4/…)      (convert)                          (local model)       (saved)
```

1. Drop in a file, pick the language and model.
2. ffmpeg converts the recording to the 16 kHz mono WAV that Whisper expects.
3. whisper.cpp produces the text with your chosen model (GPU-accelerated when available).
4. The result is editable on screen and written to disk as `.txt` and `.srt`.

## Whisper models

Models are downloaded from [Hugging Face](https://huggingface.co/ggerganov/whisper.cpp) inside the app and stored in the `userData` folder.

| Model | Size | ~RAM | Speed | Quality | Note |
|---|---|---|---|---|---|
| Tiny | 75 MB | 1 GB | Fastest | Low | Quick drafts / testing |
| Base | 142 MB | 1 GB | Very fast | Low-mid | Safe for weak machines |
| Small | 466 MB | 2 GB | Fast | Medium | Practical minimum for non-English |
| Medium | 1.5 GB | 3 GB | Medium | Good | Good balance on CPU-only machines |
| **Large v3 Turbo** | 1.6 GB | 4 GB | Fast (GPU) | Very good | **Recommended** — near-large quality, much faster |
| Large v3 Turbo (Q5) | 574 MB | 2 GB | Fast | Very good | Compressed Turbo — small size, similar quality |
| Large v3 | 3.0 GB | 5 GB | Slow (needs GPU) | Highest | Most accurate; needs a strong GPU / lots of RAM |

## Development

**Requirements:** Node.js 18+, and a C/C++ toolchain to build whisper.cpp on first setup (Xcode Command Line Tools on macOS, CMake + Visual Studio Build Tools on Windows).

```bash
# 1. clone the repo
git clone https://github.com/kayraobi/EasyBadeTranscribe.git
cd EasyBadeTranscribe

# 2. install dependencies
npm install

# 3. fetch and build whisper.cpp, then place the resulting whisper-cli
#    into resources/bin/<os>-<arch>/ (Metal is enabled automatically on macOS)
git clone https://github.com/ggerganov/whisper.cpp vendor/whisper.cpp
cmake -B vendor/whisper.cpp/build -S vendor/whisper.cpp
cmake --build vendor/whisper.cpp/build --config Release
mkdir -p resources/bin/mac-arm64
cp vendor/whisper.cpp/build/bin/whisper-cli resources/bin/mac-arm64/

# 4. run
npm start
```

> `vendor/` (the whisper.cpp source) and `resources/bin/` (the compiled binary) are not committed;
> they are produced locally with the steps above.

### Regenerating the icon

```bash
npx electron scripts/make-icon.js   # assets/icon.svg -> build/icon.png + build/icon.icns
```

### Packaging

```bash
npm run dist:mac   # .dmg (arm64 + x64)
npm run dist:win   # .exe (NSIS installer)
```

## Project structure

```
src/
  main.js        Electron main process — IPC, downloads, transcription orchestration
  preload.js     Secure IPC bridge (contextBridge)
  whisper.js     ffmpeg conversion + whisper.cpp invocation
  models.js      Model catalog + download manager
  hardware.js    CPU/GPU/RAM detection + model recommendation
  renderer/      UI (HTML/CSS/JS) + TR/EN/BS i18n
assets/icon.svg  App icon (source)
scripts/         Icon and screenshot generators
```

## Privacy

Your audio files and transcripts never leave your device. The only network traffic is the model downloads you start (from Hugging Face) and — only if you use the AI analysis feature — the text you send to Claude.

## License

[MIT](LICENSE) © 2026 Kayra Yılmaz

<div align="center"><sub>Built with whisper.cpp and ffmpeg.</sub></div>
