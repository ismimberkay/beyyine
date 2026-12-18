import { TRANSLATORS } from '../../data/translators'
import type { TranslatorId } from '../../types/quran'
import type { VerseSearchResult } from '../../types/search'

const TRANSLATOR_MAP = new Map(TRANSLATORS.map((t) => [t.id, t.name]))

export interface BuildQuranOnlyPromptParams {
  query: string
  results: VerseSearchResult[]
  translators: TranslatorId[]
  maxVerses?: number
}

export interface BuiltPrompt {
  systemPrompt: string
  userPrompt: string
  combinedCopyText: string
}

export function buildQuranOnlyPrompt({
  query,
  results,
  translators,
  maxVerses = 12,
}: BuildQuranOnlyPromptParams): BuiltPrompt {
  const selectedTranslators =
    translators.length <= 4 ? translators : translators.slice(0, 3)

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
