import { describe, expect, it } from 'vitest'
import type { VerseSearchResult } from '../../types/search'
import { buildQuranOnlyPrompt } from '../ai/prompt-builder'

describe('buildQuranOnlyPrompt', () => {
  it('embeds strict Quran-only rules and verse citations cleanly', () => {
    const sampleResults: VerseSearchResult[] = [
      {
        verse: {
          key: '4:43',
          surahId: 4,
          ayahNumber: 43,
          arabicText: 'يَا أَيُّهَا الَّذِينَ آمَنُوا',
          translations: {
            edip_yuksel: 'Ey inananlar, sarhoş iken namaza yaklaşmayın.',
            erhan_aktas: 'Ey iman edenler, sarhoşken namaza yaklaşmayın.',
            yasar_nuri_ozturk: 'Ey iman sahipleri, sarhoş iken namaza yaklaşmayın.',
            abdulaziz_bayindir: 'Ey inanıp güvenenler, sarhoş olduğunuzda namaza yaklaşmayın.',
            hubeyb_ondes: 'Ey iman edenler, sarhoş iken namaza yaklaşmayın.',
            bayraktar_bayrakli: 'Ey iman edenler, sarhoş iken namaza yaklaşmayın.',
            mehmet_okuyan: 'Ey iman edenler, sarhoş iken namaza yaklaşmayın.',
          },
          rootTags: ['س-ك-ر', 'ص-ل-و'],
        },
        surah: {
          id: 4,
          nameTr: 'Nisa',
          nameAr: 'النساء',
          ayahCount: 176,
          revelationOrder: 92,
        },
        score: 120,
        matchedConcepts: ['alkol_icki', 'abdest_temizlik'],
        highlightTerms: ['sarhoş'],
        isDirectReference: false,
      },
    ]

    const built = buildQuranOnlyPrompt({
      query: 'alkol abdesti bozar mı',
      results: sampleResults,
      translators: ['mehmet_okuyan', 'yasar_nuri_ozturk', 'edip_yuksel'],
    })

    expect(built.systemPrompt).toContain('ASLA dış kaynak')
    expect(built.systemPrompt).toContain('[4:43]')
    expect(built.systemPrompt).toContain(
      'Sağlanan ayetlerde bu detaya dair doğrudan bir hüküm/ifade yer almamaktadır',
    )
    expect(built.userPrompt).toContain('[4:43] Nisa Suresi 43. Ayet')
    expect(built.userPrompt).toContain('Mehmet Okuyan:')
    expect(built.combinedCopyText).toContain(built.systemPrompt)
    expect(built.combinedCopyText).toContain(built.userPrompt)
  })
})
