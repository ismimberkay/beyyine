# Beyyine

[![PWA Hazır](https://img.shields.io/badge/PWA-Çevrimdışı%20Hazır-2EA44F?style=flat-square)](#hızlı-başlangıç)
[![Depolama](https://img.shields.io/badge/Depolama-IndexedDB%20Sadece%20Yerel-0078D4?style=flat-square)](#gizlilik-ve-yerel-depolama)
[![Version: v1.0.2](https://img.shields.io/badge/Version-v1.0.2-2563EB?style=flat-square)](https://github.com/ismimberkay/beyyine/releases/latest)
[![Testler](https://img.shields.io/badge/Testler-23%20Birim%20Testi-2EA44F?style=flat-square)](#teknoloji-yığını)
[![License: MIT](https://img.shields.io/badge/License-MIT-475569?style=flat-square)](#lisans)

<p align="center">
  <a href="https://berkaymanci.cloud/"><img src="https://img.shields.io/badge/WEB-berkaymanci.cloud-0F172A?style=for-the-badge&labelColor=1E293B" alt="berkaymanci.cloud" /></a>
  <a href="mailto:contact@berkaymanci.cloud"><img src="https://img.shields.io/badge/MAIL-contact%40berkaymanci.cloud-2563EB?style=for-the-badge&labelColor=1E293B" alt="contact@berkaymanci.cloud" /></a>
</p>

**Canlı Uygulama:** [https://ismimberkay.github.io/beyyine/](https://ismimberkay.github.io/beyyine/)

> **Not:** Bu proje **Türkçe odaklıdır**; arayüzü, kavram sözlüğü, ek/kök normalizasyonu ve karşılaştırmalı 8 meal külliyatı Türkçe araştırma deneyimi için özel olarak tasarlanmıştır.

**Sadece Kur'an ayetlerine dayanan, çevrimdışı çalışabilen (PWA) yerel öncelikli bir Kur'an araştırma ve karşılaştırmalı meal uygulaması — hesap açmadan ve hiçbir sunucuya bağlı kalmadan doğal Türkçe sorular, Arapça kökler ve doğrudan `Sure:Ayet` referanslarıyla 8 farklı Türkçe meali yan yana inceleyin.**

**React 19**, **TypeScript**, **Vite 6**, **Tailwind CSS v4**, **Zustand**, **MiniSearch** ve **IndexedDB (`idb`)** ile geliştirilmiştir. Masaüstü ve mobilde (`390px–1920px`) akıcı çalışır, 6.236 ayetin tamamını tarayıcınızda yerel olarak saklar ve isteğe bağlı **Salt Kur'an AI** katmanıyla Google Gemini, OpenRouter (`:free` modeller), yerel Ollama veya API anahtarı gerektirmeyen tek tıkla hazır prompt kopyalama köprüsü sunar.

> **Hızlı Başlangıç:** [**Canlı Uygulamayı**](https://ismimberkay.github.io/beyyine/) doğrudan tarayıcınızda açın (veya çevrimdışı kullanım için PWA olarak kurun). `/` ya da `Ctrl+K` tuşuna basıp `alkol abdesti bozar mı` gibi bir soru arayın veya doğrudan `4:43` yazın. Tüm kayıtlı ayetler, kategoriler, notlar ve isteğe bağlı API anahtarları yalnızca kendi cihazınızda kalır.

---

## Hızlı Gezinme

**Kullanıcılar İçin:** [Neden Bu Uygulama?](#neden-bu-uygulama) · [Hızlı Başlangıç](#hızlı-başlangıç) · [Özellikler](#özellikler) · [Klavye Kısayolları](#klavye-kısayolları) · [Gizlilik ve Yerel Depolama](#gizlilik-ve-yerel-depolama)

**Geliştiriciler İçin:** [Teknoloji Yığını](#teknoloji-yığını) · [Geliştirme](#geliştirme) · [Proje Yapısı](#proje-yapısı) · [Bilinen Sınırlamalar](#bilinen-sınırlamalar) · [Lisans](#lisans)

---

## Neden Bu Uygulama?

* **Sadece Kur'an temelli karşılaştırmalı araştırma:** 8 farklı Türkçe meali (**Edip Yüksel**, **Erhan Aktaş**, **Yaşar Nuri Öztürk**, **Abdülaziz Bayındır**, **Hubeyb Öndeş**, **Bayraktar Bayraklı**, **Mehmet Okuyan** ve **Şaban Piriş** — Kaynak: QuranEnc.com · Şaban Piriş) aynı ayet kartı içinde yan yana göstererek çeviri farklarını anında görmenizi sağlar.
* **API gerektirmeyen akıllı Türkçe arama:** Türkçe büyük/küçük harf ve ek normalizasyonu, 32 Kur'an kavram kümesi ve Arapça üçlü kök eşleştirmesiyle `3.5×` çoklu kavram kesişim ağırlığı uygular; `alkol abdesti bozar mı` gibi günlük sorularda ilgili ayetleri (`4:43`, `5:6`, `5:90`) milisaniyeler içinde en üste taşır.
* **Bağlamdan kopmadan okuma:** Herhangi bir ayette **Bağlam & Kökler** butonuna tıklayarak ayetin önceki ve sonraki `±3` ayetlik akışını, kelime morfolojisini, Arapça kök çapraz aramasını ve kişisel notlarınızı sağ çekmeceden görüntüleyebilirsiniz.
* **%100 yerel ve çevrimdışı hazır (PWA):** 114 sure ve 6.236 ayet ilk açılışta tarayıcının **IndexedDB** veritabanına önbelleklenir. Kayıtlı ayetler, renkli kategoriler ve notlar tek tıkla JSON yedeği veya okunabilir Markdown (`.md`) olarak dışa aktarılabilir.

---

## Hızlı Başlangıç

### Tarayıcıdan Kullanım veya PWA Kurulumu (Önerilen)

1. Güncel herhangi bir masaüstü veya mobil tarayıcıdan [**https://ismimberkay.github.io/beyyine/**](https://ismimberkay.github.io/beyyine/) adresini açın.
2. İlk açılışta 6.236 ayetlik külliyatın tarayıcınızdaki **IndexedDB** deposuna yazılması için ~1 saniye bekleyin.
3. İsterseniz tarayıcı menüsünden **Ana Ekrana Ekle / Uygulamayı Yükle** seçeneğiyle çevrimdışı uygulama olarak kurun.
4. Yerel olarak çalıştırmak isterseniz [Sürümler](https://github.com/ismimberkay/beyyine/releases) sayfasından `beyyine-v1.0.2-dist.zip` dosyasını indirip açın ve klasörde yerel bir sunucu başlatın (`npx serve .` veya `python -m http.server 8080`).

### İsteğe Bağlı Yapay Zeka Sentezi

1. Varsayılan olarak hiçbir API anahtarı gerekmez — herhangi bir arama sonucunun üstündeki **Hazır AI Promptunu Kopyala** butonuna tıklayıp yalnızca ilgili ayetlere dayanan hazır Türkçe metni ChatGPT, Gemini veya Claude sohbetine yapıştırabilirsiniz.
2. Uygulama içinden doğrudan sentez almak için sol menüdeki **AI & Ayarlar** penceresinden ücretsiz **Google Gemini**, **OpenRouter** (`:free` modeller) veya yerel **Ollama** (`OLLAMA_ORIGINS="*" ollama serve`) bağlayabilirsiniz.

---

## Özellikler

### Arama ve 8 Meal Karşılaştırması
* **Doğal dil ve doğrudan referans araması:** Günlük Türkçe sorular (`alkol abdesti bozar mı`), kavramlar, Arapça kökler ve doğrudan referanslar (`4:43`, `4/43`, `Nisa 43`, `Nisâ 4:43`, `Bakara 255`, `Bakara`).
* **Etkileşimli kavram ve kök çipleri:** Genişletilen arama terimlerini tek tıkla çıkarıp geri ekleyebilir, eşleşen kelimeleri tüm meallerde güvenli vurgulamayla görebilirsiniz.
* **8 meal filtresi ve birincil meal seçimi:** İstediğiniz mealleri anlık açıp kapatabilir, birincil meal belirleyebilir, Arapça metni (`Amiri`) ve yazı boyutunu ayarlayıp tek tıkla kopyalayabilirsiniz.
* **Arama geçmişi ve son 5 sorgu önbelleği:** Son 15 aramayı geçmişte tutar ve son 5 aramayı (üretilen AI cevabı dahil) `localStorage` içinde saklayarak anında yeniden açar.

### Ayet İnceleyici ve Kişisel Kütüphane
* **Pasaj Bağlamı (`±3` ayet):** İncelenen ayeti önceki ve sonraki ayetlerle kesintisiz akışta okuma ve ayetler arası hızlı gezinme.
* **Kelime ve Kök Çapraz Araması:** İsteğe bağlı yüklenen kelime morfolojisi ve herhangi bir Arapça köke/anahtar kelimeye tıklayarak tüm Kur'an'da çapraz arama.
* **Kategoriler, Notlar ve Yedekleme:** **IndexedDB** üzerinde renkli özel kategoriler, kişisel araştırma notları, silme geri alma (Geri Al), **JSON** yedekle/yükle ve **Markdown (`.md`)** dışa aktarma.

### Sure Okuyucu ve Salt Kur'an AI
* **Sure Okuyucu:** 114 surenin tamamını **Mushaf Sırası** veya **İniş Sırası** ile okuma, anlık sure filtresi, ayete git seçicisi, canlı meal filtresi ve uzun sureler (Bakara vb.) için akıcı kademeli yükleme.
* **Salt Kur'an AI Sentezi:** Yalnızca eşleşen ayetlere dayanan, tıklandığında ilgili ayetin bağlam çekmecesini açan `[Sure:Ayet]` atıf çipleri, Gemini için otomatik metin modeli filtresi/yedeklemesi ve canlı model listeleme/gizleme.

---

## Klavye Kısayolları

| Kısayol | İşlev |
| :--- | :--- |
| `/` veya `Ctrl+K` / `Cmd+K` | Herhangi bir sekmeden ana arama kutusuna geçer ve odaklanır |
| `Esc` | Açık çekmeceyi, ayar penceresini veya kategori menüsünü kapatır |

---

## Gizlilik ve Yerel Depolama

* **Sıfır arka uç, sıfır takip:** Beyyine tamamen istemci tarafında çalışan statik bir uygulamadır; hesap, analitik veya sunucu veritabanı içermez.
* **Tarayıcı içi yerel kayıtlar:**
  * `beyyine-corpus-db` (**IndexedDB**): `surahs-meta.json`, `quran-corpus.json` ve isteğe bağlı `quran-morphology.json` önbelleği (eski `quran-lens-db` önbelleği açılışta otomatik temizlenir).
  * `beyyine-library-db` (**IndexedDB**): Kişisel kategoriler, kayıtlı ayetler ve notlar.
  * `localStorage` (`beyyine-settings-v1`, `beyyine-ai-settings-v1`, `beyyine-search-cache-v2`): Görünüm tercihleri, isteğe bağlı API anahtarları ve son aramalar.
* **Dış ağ istekleri:** Yalnızca ilk açılışta/sürüm güncellemesinde statik külliyat dosyaları, Google Fonts veya sizin açıkça tetiklediğiniz **Ayetlerle Sentezle** / **Bağlantıyı Test Et** / **Mevcut Modelleri Listele** işlemleri sırasında yapılır.

---

## Teknoloji Yığını

* **Derleme ve PWA:** [Vite](https://vite.dev/) 6 · Hafif özel Service Worker (`public/sw.js`) ve Web App Manifest
* **Arayüz:** [React](https://react.dev/) 19 · [TypeScript](https://www.typescriptlang.org/) (`strict: true`) · [Tailwind CSS](https://tailwindcss.com/) v4 · [Lucide](https://lucide.dev/) ikonları
* **Durum, Arama ve Depolama:** [Zustand](https://zustand-demo.pmnd.rs/) 5 · [MiniSearch](https://lucaong.github.io/minisearch/) 7 · [`idb`](https://github.com/jakearchibald/idb) 8 (IndexedDB)
* **Testler:** [Vitest](https://vitest.dev/) 3 (külliyat bütünlüğü, arama/önbellek, kütüphane CRUD/dışa aktarma, AI prompt oluşturucu ve LLM istemcisi için 23 birim testi)

---

## Geliştirme

**Node.js 20+** ve **pnpm** gerektirir (Node 22 / 24 ile test edildi).

```bash
git clone https://github.com/ismimberkay/beyyine.git
cd beyyine
pnpm install
pnpm run dev
```

*(Windows sanal/bulut sürücülerinde sembolik bağ kısıtı varsa `pnpm install --config.node-linker=hoisted` kullanın.)*

| Komut | Açıklama |
| :--- | :--- |
| `pnpm run dev` | Yerel Vite geliştirme sunucusunu başlatır |
| `pnpm run build` | TypeScript kontrolü (`tsc -b`) ve üretim paketini `dist/` içine derler |
| `pnpm run preview` | Derlenen `dist/` paketini yerelde önizler |
| `pnpm test` | 23 birim testinin tamamını çalıştırır (`npx vitest run`) |
| `pnpm run corpus:build` | Açık kaynaklardan / `ACIKKURAN_API_KEY` / yerel override dosyalarından `public/data/*.json` üretir |

---

## Proje Yapısı

<details>
<summary><strong>Dosya Düzenini Göster</strong></summary>

```text
beyyine/
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD dağıtım akışı
├── index.html                     # SPA giriş noktası, PWA ve OpenGraph meta etiketleri
├── public/
│   ├── favicon.svg                # Geometrik Beyyine logosu
│   ├── manifest.webmanifest       # Bağımsız PWA manifest dosyası
│   ├── sw.js                      # Hafif çevrimdışı kabuk Service Worker
│   ├── icons/                     # 192px, 512px ve 180px Apple touch PNG ikonları
│   └── data/                      # Sure metaverisi, 6.236 ayet külliyatı ve morfoloji JSON
├── scripts/
│   ├── build-corpus.ts            # Külliyat indirme ve normalizasyon betiği
│   ├── inspect-pdfs.ts            # Yerel PDF inceleme aracı
│   └── parse-meal-pdfs.ts         # Yerel PDF meal ayrıştırıcı
├── src/
│   ├── components/
│   │   ├── inspector/             # VerseInspectorDrawer, ContextPassageTab, WordRootsTab, PersonalNoteTab
│   │   ├── layout/                # AppShell ve duyarlı Sidebar
│   │   ├── library/               # SavedVersesView, BookmarkPopover, CategoryBadge
│   │   ├── reader/                # SurahReaderView (Mushaf / İniş sırası)
│   │   ├── search/                # SearchBar, ConceptChips, TranslatorFilterBar, VerseResultCard, AiSynthesisPanel
│   │   └── settings/              # SettingsModal (Gemini/OpenRouter/Ollama ve okuma ayarları)
│   ├── data/                      # 8 meal kaydı ve 32 kavramlı Türkçe sözlük
│   ├── services/
│   │   ├── ai/                    # Salt Kur'an prompt oluşturucu ve çoklu sağlayıcı LLM istemcisi
│   │   ├── __tests__/             # Vitest birim testleri
│   │   ├── corpus-loader.ts       # Sürümlü IndexedDB külliyat ve morfoloji yükleyici
│   │   ├── library-db.ts          # IndexedDB kişisel kütüphane CRUD ve JSON/Markdown dışa aktarma
│   │   ├── reference-parser.ts    # Sure:Ayet ve Türkçe sure adı ayrıştırıcı
│   │   ├── search-engine.ts       # 3.5× çoklu kavram kesişim ağırlıklı MiniSearch motoru
│   │   └── turkish-normalizer.ts  # Türkçe harf katlama, durak kelime ve hafif gövdeleme
│   ├── store/                     # Zustand depoları (useSearchStore, useSettingsStore, useLibraryStore)
│   └── types/                     # Kur'an, Arama, Kütüphane ve AI TypeScript tipleri
├── vite.config.ts
├── tsconfig.json
└── README.md
```

</details>

---

## Bilinen Sınırlamalar

* **Kaynak edisyonlardaki birleşik/boş ayet kayıtları:** Külliyat 114 sure ve 6.236 ayet kaydının tamamını (Arapça metin + 5 mealde 6.236/6.236 tam kapsam) içerir; kaynak meal verilerindeki birleşik çeviriler nedeniyle 3 mealde toplam 22 ayet alanı boştur (`Erhan Aktaş`: 12, `Hubeyb Öndeş`: 8, `Bayraktar Bayraklı`: 2) ve uydurma metinle doldurulmamıştır.
* **Kelime bazlı morfoloji kapsamı:** Detaylı kelime kelime Arapça morfoloji şu an temel referans ayetleri (`1:1`, `2:219`, `2:255`, `4:43`, `5:90`, `112:1`) için gömülüdür; diğer ayetlerde çapraz arama için tıklanabilir Türkçe anahtar kelimeler sunulur (`ACIKKURAN_API_KEY` ile tam morfoloji doldurulabilir).
* **Google Fonts çevrimiçi bağımlılığı:** Külliyat önbelleğe alındıktan sonra metin, arama ve Arapça okuma tamamen çevrimdışı çalışır; ilk kez çevrimdışı açılırsa Google Fonts (`Plus Jakarta Sans`, `Amiri`, `JetBrains Mono`) yerine sistem yazı tipleri kullanılır.

---

## Lisans

MIT

---

Bizi yaradan Allah'a şükürler olsun.
