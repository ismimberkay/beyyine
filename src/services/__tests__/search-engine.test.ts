import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { SurahMeta, VerseRecord } from '../../types/quran'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import { sortVersesNumerically } from '../corpus-loader'
import { parseVerseReference } from '../reference-parser'
import { QuranSearchEngine } from '../search-engine'

let surahs: SurahMeta[] = []
let verses: VerseRecord[] = []
let engine: QuranSearchEngine

beforeAll(async () => {
  const [surahsRaw, versesRaw] = await Promise.all([
    readFile(path.join(process.cwd(), 'public/data/surahs-meta.json'), 'utf8'),
    readFile(path.join(process.cwd(), 'public/data/quran-corpus.json'), 'utf8'),
  ])
  surahs = JSON.parse(surahsRaw) as SurahMeta[]
  verses = JSON.parse(versesRaw) as VerseRecord[]
  engine = new QuranSearchEngine(verses, surahs)
})

describe('reference-parser', () => {
  it('parses numeric and Turkish surah name verse references', () => {
    expect(parseVerseReference('4:43', surahs)).toEqual({ surahId: 4, ayahNumber: 43 })
    expect(parseVerseReference('Nisa 43', surahs)).toEqual({ surahId: 4, ayahNumber: 43 })
    expect(parseVerseReference('Nisâ 4:43', surahs)).toEqual({ surahId: 4, ayahNumber: 43 })
    expect(parseVerseReference('Bakara 255', surahs)).toEqual({ surahId: 2, ayahNumber: 255 })
    expect(parseVerseReference('Bakara', surahs)).toEqual({ surahId: 2 })
  })
})

describe('QuranSearchEngine', () => {
  it('returns direct reference verse at the top', () => {
    const { analysis, results } = engine.search('4:43')
    expect(analysis.directReference).toEqual({ surahId: 4, ayahNumber: 43 })
    expect(results[0]?.verse.key).toBe('4:43')
    expect(results[0]?.isDirectReference).toBe(true)
  })

  it('detects multi-concept query "alkol abdesti bozar mı" and ranks 4:43 in top 3', () => {
    const start = performance.now()
    const { analysis, results } = engine.search('alkol abdesti bozar mı')
    const elapsedMs = performance.now() - start

    const conceptIds = analysis.activeConcepts.map((c) => c.id)
    expect(conceptIds).toContain('alkol_icki')
    expect(conceptIds).toContain('abdest_temizlik')

    const top3Keys = results.slice(0, 3).map((r) => r.verse.key)
    const top10Keys = results.slice(0, 10).map((r) => r.verse.key)
    expect(top3Keys).toContain('4:43')
    expect(top10Keys).not.toContain('110:3')
    expect(top10Keys.some((k) => ['5:6', '5:90', '2:219'].includes(k))).toBe(true)
    expect(elapsedMs).toBeLessThan(100)
  })

  it('sorts lexicographically ordered verses numerically by surahId and ayahNumber', () => {
    const sampleKeys = ['2:1', '2:10', '2:100', '2:2', '2:3', '1:2', '1:1']
    const unsorted = sampleKeys
      .map((key) => verses.find((v) => v.key === key))
      .filter((v): v is VerseRecord => Boolean(v))
    const sorted = sortVersesNumerically(unsorted)
    expect(sorted.map((v) => v.key)).toEqual(['1:1', '1:2', '2:1', '2:2', '2:3', '2:10', '2:100'])
  })

  it('matches Arabic root cross-search with hyphens (س-ك-ر) and compact form (سكر)', () => {
    const hyphenated = engine.search('س-ك-ر')
    const compact = engine.search('سكر')

    expect(hyphenated.results.length).toBeGreaterThan(0)
    expect(hyphenated.results.map((r) => r.verse.key)).toContain('4:43')
    expect(compact.results.map((r) => r.verse.key)).toEqual(
      hyphenated.results.map((r) => r.verse.key),
    )
    expect(hyphenated.results[0].score).toBeGreaterThanOrEqual(500)
  })

  it('prevents 0 active translators and supports all 8 available translators', () => {
    const available = [
      'edip_yuksel',
      'erhan_aktas',
      'yasar_nuri_ozturk',
      'abdulaziz_bayindir',
      'hubeyb_ondes',
      'bayraktar_bayrakli',
      'mehmet_okuyan',
      'saban_piris',
    ] as const
    const store = useSettingsStore.getState()
    store.setAvailableTranslators([...available])
    store.selectAllTranslators()

    expect(useSettingsStore.getState().activeTranslators).toContain('abdulaziz_bayindir')
    expect(useSettingsStore.getState().activeTranslators).toContain('saban_piris')
    expect(useSettingsStore.getState().activeTranslators).toHaveLength(8)

    for (const id of available) {
      useSettingsStore.getState().toggleTranslator(id)
    }

    const finalState = useSettingsStore.getState()
    expect(finalState.activeTranslators).toHaveLength(1)
    expect(finalState.primaryTranslator).toBe(finalState.activeTranslators[0])

    useSettingsStore.getState().selectAllTranslators()
    expect(useSettingsStore.getState().activeTranslators).toHaveLength(8)
  })

  it('removes excluded terms from expandedTerms and highlightTerms', () => {
    const { analysis, results } = engine.search('alkol abdesti bozar mı', {
      excludedTerms: ['sarhoş'],
    })

    expect(analysis.expandedTerms).not.toContain('sarhoş')
    for (const result of results) {
      expect(result.highlightTerms).not.toContain('sarhoş')
    }
  })

  it('evicts beyond 5 cached searches and resets state on resetSearch()', () => {
    const store = useSearchStore.getState()
    store.setEngineForTest(engine)
    store.clearSearchHistory()

    const queries = ['1:1', '2:255', '4:43', '5:90', '112:1', 'sabır']
    for (const q of queries) {
      useSearchStore.getState().runSearchImmediate(q)
    }

    const afterSix = useSearchStore.getState()
    expect(afterSix.resultCache).toHaveLength(5)
    expect(afterSix.resultCache[0]?.query).toBe('sabır')
    expect(afterSix.resultCache.some((c) => c.query === '1:1')).toBe(false)

    afterSix.setCachedAiAnswer('sabır', 'Örnek AI cevabı [2:153]')
    expect(useSearchStore.getState().activeAiAnswer).toBe('Örnek AI cevabı [2:153]')

    useSearchStore.getState().resetSearch()
    const afterReset = useSearchStore.getState()
    expect(afterReset.query).toBe('')
    expect(afterReset.results).toEqual([])
    expect(afterReset.analysis).toBeNull()
    expect(afterReset.activeAiAnswer).toBeNull()
    expect(afterReset.activeView).toBe('search')

    useSearchStore.getState().runSearchImmediate('sabır')
    expect(useSearchStore.getState().activeAiAnswer).toBe('Örnek AI cevabı [2:153]')
  })
})
