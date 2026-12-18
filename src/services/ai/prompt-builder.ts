import { TRANSLATORS } from '../../data/translators'
import type { TranslatorId } from '../../types/quran'
import type { VerseSearchResult } from '../../types/search'

const TRANSLATOR_MAP = new Map(TRANSLATORS.map((t) => [t.id, t.name]))

export type PromptTranslationScope = 'single' | 'selected'

export interface BuildQuranOnlyPromptParams {
  query: string
  results: VerseSearchResult[]
  translators: TranslatorId[]
  scope?: PromptTranslationScope
  maxVerses?: number
}

export interface BuiltPrompt {
  systemPrompt: string
  userPrompt: string
  combinedCopyText: string
}

export function estimateTokenCount(text: string): number {
  if (!text) {
    return 0
  }
  return Math.ceil(text.length / 3.5)
}

export function buildQuranOnlyPrompt({
  query,
  results,
  translators,
  scope = 'selected',
  maxVerses = 12,
}: BuildQuranOnlyPromptParams): BuiltPrompt {
  const selectedTranslators =
    scope === 'single'
      ? translators.slice(0, 1)
      : translators

  const topResults = results.slice(0, maxVerses)

  const formattedVerses = topResults
    .map((item) => {
      const header = `[${item.verse.key}] ${item.surah.nameTr} Suresi ${item.verse.ayahNumber}. Ayet`
      const lines = selectedTranslators
        .map((tId) => {
          const name = TRANSLATOR_MAP.get(tId) ?? tId
          const text = item.verse.translations[tId] ?? ''
          return text ? `- ${name}: ${text}` : ''
        })
        .filter(Boolean)
      return `${header}\n${lines.join('\n')}`
    })
    .join('\n\n')

  const systemPrompt = [
    "Sen yalnızca Kur'an ayetleri temelinde karşılaştırmalı araştırma yapan bir asistansın.",
    'Aşağıdaki kurallara kesinlikle uymalısın:',
    '1. YALNIZCA aşağıda verilen Kur’an ayetlerini ve meallerini kullanarak cevap ver.',
    '2. ASLA dış kaynak, hadis, mezhep/fıkıh hükmü, geleneksel rivayet veya genel eğitim varsayımları ekleme.',
    '3. Her iddia veya madde işareti mutlaka [4:43] veya [5:6] gibi köşeli parantez formatında en az bir ayet anahtarı ile referans vermelidir.',
    '4. Verilen mealler arasında anlamı etkileyen önemli çeviri nüansları varsa bunları açıkça belirt.',
    '5. Eğer sağlanan ayetler kullanıcının sorusundaki belirli bir detay veya prosedürü doğrudan cevaplamıyorsa, cevabına mutlaka şu cümleyle başla: "Sağlanan ayetlerde bu detaya dair doğrudan bir hüküm/ifade yer almamaktadır; ilgili ayetlerin ortaya koyduğu çerçeve şöyledir:"',
  ].join('\n')

  const userPrompt = [
    `Soru: ${query.trim()}`,
    '',
    'İlgili Ayetler:',
    formattedVerses,
  ].join('\n')

  const combinedCopyText = `${systemPrompt}\n\n${userPrompt}`

  return {
    systemPrompt,
    userPrompt,
    combinedCopyText,
  }
}

export function buildZeroResultCopyPrompt(query: string): BuiltPrompt {
  const systemPrompt = [
    "Sen yalnızca Kur'an ayetleri temelinde araştırma yapan bir asistansın.",
    'Aşağıdaki kurallara kesinlikle uymalısın:',
    "1. YALNIZCA Kur'an ayetlerine dayanarak cevap ver.",
    '2. ASLA dış kaynak, hadis, mezhep/fıkıh hükmü veya geleneksel rivayet ekleme.',
    '3. Her iddia veya madde işareti mutlaka [4:43] veya [5:6] gibi köşeli parantez formatında en az bir ayet anahtarı ile referans vermelidir.',
    '4. Eğer Kur’an ayetlerinde sorudaki belirli bir detaya dair doğrudan hüküm yoksa bunu açıkça belirt.',
  ].join('\n')

  const userPrompt = `Soru: ${query.trim()}`
  return {
    systemPrompt,
    userPrompt,
    combinedCopyText: `${systemPrompt}\n\n${userPrompt}`,
  }
}

export function buildVerseDiscoveryPrompt(query: string): {
  systemPrompt: string
  userPrompt: string
} {
  const systemPrompt = [
    "Sen Kur'an ayet referansı seçen bir yardımcı botsun.",
    'YALNIZCA geçerli JSON döndür, başka hiçbir açıklama veya markdown ekleme.',
    'Format: {"verseKeys":["4:43","5:6"],"keywords":["kelime1","kelime2"]}',
    'Kurallar:',
    '1. Sadece kullanıcının sorusuyla doğrudan ilgili en fazla 12 gerçek Kur’an ayet anahtarı (1:1 ile 114:6 arası) seç.',
    '2. Hadis, mezhep veya dış kaynak varsayımı kullanma; sadece Kur’an’daki ilgili ayetleri belirle.',
    '3. Türkçe Kur’an meallerinde geçebilecek en fazla 6 anahtar kelime ekle.',
  ].join('\n')

  const userPrompt = `Soru: ${query.trim()}`
  return { systemPrompt, userPrompt }
}
