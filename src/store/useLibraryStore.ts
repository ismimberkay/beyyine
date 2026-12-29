import { create } from 'zustand'
import {
  createCategory,
  deleteCategory,
  exportLibraryJson,
  exportLibraryMarkdown,
  getAllCategories,
  getAllSavedVerses,
  importLibraryJson,
  removeSavedVerse,
  renameCategory,
  upsertSavedVerse,
} from '../services/library-db'
import type { Category, SavedVerseEntry } from '../types/library'
import type { SurahMeta, TranslatorId, VerseRecord } from '../types/quran'

interface LibraryState {
  categories: Category[]
  savedMap: Record<string, SavedVerseEntry>
  selectedCategoryId: string | 'all'
  librarySearchQuery: string
  initialized: boolean
  initLibrary: () => Promise<void>
  setSelectedCategoryId: (id: string | 'all') => void
  setLibrarySearchQuery: (query: string) => void
  toggleVerseBookmark: (verseKey: string, defaultTranslator: TranslatorId) => Promise<void>
  restoreSavedVerse: (entry: SavedVerseEntry) => Promise<void>
  toggleVerseCategory: (
    verseKey: string,
    categoryId: string,
    defaultTranslator: TranslatorId,
  ) => Promise<void>
  saveVerseNote: (
    verseKey: string,
    note: string,
    defaultTranslator: TranslatorId,
  ) => Promise<void>
  addCategory: (name: string, color: string) => Promise<Category>
  editCategory: (id: string, name: string, color: string) => Promise<void>
  removeCategory: (id: string) => Promise<void>
  exportJson: () => Promise<string>
  exportMarkdown: (
    versesMap: Map<string, VerseRecord>,
    surahsMap: Map<number, SurahMeta>,
  ) => Promise<string>
  importJson: (file: File) => Promise<{ categories: number; verses: number }>
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  categories: [],
  savedMap: {},
  selectedCategoryId: 'all',
  librarySearchQuery: '',
  initialized: false,

  initLibrary: async () => {
    if (get().initialized) {
      return
    }
    try {
      const [categories, savedVerses] = await Promise.all([
        getAllCategories(),
        getAllSavedVerses(),
      ])
      const savedMap: Record<string, SavedVerseEntry> = {}
      for (const entry of savedVerses) {
        savedMap[entry.verseKey] = entry
      }
      set({ categories, savedMap, initialized: true })
    } catch (err) {
      console.error('Kütüphane başlatılamadı:', err)
    }
  },

  setSelectedCategoryId: (id) => set({ selectedCategoryId: id }),
  setLibrarySearchQuery: (query) => set({ librarySearchQuery: query }),

  toggleVerseBookmark: async (verseKey, defaultTranslator) => {
    const existing = get().savedMap[verseKey]
    if (existing) {
      await removeSavedVerse(verseKey)
      const next = { ...get().savedMap }
      delete next[verseKey]
      set({ savedMap: next })
      return
    }

    const now = Date.now()
    const entry: SavedVerseEntry = {
      verseKey,
      categoryIds: [],
      note: '',
      preferredTranslator: defaultTranslator,
      createdAt: now,
      updatedAt: now,
    }
    await upsertSavedVerse(entry)
    set((state) => ({
      savedMap: { ...state.savedMap, [verseKey]: entry },
    }))
  },

  restoreSavedVerse: async (entry) => {
    await upsertSavedVerse(entry)
    set((state) => ({
      savedMap: { ...state.savedMap, [entry.verseKey]: entry },
    }))
  },

  toggleVerseCategory: async (verseKey, categoryId, defaultTranslator) => {
    const existing = get().savedMap[verseKey]
    const now = Date.now()
    const entry: SavedVerseEntry = existing
      ? {
          ...existing,
          categoryIds: existing.categoryIds.includes(categoryId)
            ? existing.categoryIds.filter((id) => id !== categoryId)
            : [...existing.categoryIds, categoryId],
          updatedAt: now,
        }
      : {
          verseKey,
          categoryIds: [categoryId],
          note: '',
          preferredTranslator: defaultTranslator,
          createdAt: now,
          updatedAt: now,
        }

    await upsertSavedVerse(entry)
    set((state) => ({
      savedMap: { ...state.savedMap, [verseKey]: entry },
    }))
  },

  saveVerseNote: async (verseKey, note, defaultTranslator) => {
    const existing = get().savedMap[verseKey]
    const now = Date.now()
    const entry: SavedVerseEntry = existing
      ? {
          ...existing,
          note,
          preferredTranslator: existing.preferredTranslator ?? defaultTranslator,
          updatedAt: now,
        }
      : {
          verseKey,
          categoryIds: [],
          note,
          preferredTranslator: defaultTranslator,
          createdAt: now,
          updatedAt: now,
        }

    await upsertSavedVerse(entry)
    set((state) => ({
      savedMap: { ...state.savedMap, [verseKey]: entry },
    }))
  },

  addCategory: async (name, color) => {
    const created = await createCategory(name, color)
    set((state) => ({
      categories: [...state.categories, created],
    }))
    return created
  },

  editCategory: async (id, name, color) => {
    const updated = await renameCategory(id, name, color)
    if (!updated) {
      return
    }
    set((state) => ({
      categories: state.categories.map((c) => (c.id === id ? updated : c)),
    }))
  },

  removeCategory: async (id) => {
    await deleteCategory(id)
    set((state) => {
      const nextSavedMap: Record<string, SavedVerseEntry> = {}
      for (const [key, entry] of Object.entries(state.savedMap)) {
        nextSavedMap[key] = {
          ...entry,
          categoryIds: entry.categoryIds.filter((cId) => cId !== id),
        }
      }
      return {
        categories: state.categories.filter((c) => c.id !== id),
        savedMap: nextSavedMap,
        selectedCategoryId:
          state.selectedCategoryId === id ? 'all' : state.selectedCategoryId,
      }
    })
  },

  exportJson: () => exportLibraryJson(),

  exportMarkdown: (versesMap, surahsMap) =>
    exportLibraryMarkdown(versesMap, surahsMap),

  importJson: async (file) => {
    const text = await file.text()
    const result = await importLibraryJson(text)
    const [categories, savedVerses] = await Promise.all([
      getAllCategories(),
      getAllSavedVerses(),
    ])
    const savedMap: Record<string, SavedVerseEntry> = {}
    for (const entry of savedVerses) {
      savedMap[entry.verseKey] = entry
    }
    set({ categories, savedMap, initialized: true })
    return result
  },
}))
