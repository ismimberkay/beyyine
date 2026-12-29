import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { TRANSLATORS } from '../../data/translators'
import type { SurahMeta, VerseRecord, WordMorphology } from '../../types/quran'

const mockStores = {
  meta: new Map<string, unknown>(),
  verses: new Map<string, VerseRecord>(),
  morphology: new Map<string, { verseKey: string; words: WordMorphology[] }>(),
}

vi.mock('idb', () => ({
  openDB: vi.fn(async () => ({
    get: async (store: keyof typeof mockStores, key: string) => mockStores[store].get(key),
    getAll: async (store: keyof typeof mockStores) => Array.from(mockStores[store].values()),
    transaction: (storeNames: Array<keyof typeof mockStores>) => {
      void storeNames
      return {
        objectStore: (name: keyof typeof mockStores) => ({
          clear: async () => {
            mockStores[name].clear()
          },
          delete: async (key: string) => {
            mockStores[name].delete(key)
          },
          put: (value: unknown, key?: string) => {
            if (name === 'meta' && key) {
              mockStores.meta.set(key, value)
            } else if (name === 'verses') {
              const v = value as VerseRecord
              mockStores.verses.set(v.key, v)
            } else if (name === 'morphology') {
              const m = value as { verseKey: string; words: WordMorphology[] }
              mockStores.morphology.set(m.verseKey, m)
            }
          },
        }),
        done: Promise.resolve(),
      }
    },
  })),
}))

describe('corpus dataset integrity', () => {
  it('contains 114 valid surahs totaling 6236 ayahs', async () => {
    const raw = await readFile(path.join(process.cwd(), 'public/data/surahs-meta.json'), 'utf8')
    const surahs = JSON.parse(raw) as SurahMeta[]

    expect(surahs).toHaveLength(114)
    expect(surahs[0]).toMatchObject({
      id: 1,
      nameTr: 'Fatiha',
      ayahCount: 7,
    })

    const totalAyahs = surahs.reduce((sum, surah) => sum + surah.ayahCount, 0)
    expect(totalAyahs).toBe(6236)
  })

  it('contains 6236 verses with all 8 translator keys and clean text', async () => {
    const raw = await readFile(path.join(process.cwd(), 'public/data/quran-corpus.json'), 'utf8')
    const verses = JSON.parse(raw) as VerseRecord[]

    expect(verses).toHaveLength(6236)

    const translatorIds = TRANSLATORS.map((t) => t.id)
    const hydratedIds = [
      'edip_yuksel',
      'erhan_aktas',
      'yasar_nuri_ozturk',
      'abdulaziz_bayindir',
      'hubeyb_ondes',
      'bayraktar_bayrakli',
      'mehmet_okuyan',
      'saban_piris',
    ] as const

    for (const sample of [verses[0], verses[verses.length - 1]]) {
      expect(sample.key).toMatch(/^\d+:\d+$/)
      expect(sample.arabicText.length).toBeGreaterThan(0)
      expect(Array.isArray(sample.rootTags)).toBe(true)

      for (const id of translatorIds) {
        expect(typeof sample.translations[id]).toBe('string')
        expect(sample.translations[id]).not.toMatch(/\[\d+\]|<[^>]+>/)
      }
      for (const id of hydratedIds) {
        expect(sample.translations[id].length).toBeGreaterThan(0)
      }
    }

    for (const id of hydratedIds) {
      const filledCount = verses.filter((v) => v.translations[id].trim().length > 0).length
      expect(filledCount / verses.length).toBeGreaterThan(0.99)
    }

    const v443 = verses.find((v) => v.key === '4:43')
    expect(v443).toBeDefined()
    const distinct443 = new Set<string>()
    for (const id of hydratedIds) {
      const text = v443!.translations[id]
      expect(text.toLocaleLowerCase('tr-TR')).toContain('sarhoş')
      distinct443.add(text)
    }
    expect(distinct443.size).toBe(hydratedIds.length)
    expect(v443!.translations.abdulaziz_bayindir.length).toBeGreaterThan(20)
    expect(v443!.translations.saban_piris.length).toBeGreaterThan(20)
  })

  it('contains valid word morphology entries', async () => {
    const raw = await readFile(
      path.join(process.cwd(), 'public/data/quran-morphology.json'),
      'utf8',
    )
    const morphology = JSON.parse(raw) as Record<string, WordMorphology[]>

    expect(Array.isArray(morphology['1:1'])).toBe(true)
    expect(morphology['1:1'].length).toBeGreaterThan(0)
    expect(morphology['1:1'][0]).toMatchObject({
      position: 1,
      arabic: expect.any(String),
      transliteration: expect.any(String),
      glossTr: expect.any(String),
    })
  })
})

describe('corpus-loader service', () => {
  beforeEach(() => {
    mockStores.meta.clear()
    mockStores.verses.clear()
    mockStores.morphology.clear()
    vi.restoreAllMocks()
  })

  it('fetches, caches in IndexedDB, and serves subsequent loads from cache', async () => {
    const surahsRaw = await readFile(
      path.join(process.cwd(), 'public/data/surahs-meta.json'),
      'utf8',
    )
    const corpusRaw = await readFile(
      path.join(process.cwd(), 'public/data/quran-corpus.json'),
      'utf8',
    )
    const morphologyRaw = await readFile(
      path.join(process.cwd(), 'public/data/quran-morphology.json'),
      'utf8',
    )

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('data/surahs-meta.json')) {
        return new Response(surahsRaw, { status: 200 })
      }
      if (url.includes('data/quran-corpus.json')) {
        return new Response(corpusRaw, { status: 200 })
      }
      if (url.includes('data/quran-morphology.json')) {
        return new Response(morphologyRaw, { status: 200 })
      }
      return new Response(null, { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const { loadCorpus, getVerseMorphology } = await import('../corpus-loader')

    const progressEvents: number[] = []
    const first = await loadCorpus((_stage, percent) => progressEvents.push(percent))
    expect(first.surahs).toHaveLength(114)
    expect(first.verses).toHaveLength(6236)
    expect(progressEvents[progressEvents.length - 1]).toBe(100)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const second = await loadCorpus()
    expect(second.surahs).toHaveLength(114)
    expect(second.verses).toHaveLength(6236)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const morph = await getVerseMorphology('4:43')
    expect(morph.length).toBeGreaterThan(0)
    expect(fetchMock).toHaveBeenCalledTimes(3)

    const morphCached = await getVerseMorphology('4:43')
    expect(morphCached).toEqual(morph)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('resolves static asset URLs cleanly for root, relative, and subpath bases', async () => {
    const { resolveAssetUrl } = await import('../corpus-loader')
    expect(resolveAssetUrl('data/quran-corpus.json', '/')).toBe('/data/quran-corpus.json')
    expect(resolveAssetUrl('data/quran-corpus.json', './')).toBe('./data/quran-corpus.json')
    expect(resolveAssetUrl('data/quran-corpus.json', '/Beyyine/')).toBe(
      '/Beyyine/data/quran-corpus.json',
    )
    expect(resolveAssetUrl('/data/surahs-meta.json', '/Beyyine')).toBe(
      '/Beyyine/data/surahs-meta.json',
    )
  })
})
