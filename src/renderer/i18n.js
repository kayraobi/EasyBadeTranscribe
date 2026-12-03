'use strict';
// i18n dictionary + helper. Exposed as window.I18N. Emoji-free; generic audio→text framing.
(function () {
  const DICT = {
    tr: {
      tag: 'Ses kaydını yazıya çevir · tamamen bilgisayarında, offline',
      tab_transcribe: 'Yazıya Çevir', tab_models: 'Modeller', tab_history: 'Geçmiş', tab_analyze: 'Analiz', tab_system: 'Bilgisayarım', tab_help: 'Yardım',
      engine_prefix: 'Motor', engine_missing: 'yok',
      drop_browse: 'dosya seç', drop_change: 'değiştir',
      drop_main_a: 'Ses/video dosyasını buraya sürükle ya da ',
      drop_hint: 'mp3, m4a, wav, mp4, mov, ... — hepsi desteklenir',
      lbl_lang: 'Kaydın dili', hint_lang: 'Kayıtta konuşulan dil',
      lbl_task: 'Çıktı', task_transcribe: 'Aynı dilde yaz (transkript)', task_translate: 'İngilizceye çevir',
      lbl_model: 'Model',
      btn_start: 'Yazıya Çevir', btn_cancel: 'İptal',
      logbox: 'Ayrıntılı günlük',
      result_title: 'Metin', btn_copy: 'Kopyala', btn_save: 'Farklı Kaydet', btn_reveal: 'Dosyayı Göster',
      lbl_speed: 'Hız', lbl_quality: 'Kalite', lbl_ram: 'RAM',
      badge_rec: 'ÖNERİLEN', badge_installed: 'İNDİRİLDİ',
      btn_download: 'İndir', btn_delete: 'Sil', btn_retry: 'Tekrar dene',
      dl_starting: 'başlıyor…', dl_cancel: 'İptal',
      mh_ready: '{model} hazır.',
      mh_missing: '{model} indirilmemiş ({size}). ',
      mh_dl_link: 'Bu modeli indir',
      th_transcribe: 'Metin <b>{lang}</b> yazılır.',
      th_translate: 'Metin <b>İngilizce</b> çıkar (bu araç yalnızca İngilizceye çevirebilir).',
      th_translate_warn: 'Kayıt zaten İngilizce — çeviriye gerek yok, «Aynı dilde yaz» seç.',
      lang_in_rec: 'kaydın dilinde',
      rec_banner: 'Bu bilgisayar + «{lang}» için önerilen model: <b>{model}</b>',
      r_gpu_strong: 'Güçlü GPU / bol RAM → en yüksek doğruluk (large-v3)',
      r_gpu_turbo: 'GPU hızlandırma + yeterli bellek → large-v3-turbo (hızlı + çok doğru)',
      r_gpu_medium: 'GPU hızlandırma var → medium rahat çalışır',
      r_cpu_medium: 'Bol RAM + çok çekirdek (CPU) → medium dengeli',
      r_mid_small: 'Orta donanım → small iyi denge',
      r_low_base: 'Kısıtlı RAM → base güvenli',
      r_low_tiny: 'Düşük RAM → sadece tiny önerilir',
      r_bump: '«{lang}» İngilizce değil → doğruluk için bir tur büyük model önerildi',
      not_installed: '— indirilmemiş', installed_mark: '· hazır', rec_suffix: '(önerilen)',
      sp_os: 'İşletim sistemi', sp_arch: 'Mimari', sp_cpu: 'İşlemci', sp_cores: 'Çekirdek', sp_ram: 'RAM', sp_gpu: 'Ekran kartı',
      gpu_noaccel: '(hızlandırma yok)', gpu_unified: 'unified',
      sys_note: 'Model önerisi bu özelliklere ve seçtiğin dile göre hesaplanır.',
      stage_convert: 'Ses dönüştürülüyor…', stage_transcribe: 'Yazıya çevriliyor… (ilk sefer GPU hazırlığı ~1 dk sürebilir)',
      st_preparing: 'Hazırlanıyor…', st_done: 'Tamamlandı', st_error: 'Hata',
      saved: 'Kaydedildi: {txt}  ·  altyazı: {srt}', saved_simple: 'Kaydedildi: {path}',
      result_empty: '(boş)',
      confirm_del_model_title: 'Modeli sil', confirm_del_model_msg: '{model} modeli silinsin mi? Yeniden kullanmak için tekrar indirmen gerekir.',
      confirm_del_hist_title: 'Kaydı sil', confirm_del_hist_msg: 'Bu geçmiş kaydı silinsin mi? (Metin dosyası diskte kalır.)',
      confirm_clear_hist_msg: 'Tüm geçmiş temizlensin mi? (Metin dosyaları diskte kalır.)',
      btn_yes: 'Evet, sil', btn_no: 'Vazgeç',
      hist_empty: 'Henüz kayıt yok. Bir dosyayı yazıya çevirince burada listelenir.',
      hist_open: 'Aç', hist_folder: 'Klasör', hist_copy: 'Kopyala', hist_delete: 'Sil', hist_clear: 'Geçmişi temizle',
      hist_load: 'Görüntüle',
      an_intro: 'Bir metni, kendi yazdığın bir istem (prompt) ile Claude\'a analiz ettir. Hazır istem yok — ne istediğini sen yazarsın.',
      an_apikey: 'Anthropic API anahtarı', an_apikey_hint: 'Yalnızca bu bilgisayarda saklanır · console.anthropic.com\'dan alınır',
      an_apikey_save: 'Kaydet', an_apikey_saved: 'Anahtar kaydedildi',
      an_source_label: 'Analiz edilecek metin', an_use_last: 'Son metni kullan', an_paste_ph: 'Metni buraya yapıştır ya da yukarıdan «Son metni kullan»…',
      an_prompt_label: 'İstemin', an_prompt_ph: 'Bu metinle ne yapmamı istersin? İstemini buraya yaz…',
      an_model: 'Claude modeli', an_run: 'Claude ile analiz et', an_running: 'Claude çalışıyor…',
      an_result: 'Sonuç', an_pdf: 'PDF indir', an_copy: 'Kopyala',
      an_need_key: 'Önce API anahtarını gir.', an_need_text: 'Analiz edilecek metin yok.', an_need_prompt: 'Bir istem yaz.',
      an_provider: 'Sağlayıcı', an_prov_sub: 'Claude Code (abonelik — ücretsiz)', an_prov_api: 'API anahtarı (ücretli)',
      an_sub_ok: 'Claude Code bulundu — aboneliğinle çalışır, API ücreti yok.',
      an_sub_missing: 'Claude Code bulunamadı. Kur: npm i -g @anthropic-ai/claude-code, sonra terminalde «claude» ile giriş yap.',
      an_dl_claude: 'İndir (~386 MB, tek seferlik)', an_dling: 'Claude indiriliyor…', an_login: 'Giriş yap',
      an_login_started: 'Terminal açıldı — tarayıcıda Claude hesabınla giriş yap, bitince buraya dön.',
      an_claude_ready: 'Claude hazır — aboneliğinle çalışır, API ücreti yok.',
      an_claude_need: 'Analiz için Claude Code gerekli (abonelikle çalışır, API ücretsiz). Tek seferlik ~386 MB indirme.',
      help_html: `
        <h2>Nasıl kullanılır?</h2>
        <ol>
          <li><b>Model indir:</b> «Modeller» sekmesinde bilgisayarına uygun <b>önerilen</b> modeli indir. İlk kullanımda tek seferlik.</li>
          <li><b>Dosya seç:</b> «Yazıya Çevir» sekmesinde ses/video dosyanı sürükle-bırak.</li>
          <li><b>Dil seç:</b> Konuşma Türkçeyse <b>Türkçe</b>. Bilmiyorsan «Otomatik algıla».</li>
          <li><b>Başlat:</b> Çıktı hem ekranda, hem <code>Belgeler/EasyBadeTranscribe</code> klasöründe <code>.txt</code> ve <code>.srt</code> olarak.</li>
        </ol>
        <h2>Model seçimi</h2>
        <ul>
          <li>İngilizce olmayan konuşmalar için en az <b>Small</b>, mümkünse <b>Medium</b> veya <b>Large v3 Turbo</b> — küçük modeller çok hata yapar.</li>
          <li>GPU'n varsa (Apple Silicon / NVIDIA) <b>Large v3 Turbo</b> hem hızlı hem doğru.</li>
          <li>Yerin azsa <b>Large v3 Turbo (Q5)</b> — küçük boyut, benzer kalite.</li>
          <li>Zayıf/az RAM'li makinede <b>Base</b> veya <b>Small</b>.</li>
        </ul>
        <h2>İpuçları</h2>
        <ul>
          <li>İlk çeviride GPU hazırlığı ~1 dk sürebilir; sonrası çok hızlı. İlk kez kısa bir kayıtla dene.</li>
          <li>Gürültülü kayıtlarda büyük model belirgin fark yaratır.</li>
          <li>Her şey offline — ses dosyaların bilgisayarından çıkmaz.</li>
        </ul>`,
    },
    en: {
      tag: 'Turn audio into text · fully on your computer, offline',
      tab_transcribe: 'Transcribe', tab_models: 'Models', tab_history: 'History', tab_analyze: 'Analyze', tab_system: 'My Computer', tab_help: 'Help',
      engine_prefix: 'Engine', engine_missing: 'missing',
      drop_browse: 'browse', drop_change: 'change',
      drop_main_a: 'Drag an audio/video file here or ',
      drop_hint: 'mp3, m4a, wav, mp4, mov, ... — all supported',
      lbl_lang: 'Audio language', hint_lang: 'Language spoken in the recording',
      lbl_task: 'Output', task_transcribe: 'Same language (transcript)', task_translate: 'Translate to English',
      lbl_model: 'Model',
      btn_start: 'Transcribe', btn_cancel: 'Cancel',
      logbox: 'Detailed log',
      result_title: 'Text', btn_copy: 'Copy', btn_save: 'Save As', btn_reveal: 'Show File',
      lbl_speed: 'Speed', lbl_quality: 'Quality', lbl_ram: 'RAM',
      badge_rec: 'RECOMMENDED', badge_installed: 'DOWNLOADED',
      btn_download: 'Download', btn_delete: 'Delete', btn_retry: 'Retry',
      dl_starting: 'starting…', dl_cancel: 'Cancel',
      mh_ready: '{model} ready.',
      mh_missing: '{model} not downloaded ({size}). ',
      mh_dl_link: 'Download this model',
      th_transcribe: 'Text will be written <b>{lang}</b>.',
      th_translate: 'Output will be in <b>English</b> (this tool can only translate into English).',
      th_translate_warn: 'Recording is already English — no translation needed, pick «Same language».',
      lang_in_rec: 'in the audio language',
      rec_banner: 'Recommended model for this computer + «{lang}»: <b>{model}</b>',
      r_gpu_strong: 'Strong GPU / plenty of RAM → highest accuracy (large-v3)',
      r_gpu_turbo: 'GPU acceleration + enough memory → large-v3-turbo (fast + very accurate)',
      r_gpu_medium: 'GPU acceleration available → medium runs comfortably',
      r_cpu_medium: 'Plenty of RAM + many cores (CPU) → medium is balanced',
      r_mid_small: 'Mid-range hardware → small is a good balance',
      r_low_base: 'Limited RAM → base is safe',
      r_low_tiny: 'Low RAM → only tiny is advised',
      r_bump: '«{lang}» is not English → bumped one tier up for accuracy',
      not_installed: '— not downloaded', installed_mark: '· ready', rec_suffix: '(recommended)',
      sp_os: 'Operating system', sp_arch: 'Architecture', sp_cpu: 'Processor', sp_cores: 'Cores', sp_ram: 'RAM', sp_gpu: 'Graphics',
      gpu_noaccel: '(no acceleration)', gpu_unified: 'unified',
      sys_note: 'The model recommendation is computed from these specs and your chosen language.',
      stage_convert: 'Converting audio…', stage_transcribe: 'Transcribing… (first run may take ~1 min for GPU warmup)',
      st_preparing: 'Preparing…', st_done: 'Done', st_error: 'Error',
      saved: 'Saved: {txt}  ·  subtitles: {srt}', saved_simple: 'Saved: {path}',
      result_empty: '(empty)',
      confirm_del_model_title: 'Delete model', confirm_del_model_msg: 'Delete the {model} model? You will need to download it again to reuse it.',
      confirm_del_hist_title: 'Delete entry', confirm_del_hist_msg: 'Delete this history entry? (The text file stays on disk.)',
      confirm_clear_hist_msg: 'Clear all history? (Text files stay on disk.)',
      btn_yes: 'Yes, delete', btn_no: 'Cancel',
      hist_empty: 'No entries yet. Transcribe a file and it will appear here.',
      hist_open: 'Open', hist_folder: 'Folder', hist_copy: 'Copy', hist_delete: 'Delete', hist_clear: 'Clear history',
      hist_load: 'View',
      an_intro: 'Analyze a text with Claude using a prompt you write yourself. No preset prompts — you decide what it does.',
      an_apikey: 'Anthropic API key', an_apikey_hint: 'Stored only on this computer · get one at console.anthropic.com',
      an_apikey_save: 'Save', an_apikey_saved: 'Key saved',
      an_source_label: 'Text to analyze', an_use_last: 'Use last text', an_paste_ph: 'Paste text here or use «Use last text» above…',
      an_prompt_label: 'Your prompt', an_prompt_ph: 'What should I do with this text? Write your prompt here…',
      an_model: 'Claude model', an_run: 'Analyze with Claude', an_running: 'Claude is working…',
      an_result: 'Result', an_pdf: 'Download PDF', an_copy: 'Copy',
      an_need_key: 'Enter your API key first.', an_need_text: 'No text to analyze.', an_need_prompt: 'Write a prompt.',
      an_provider: 'Provider', an_prov_sub: 'Claude Code (subscription — free)', an_prov_api: 'API key (paid)',
      an_sub_ok: 'Claude Code found — runs on your subscription, no API cost.',
      an_sub_missing: 'Claude Code not found. Install: npm i -g @anthropic-ai/claude-code, then log in with «claude» in a terminal.',
      an_dl_claude: 'Download (~386 MB, one-time)', an_dling: 'Downloading Claude…', an_login: 'Log in',
      an_login_started: 'Terminal opened — log in with your Claude account in the browser, then come back.',
      an_claude_ready: 'Claude ready — runs on your subscription, no API cost.',
      an_claude_need: 'Analyze needs Claude Code (runs on your subscription, no API cost). One-time ~386 MB download.',
      help_html: `
        <h2>How to use</h2>
        <ol>
          <li><b>Download a model:</b> in «Models», download the <b>recommended</b> model for your computer. One-time on first use.</li>
          <li><b>Pick a file:</b> drag &amp; drop your audio/video in «Transcribe».</li>
          <li><b>Pick language:</b> if the speech is Turkish choose <b>Turkish</b>. If unsure, «Auto-detect».</li>
          <li><b>Start:</b> output appears on screen and in <code>Documents/EasyBadeTranscribe</code> as <code>.txt</code> and <code>.srt</code>.</li>
        </ol>
        <h2>Choosing a model</h2>
        <ul>
          <li>For non-English speech use at least <b>Small</b>, ideally <b>Medium</b> or <b>Large v3 Turbo</b> — tiny models make many mistakes.</li>
          <li>If you have a GPU (Apple Silicon / NVIDIA), <b>Large v3 Turbo</b> is fast and accurate.</li>
          <li>Low on space? <b>Large v3 Turbo (Q5)</b> — small size, similar quality.</li>
          <li>Weak / low-RAM machine → <b>Base</b> or <b>Small</b>.</li>
        </ul>
        <h2>Tips</h2>
        <ul>
          <li>First transcription may take ~1 min for GPU warmup; after that it's fast. Try a short clip first.</li>
          <li>On noisy recordings, a bigger model makes a clear difference.</li>
          <li>Everything is offline — your audio never leaves your computer.</li>
        </ul>`,
    },
    bs: {
      tag: 'Pretvori zvuk u tekst · u potpunosti na tvom računaru, offline',
      tab_transcribe: 'Transkripcija', tab_models: 'Modeli', tab_history: 'Historija', tab_analyze: 'Analiza', tab_system: 'Moj računar', tab_help: 'Pomoć',
      engine_prefix: 'Motor', engine_missing: 'nema',
      drop_browse: 'izaberi datoteku', drop_change: 'promijeni',
      drop_main_a: 'Prevuci audio/video datoteku ovdje ili ',
      drop_hint: 'mp3, m4a, wav, mp4, mov, ... — sve je podržano',
      lbl_lang: 'Jezik zvuka', hint_lang: 'Jezik koji se govori u snimku',
      lbl_task: 'Izlaz', task_transcribe: 'Isti jezik (transkript)', task_translate: 'Prevedi na engleski',
      lbl_model: 'Model',
      btn_start: 'Transkribuj', btn_cancel: 'Otkaži',
      logbox: 'Detaljni dnevnik',
      result_title: 'Tekst', btn_copy: 'Kopiraj', btn_save: 'Sačuvaj kao', btn_reveal: 'Prikaži datoteku',
      lbl_speed: 'Brzina', lbl_quality: 'Kvalitet', lbl_ram: 'RAM',
      badge_rec: 'PREPORUČENO', badge_installed: 'PREUZETO',
      btn_download: 'Preuzmi', btn_delete: 'Obriši', btn_retry: 'Pokušaj ponovo',
      dl_starting: 'počinje…', dl_cancel: 'Otkaži',
      mh_ready: '{model} spreman.',
      mh_missing: '{model} nije preuzet ({size}). ',
      mh_dl_link: 'Preuzmi ovaj model',
      th_transcribe: 'Tekst će biti na <b>{lang}</b>.',
      th_translate: 'Izlaz će biti na <b>engleskom</b> (ovaj alat može prevoditi samo na engleski).',
      th_translate_warn: 'Snimak je već na engleskom — prijevod nije potreban, izaberi «Isti jezik».',
      lang_in_rec: 'jeziku snimka',
      rec_banner: 'Preporučeni model za ovaj računar + «{lang}»: <b>{model}</b>',
      r_gpu_strong: 'Snažan GPU / dosta RAM-a → najveća tačnost (large-v3)',
      r_gpu_turbo: 'GPU ubrzanje + dovoljno memorije → large-v3-turbo (brzo + vrlo tačno)',
      r_gpu_medium: 'GPU ubrzanje dostupno → medium radi bez problema',
      r_cpu_medium: 'Dosta RAM-a + više jezgara (CPU) → medium je uravnotežen',
      r_mid_small: 'Srednji hardver → small je dobar balans',
      r_low_base: 'Ograničen RAM → base je siguran',
      r_low_tiny: 'Malo RAM-a → preporučuje se samo tiny',
      r_bump: '«{lang}» nije engleski → model podignut za jedan nivo radi tačnosti',
      not_installed: '— nije preuzeto', installed_mark: '· spremno', rec_suffix: '(preporučeno)',
      sp_os: 'Operativni sistem', sp_arch: 'Arhitektura', sp_cpu: 'Procesor', sp_cores: 'Jezgra', sp_ram: 'RAM', sp_gpu: 'Grafika',
      gpu_noaccel: '(bez ubrzanja)', gpu_unified: 'unified',
      sys_note: 'Preporuka modela se računa iz ovih specifikacija i izabranog jezika.',
      stage_convert: 'Konvertovanje zvuka…', stage_transcribe: 'Transkripcija… (prvi put priprema GPU-a može trajati ~1 min)',
      st_preparing: 'Priprema…', st_done: 'Gotovo', st_error: 'Greška',
      saved: 'Sačuvano: {txt}  ·  titlovi: {srt}', saved_simple: 'Sačuvano: {path}',
      result_empty: '(prazno)',
      confirm_del_model_title: 'Obriši model', confirm_del_model_msg: 'Obrisati model {model}? Morat ćeš ga ponovo preuzeti za korištenje.',
      confirm_del_hist_title: 'Obriši zapis', confirm_del_hist_msg: 'Obrisati ovaj zapis iz historije? (Tekstualna datoteka ostaje na disku.)',
      confirm_clear_hist_msg: 'Očistiti cijelu historiju? (Tekstualne datoteke ostaju na disku.)',
      btn_yes: 'Da, obriši', btn_no: 'Odustani',
      hist_empty: 'Još nema zapisa. Transkribuj datoteku i pojavit će se ovdje.',
      hist_open: 'Otvori', hist_folder: 'Folder', hist_copy: 'Kopiraj', hist_delete: 'Obriši', hist_clear: 'Očisti historiju',
      hist_load: 'Prikaži',
      an_intro: 'Analiziraj tekst pomoću Claude-a koristeći prompt koji sam napišeš. Nema gotovih prompta — ti odlučuješ šta radi.',
      an_apikey: 'Anthropic API ključ', an_apikey_hint: 'Čuva se samo na ovom računaru · uzmi na console.anthropic.com',
      an_apikey_save: 'Sačuvaj', an_apikey_saved: 'Ključ sačuvan',
      an_source_label: 'Tekst za analizu', an_use_last: 'Koristi zadnji tekst', an_paste_ph: 'Zalijepi tekst ovdje ili koristi «Koristi zadnji tekst»…',
      an_prompt_label: 'Tvoj prompt', an_prompt_ph: 'Šta da uradim s ovim tekstom? Napiši svoj prompt ovdje…',
      an_model: 'Claude model', an_run: 'Analiziraj pomoću Claude-a', an_running: 'Claude radi…',
      an_result: 'Rezultat', an_pdf: 'Preuzmi PDF', an_copy: 'Kopiraj',
      an_need_key: 'Prvo unesi API ključ.', an_need_text: 'Nema teksta za analizu.', an_need_prompt: 'Napiši prompt.',
      an_provider: 'Provajder', an_prov_sub: 'Claude Code (pretplata — besplatno)', an_prov_api: 'API ključ (plaćeno)',
      an_sub_ok: 'Claude Code pronađen — radi s tvojom pretplatom, bez API troška.',
      an_sub_missing: 'Claude Code nije pronađen. Instaliraj: npm i -g @anthropic-ai/claude-code, zatim se prijavi s «claude» u terminalu.',
      an_dl_claude: 'Preuzmi (~386 MB, jednokratno)', an_dling: 'Preuzimanje Claude…', an_login: 'Prijavi se',
      an_login_started: 'Terminal otvoren — prijavi se sa svojim Claude računom u pregledniku, pa se vrati.',
      an_claude_ready: 'Claude spreman — radi s tvojom pretplatom, bez API troška.',
      an_claude_need: 'Analiza treba Claude Code (radi s pretplatom, bez API troška). Jednokratno ~386 MB preuzimanje.',
      help_html: `
        <h2>Kako koristiti</h2>
        <ol>
          <li><b>Preuzmi model:</b> u kartici «Modeli» preuzmi <b>preporučeni</b> model za svoj računar. Jednokratno pri prvom korištenju.</li>
          <li><b>Izaberi datoteku:</b> prevuci audio/video u «Transkripcija».</li>
          <li><b>Izaberi jezik:</b> ako je govor na turskom izaberi <b>Turski</b>. Ako nisi siguran, «Automatski».</li>
          <li><b>Pokreni:</b> rezultat se prikazuje na ekranu i u <code>Dokumenti/EasyBadeTranscribe</code> kao <code>.txt</code> i <code>.srt</code>.</li>
        </ol>
        <h2>Izbor modela</h2>
        <ul>
          <li>Za govor koji nije engleski koristi barem <b>Small</b>, idealno <b>Medium</b> ili <b>Large v3 Turbo</b> — mali modeli prave mnogo grešaka.</li>
          <li>Ako imaš GPU (Apple Silicon / NVIDIA), <b>Large v3 Turbo</b> je brz i tačan.</li>
          <li>Malo prostora? <b>Large v3 Turbo (Q5)</b> — mala veličina, sličan kvalitet.</li>
          <li>Slab računar / malo RAM-a → <b>Base</b> ili <b>Small</b>.</li>
        </ul>
        <h2>Savjeti</h2>
        <ul>
          <li>Prva transkripcija može trajati ~1 min zbog pripreme GPU-a; nakon toga je brzo. Prvo probaj kratak snimak.</li>
          <li>Na bučnim snimcima veći model pravi jasnu razliku.</li>
          <li>Sve je offline — tvoj zvuk nikada ne napušta računar.</li>
        </ul>`,
    },
  };

  const LANG_NAMES = {
    tr: { auto: 'Otomatik algıla', tr: 'Türkçe', en: 'İngilizce', de: 'Almanca', fr: 'Fransızca', es: 'İspanyolca', it: 'İtalyanca', ar: 'Arapça', ru: 'Rusça', nl: 'Felemenkçe', pt: 'Portekizce', fa: 'Farsça', bs: 'Boşnakça', el: 'Yunanca', uk: 'Ukraynaca', zh: 'Çince', ja: 'Japonca', ko: 'Korece', hi: 'Hintçe' },
    en: { auto: 'Auto-detect', tr: 'Turkish', en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', ar: 'Arabic', ru: 'Russian', nl: 'Dutch', pt: 'Portuguese', fa: 'Persian', bs: 'Bosnian', el: 'Greek', uk: 'Ukrainian', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', hi: 'Hindi' },
    bs: { auto: 'Automatski', tr: 'Turski', en: 'Engleski', de: 'Njemački', fr: 'Francuski', es: 'Španski', it: 'Italijanski', ar: 'Arapski', ru: 'Ruski', nl: 'Holandski', pt: 'Portugalski', fa: 'Perzijski', bs: 'Bosanski', el: 'Grčki', uk: 'Ukrajinski', zh: 'Kineski', ja: 'Japanski', ko: 'Korejski', hi: 'Hindi' },
  };
  const LANG_ORDER = ['auto', 'tr', 'en', 'de', 'fr', 'es', 'it', 'ar', 'ru', 'nl', 'pt', 'fa', 'bs', 'el', 'uk', 'zh', 'ja', 'ko', 'hi'];

  let current = localStorage.getItem('uiLang') || 'tr';

  function t(key, params) {
    let s = (DICT[current] && DICT[current][key]) ?? (DICT.tr[key] ?? key);
    if (params) for (const k in params) s = s.replaceAll('{' + k + '}', params[k]);
    return s;
  }
  function setLang(l) { current = DICT[l] ? l : 'tr'; localStorage.setItem('uiLang', current); }
  function getLang() { return current; }
  function langName(code) { return (LANG_NAMES[current] || LANG_NAMES.tr)[code] || code; }

  window.I18N = { t, setLang, getLang, langName, LANG_ORDER, DICT };
})();
