<div align="center">

<img src="build/icon.png" alt="EasyBadeTranscribe" width="160" height="160" />

# EasyBadeTranscribe

**Ders kayıtlarını tamamen bilgisayarında, offline olarak yazıya çeviren masaüstü uygulaması.**
Ses/video → metin + altyazı. Bulut yok, hesap yok, veri dışarı çıkmaz.

<p>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-5b8cff?style=flat-square" alt="platform" />
  <img src="https://img.shields.io/badge/Electron-33-47848f?style=flat-square&logo=electron&logoColor=white" alt="electron" />
  <img src="https://img.shields.io/badge/engine-whisper.cpp-27d16b?style=flat-square" alt="whisper.cpp" />
  <img src="https://img.shields.io/badge/100%25-offline-20263a?style=flat-square" alt="offline" />
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="license" />
</p>

</div>

<p align="center">
  <img src="docs/img/transcribe.png" alt="EasyBadeTranscribe arayüzü" width="860" />
</p>

---

## Neden?

Ders kayıtlarını yazıya çevirmek için çoğu araç ya ücretli, ya kaydını buluta yüklemeni ister, ya da teknik kurulum gerektirir. **EasyBadeTranscribe** tek bir pencere açar, dosyanı sürükle-bırak yaparsın, gerisini yerel [whisper.cpp](https://github.com/ggerganov/whisper.cpp) halleder. İnternet, API anahtarı veya kayıt gerekmez — her şey kendi makinende çalışır.

## ✨ Özellikler

- 🎙️ **Ses & video → metin** — `mp3`, `m4a`, `wav`, `mp4`, `mov`… bundled **ffmpeg** ile hepsi desteklenir.
- 📄 **`.txt` + `.srt` çıktı** — düz metin ve zaman kodlu altyazı birlikte üretilir.
- 🔒 **Tamamen offline** — transkripsiyon tümüyle cihazında; hiçbir ses dışarı gönderilmez.
- ⚡ **GPU hızlandırma** — Apple Silicon'da **Metal**, Windows'ta donanım otomatik algılanır.
- 🧠 **Akıllı model önerisi** — CPU/GPU/RAM'ine ve seçtiğin dile göre en uygun Whisper modelini önerir.
- ⬇️ **Dahili model yöneticisi** — `tiny`'den `large-v3`'e modelleri uygulama içinden indir/sil.
- 🌍 **Çok dilli** — herhangi bir dildeki kaydı yazıya çevir veya **İngilizceye çevir** (translate).
- 🕑 **Geçmiş** — son transkripsiyonların kaydedilir, tek tıkla geri aç.
- 🤖 **AI Analiz** — transkripti kendi yazdığın bir istemle **Claude**'a analiz ettir (özet, soru çıkar, vb.) — Claude Code aboneliği (ücretsiz) veya API anahtarı ile.
- 🇹🇷🇬🇧🇧🇦 **Üç arayüz dili** — Türkçe, İngilizce, Boşnakça.

## 📸 Ekran görüntüleri

<table>
  <tr>
    <td width="50%"><img src="docs/img/models.png" alt="Model yöneticisi" /><p align="center"><b>Model yöneticisi</b></p></td>
    <td width="50%"><img src="docs/img/system.png" alt="Donanım algılama" /><p align="center"><b>Donanım algılama & öneri</b></p></td>
  </tr>
</table>

## ⚙️ Nasıl çalışır?

```
  ses/video  ──►  ffmpeg  ──►  16 kHz mono WAV  ──►  whisper.cpp  ──►  .txt + .srt
 (mp3/mp4/…)      (dönüştür)                        (yerel model)        (kaydet)
```

1. Dosyanı bırak, dili ve modeli seç.
2. ffmpeg kaydı whisper'ın beklediği 16 kHz mono WAV'a çevirir.
3. whisper.cpp seçtiğin modelle (GPU varsa hızlandırılmış) metni üretir.
4. Sonuç ekranda düzenlenebilir; `.txt` ve `.srt` olarak diske yazılır.

## 🧩 Whisper modelleri

Modeller [Hugging Face](https://huggingface.co/ggerganov/whisper.cpp) üzerinden uygulama içinden indirilir ve `userData` klasöründe saklanır.

| Model | Boyut | ~RAM | Hız | Kalite | Not |
|---|---|---|---|---|---|
| Tiny | 75 MB | 1 GB | En hızlı | Düşük | Hızlı taslak / test |
| Base | 142 MB | 1 GB | Çok hızlı | Orta-düşük | Zayıf makineler için güvenli |
| Small | 466 MB | 2 GB | Hızlı | Orta | Türkçe için pratik minimum |
| Medium | 1.5 GB | 3 GB | Orta | İyi | CPU makinelerde iyi denge |
| **Large v3 Turbo** | 1.6 GB | 4 GB | Hızlı (GPU) | Çok iyi | **Önerilen** — large kalitesine yakın, çok daha hızlı |
| Large v3 Turbo (Q5) | 574 MB | 2 GB | Hızlı | Çok iyi | Turbo'nun sıkıştırılmış hali |
| Large v3 | 3.0 GB | 5 GB | Yavaş (GPU ister) | En yüksek | En doğru; güçlü GPU / bol RAM ister |

## 🚀 Geliştirme

**Gereksinimler:** Node.js 18+, ve ilk kurulumda whisper.cpp'yi derlemek için bir C/C++ toolchain (macOS'ta Xcode Command Line Tools, Windows'ta CMake + Visual Studio Build Tools).

```bash
# 1. depoyu klonla
git clone https://github.com/kayraobi/EasyBadeTranscribe.git
cd EasyBadeTranscribe

# 2. bağımlılıkları kur
npm install

# 3. whisper.cpp'yi getir ve derle, çıkan whisper-cli'yi resources/bin/<os>-<arch>/ içine koy
#    (whisper.cpp README'sindeki derleme adımlarını izle — macOS'ta Metal otomatik açılır)
#    macOS örnek:
git clone https://github.com/ggerganov/whisper.cpp vendor/whisper.cpp
cmake -B vendor/whisper.cpp/build -S vendor/whisper.cpp
cmake --build vendor/whisper.cpp/build --config Release
mkdir -p resources/bin/mac-arm64
cp vendor/whisper.cpp/build/bin/whisper-cli resources/bin/mac-arm64/

# 4. çalıştır
npm start
```

> `vendor/` (whisper.cpp kaynağı) ve `resources/bin/` (derlenmiş ikili) depoya dahil değildir;
> yukarıdaki adımlarla yerel olarak üretilir.

### İkonu yeniden üretmek

```bash
npx electron scripts/make-icon.js   # assets/icon.svg → build/icon.png + build/icon.icns
```

### Paketleme

```bash
npm run dist:mac   # .dmg (arm64 + x64)
npm run dist:win   # .exe (NSIS kurulum)
```

## 📁 Proje yapısı

```
src/
  main.js        Electron ana süreç — IPC, indirme, transkripsiyon orkestrasyonu
  preload.js     Güvenli IPC köprüsü (contextBridge)
  whisper.js     ffmpeg dönüşümü + whisper.cpp çağrısı
  models.js      Model kataloğu + indirme yöneticisi
  hardware.js    CPU/GPU/RAM algılama + model önerisi
  renderer/      Arayüz (HTML/CSS/JS) + TR/EN/BS i18n
assets/icon.svg  Uygulama ikonu (kaynak)
scripts/         İkon ve ekran görüntüsü üreticileri
```

## 🔐 Gizlilik

Ses dosyaların ve transkriptlerin **cihazından hiç ayrılmaz**. Tek ağ trafiği, senin başlattığın model indirmeleri (Hugging Face) ve — yalnızca AI Analiz özelliğini kullanırsan — Claude'a gönderdiğin metindir.

## 📝 Lisans

[MIT](LICENSE) © 2026 Kayra Yılmaz

<div align="center"><sub>whisper.cpp ve ffmpeg ile ❤️ ile yapıldı.</sub></div>
