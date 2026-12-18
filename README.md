# Beyyine

*Sadece Kur'an ayetlerine dayanan, 7 farklı Türkçe meal karşılaştırmalı, çevrimdışı araştırma uygulaması.*

**Canlı Uygulama:** https://ismimberkay.github.io/beyyine/

## Özellikler

- **7 Türkçe Meal Karşılaştırması:** Edip Yüksel, Erhan Aktaş, Yaşar Nuri Öztürk, Abdülaziz Bayındır, Hubeyb Öndeş, Bayraktar Bayraklı ve Mehmet Okuyan mealleri tek ayet kartında yan yana.
- **Kavram & Arapça Kök Araması:** Doğal Türkçe sorular (örn. `alkol abdesti bozar mı`), doğrudan `Sure:Ayet` referansları (`4:43`, `Nisa 43`, `Bakara 255`) ve etkileşimli kavram/kök filtreleme çipleri.
- **Pasaj Bağlamı & Kök İnceleyici:** Herhangi bir ayeti önceki ve sonraki `±3` ayetle birlikte okuma, kelime morfolojisi ve çapraz kök araması.
- **Kişisel Kütüphane:** Renkli kategoriler, kişisel araştırma notları, IndexedDB kalıcılığı, JSON yedekleme/geri yükleme ve Markdown dışa aktarma.
- **Sure Okuyucu:** 114 surenin tamamı Mushaf veya İniş Sırasına göre kesintisiz okuma ve canlı meal filtreleme ile.
- **Opsiyonel Salt Kur'an AI Katmanı:** Google Gemini (ücretsiz API), OpenRouter (`:free` modeller), yerel Ollama veya API anahtarı gerektirmeyen tek tıkla **Hazır Prompt Kopyala** köprüsü; yalnızca verilen ayetlere dayalı ve tıklanabilir `[Sure:Ayet]` atıflı sentez.
- **Çevrimdışı & PWA Desteği:** İlk yüklemeden sonra tüm külliyat tarayıcıda (IndexedDB) saklanır; mobil ve masaüstüne uygulama olarak kurulabilir.

## Yerel Geliştirme

```bash
pnpm install --config.node-linker=hoisted
npm run dev
```

Diğer komutlar:

```bash
npm run build
npx vitest run
```
