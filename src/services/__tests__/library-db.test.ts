import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category, SavedVerseEntry } from '../../types/library'
import type { SurahMeta, VerseRecord } from '../../types/quran'

const mockCategories = new Map<string, Category>()
const mockSavedVerses = new Map<string, SavedVerseEntry>()

vi.mock('idb', () => ({
  openDB: vi.fn(async () => ({
    get: async (store: 'categories' | 'saved_verses', key: string) =>
      store === 'categories' ? mockCategories.get(key) : mockSavedVerses.get(key),
    getAll: async (store: 'categories' | 'saved_verses') =>
      store === 'categories'
        ? Array.from(mockCategories.values())
        : Array.from(mockSavedVerses.values()),
    put: async (store: 'categories' | 'saved_verses', value: Category | SavedVerseEntry) => {
      if (store === 'categories') {
        const c = value as Category
        mockCategories.set(c.id, c)
      } else {
        const s = value as SavedVerseEntry
        mockSavedVerses.set(s.verseKey, s)
      }
    },
    delete: async (store: 'categories' | 'saved_verses', key: string) => {
      if (store === 'categories') {
        mockCategories.delete(key)
      } else {
        mockSavedVerses.delete(key)
      }
    },
    transaction: () => ({
      store: {
        put: (c: Category) => {
          mockCategories.set(c.id, c)
        },
      },
      objectStore: (name: 'categories' | 'saved_verses') => ({
        delete: async (key: string) => {
          if (name === 'categories') {
            mockCategories.delete(key)
          } else {
            mockSavedVerses.delete(key)
          }
        },
        getAll: async () =>
          name === 'categories'
            ? Array.from(mockCategories.values())
            : Array.from(mockSavedVerses.values()),
        put: (value: Category | SavedVerseEntry) => {
          if (name === 'categories') {
            const c = value as Category
            mockCategories.set(c.id, c)
          } else {
            const s = value as SavedVerseEntry
            mockSavedVerses.set(s.verseKey, s)
          }
        },
      }),
      done: Promise.resolve(),
    }),
  })),
}))

describe('library-db service', () => {
  beforeEach(() => {
    mockCategories.clear()
    mockSavedVerses.clear()
  })

  it('seeds 3 default categories on first load and supports CRUD', async () => {
    const {
      getAllCategories,
      createCategory,
      deleteCategory,
      upsertSavedVerse,
      getAllSavedVerses,
    } = await import('../library-db')

    const initial = await getAllCategories()
    expect(initial).toHaveLength(3)
    expect(initial.map((c) => c.name)).toContain('İbadet & Uygulama')

    const custom = await createCategory('Özel Araştırma', '#EC4899')
    expect(custom.name).toBe('Özel Araştırma')

    await upsertSavedVerse({
      verseKey: '4:43',
      categoryIds: [custom.id],
      note: 'Bağlam notu',
      preferredTranslator: 'mehmet_okuyan',
      createdAt: 1,
      updatedAt: 2,
    })

    await deleteCategory(custom.id)
    const savedAfterDelete = await getAllSavedVerses()
    expect(savedAfterDelete[0]?.categoryIds).toEqual([])
  })

  it('exports and imports JSON and generates Markdown', async () => {
    const {
      getAllCategories,
      upsertSavedVerse,
      exportLibraryJson,
      importLibraryJson,
      exportLibraryMarkdown,
    } = await import('../library-db')

    const cats = await getAllCategories()
    await upsertSavedVerse({
      verseKey: '4:43',
      categoryIds: [cats[0].id],
      note: 'Örnek araştırma notu',
      preferredTranslator: 'mehmet_okuyan',
      createdAt: 10,
      updatedAt: 20,
    })

    const json = await exportLibraryJson()
    mockCategories.clear()
    mockSavedVerses.clear()

    const imported = await importLibraryJson(json)
    expect(imported.categories).toBe(3)
    expect(imported.verses).toBe(1)

    const versesMap = new Map<string, VerseRecord>([
      [
        '4:43',
        {
          key: '4:43',
          surahId: 4,
          ayahNumber: 43,
          arabicText: 'يَا أَيُّهَا الَّذِينَ آمَنُوا',
          translations: {
            edip_yuksel: 'Ey inananlar',
            erhan_aktas: 'Ey iman edenler',
            yasar_nuri_ozturk: 'Ey iman sahipleri',
            abdulaziz_bayindir: 'Ey inanıp güvenenler',
            hubeyb_ondes: 'Ey iman edenler',
            bayraktar_bayrakli: 'Ey iman edenler',
            mehmet_okuyan: 'Ey iman edenler',
            saban_piris: 'Ey iman edenler',
          },
          rootTags: ['أ-م-ن'],
        },
      ],
    ])
    const surahsMap = new Map<number, SurahMeta>([
      [4, { id: 4, nameTr: 'Nisa', nameAr: 'النساء', ayahCount: 176, revelationOrder: 92 }],
    ])

    const md = await exportLibraryMarkdown(versesMap, surahsMap)
    expect(md).toContain('# Beyyine — Kişisel Ayet Kütüphanesi')
    expect(md).toContain('Nisa Suresi (4:43)')
    expect(md).toContain('Örnek araştırma notu')
  })

  it('falls back unknown or unavailable preferredTranslator to mehmet_okuyan on import', async () => {
    const { importLibraryJson, getAllSavedVerses } = await import('../library-db')

    const payload = JSON.stringify({
      version: 1,
      categories: [],
      savedVerses: [
        {
          verseKey: '4:43',
          categoryIds: [],
          note: 'Test 1',
          preferredTranslator: 'caner_taslaman',
          createdAt: 100,
          updatedAt: 200,
        },
        {
          verseKey: '5:6',
          categoryIds: [],
          note: 'Test 2',
          preferredTranslator: 'nonexistent_translator',
          createdAt: 101,
          updatedAt: 201,
        },
      ],
    })

    const imported = await importLibraryJson(payload)
    expect(imported.verses).toBe(2)

    const saved = await getAllSavedVerses()
    expect(saved.find((v) => v.verseKey === '4:43')?.preferredTranslator).toBe('mehmet_okuyan')
    expect(saved.find((v) => v.verseKey === '5:6')?.preferredTranslator).toBe('mehmet_okuyan')
  })

  it('throws a clear Turkish error on invalid JSON import', async () => {
    const { importLibraryJson } = await import('../library-db')
    await expect(importLibraryJson('{not valid json')).rejects.toThrow(
      'Geçersiz JSON dosyası. Lütfen Beyyine tarafından dışa aktarılan geçerli bir yedek dosyası seçin.',
    )
  })
})
