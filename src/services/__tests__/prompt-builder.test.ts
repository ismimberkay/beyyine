import { describe, expect, it } from 'vitest'
import type { VerseSearchResult } from '../../types/search'
import {
  buildQuranOnlyPrompt,
  buildVerseDiscoveryPrompt,
  buildZeroResultCopyPrompt,
  estimateTokenCount,
} from '../ai/prompt-builder'

const SAMPLE_RESULTS: VerseSearchResult[] = [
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
        saban_piris: 'Ey iman edenler, sarhoş iken namaza yaklaşmayın.',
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

describe('prompt-builder', () => {
  it('embeds strict Quran-only rules and verse citations cleanly', () => {
    const built = buildQuranOnlyPrompt({
      query: 'alkol abdesti bozar mı',
      results: SAMPLE_RESULTS,
      translators: ['mehmet_okuyan', 'yasar_nuri_ozturk', 'edip_yuksel'],
      scope: 'selected',
    })

    expect(built.systemPrompt).toContain('ASLA dış kaynak')
    expect(built.systemPrompt).toContain('[4:43]')
    expect(built.systemPrompt).toContain(
      'Sağlanan ayetlerde bu detaya dair doğrudan bir hüküm/ifade yer almamaktadır',
    )
    expect(built.userPrompt).toContain('[4:43] Nisa Suresi 43. Ayet')
    expect(built.userPrompt).toContain('Mehmet Okuyan:')
    expect(built.userPrompt).toContain('Yaşar Nuri Öztürk:')
    expect(built.userPrompt).toContain('Edip Yüksel:')
    expect(built.combinedCopyText).toContain(built.systemPrompt)
    expect(built.combinedCopyText).toContain(built.userPrompt)
  })

  it('produces a substantially shorter single-translator prompt when scope is single', () => {
    const allEight = [
      'mehmet_okuyan',
      'edip_yuksel',
      'erhan_aktas',
      'yasar_nuri_ozturk',
      'abdulaziz_bayindir',
      'hubeyb_ondes',
      'bayraktar_bayrakli',
      'saban_piris',
    ] as const

    const single = buildQuranOnlyPrompt({
      query: 'alkol abdesti bozar mı',
      results: SAMPLE_RESULTS,
      translators: [...allEight],
      scope: 'single',
    })
    const selected = buildQuranOnlyPrompt({
      query: 'alkol abdesti bozar mı',
      results: SAMPLE_RESULTS,
      translators: [...allEight],
      scope: 'selected',
    })

    expect(single.userPrompt).toContain('Mehmet Okuyan:')
    expect(single.userPrompt).not.toContain('Edip Yüksel:')
    expect(selected.userPrompt).toContain('Edip Yüksel:')
    expect(selected.userPrompt).toContain('Abdülaziz Bayındır:')
    expect(estimateTokenCount(single.userPrompt)).toBeLessThan(
      estimateTokenCount(selected.userPrompt),
    )
    expect(estimateTokenCount('')).toBe(0)
  })

  it('builds strict JSON verse discovery prompt and zero-result copy prompt', () => {
    const discovery = buildVerseDiscoveryPrompt('Kuranda evrim geçiyor mu?')
    expect(discovery.systemPrompt).toContain('verseKeys')
    expect(discovery.systemPrompt).toContain('keywords')
    expect(discovery.userPrompt).toContain('Kuranda evrim geçiyor mu?')

    const zeroCopy = buildZeroResultCopyPrompt('Kuranda evrim geçiyor mu?')
    expect(zeroCopy.combinedCopyText).toContain('ASLA dış kaynak')
    expect(zeroCopy.combinedCopyText).toContain('Kuranda evrim geçiyor mu?')
  })
})
