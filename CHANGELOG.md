# Değişiklik Günlüğü

Bu projedeki önemli değişiklikler bu dosyada belgelenir.

Format [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/) standardına, sürümleme [Anlamsal Sürümleme (SemVer)](https://semver.org/lang/tr/) kurallarına uygundur.

## [1.0.2] - 2026-12-28

### Değiştirildi
- **Sure Okuyucu (`SurahReaderView`)**: 114 surelik yatay kaydırmalı şerit yerine önceki/sonraki (`←`/`→`) butonlu, oto-odaklı aramalı (`Sure adı`, Mushaf/İniş no ve `2:255` / `bakara 255` kısayolu), klavye ok navigasyonlu ve Mushaf/İniş sıralama geçişli **Sure Seçici Combobox Popover** eklendi.
- **Ayet Atlama Kontrolü**: 286 öğeli native `<select>` yerine doğrudan sayı girilebilen (`inputMode="numeric"`) ayet atlama girişi ve 50'şerli aralık/ızgara seçici popover'ı eklendi.
- **Erişilebilirlik ve Odak Halkası**: Mobil dokunma hedefleri büyütüldü, sayılar `tabular-nums` ile hizalandı, combobox ARIA bağlantıları tamamlandı ve `:focus-visible` halkası yüksek kontrastlı (`2px`) hale getirildi.

### Düzeltildi
- **Ayet Kaydırma Güvenilirliği**: `setTimeout` tabanlı kaydırma yerine DOM sonrası çalışan `pendingJump` + `prefers-reduced-motion` yapısı kuruldu; aynı ayete tekrar atlama çalışır hale getirildi.
- **CI / pnpm v12 Uyumluluğu**: `pnpm-lock.yaml` ve `pnpm-workspace.yaml` (`allowBuilds: esbuild`) ayarları frozen-lockfile CI akışıyla uyumlu hale getirildi.

## [1.0.1] - 2026-12-18

### Eklendi
- **AI Katmanı**: Açık API kaydetme akışı, 2 aşamalı AI ayet keşfi ve token tasarruflu meal kapsamı seçeneği eklendi.
- **Lisans**: MIT lisansı eklendi.

### Değiştirildi
- **Dokümantasyon**: `README.md` tamamen Türkçeleştirildi ve külliyat dokümantasyonu güncellendi.

### Düzeltildi
- Sürüm metadata bilgileri, pnpm CI yapılandırması ve global arama kısayolu hizalandı.

## [1.0.0] - 2026-12-18

### Eklendi
- **İlk Sürüm**: 6.236 ayet ve 7 farklı Türkçe meal ile çevrimdışı çalışabilen (PWA), yerel öncelikli (`IndexedDB`) Kur'an araştırma uygulaması yayınlandı.
- Doğal Türkçe arama, kavram sözlüğü, Arapça kök inceleme, doğrudan `Sure:Ayet` referans ayrıştırma, Sure Okuyucu, kişisel kategori/not kütüphanesi ve isteğe bağlı Salt Kur'an AI katmanı eklendi.
