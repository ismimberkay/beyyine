import { create } from 'zustand'
import { TRANSLATORS } from '../data/translators'
import { loadCorpus } from '../services/corpus-loader'
import { QuranSearchEngine } from '../services/search-engine'
import { toAsciiTurkish } from '../services/turkish-normalizer'
import type { SurahMeta, TranslatorId, VerseRecord } from '../types/quran'
import type { SearchQueryAnalysis, VerseSearchResult } from '../types/search'
import { useSettingsStore } from './useSettingsStore'

export type ActiveView = 'search' | 'reader' | 'library'
export type InspectorTab = 'context' | 'roots' | 'note'

export const SEARCH_CACHE_STORAGE_KEY = 'beyyine-search-cache-v2'
export const MAX_SEARCH_CACHE_ITEMS = 5
export const MAX_SEARCH_HISTORY_ITEMS = 15

export interface CachedSearchEntry {
  normalizedKey: string
  query: string
  excludedTerms: string[]
  analysis: SearchQueryAnalysis
  results: VerseSearchResult[]
  aiAnswer?: string
  timestamp: number
}

interface PersistedSearchData {
  searchHistory: string[]
  resultCache: CachedSearchEntry[]
}

function loadPersistedSearchData(): PersistedSearchData {
  try {
    if (typeof localStorage === 'undefined') {
      return { searchHistory: [], resultCache: [] }
    }
    const raw = localStorage.getItem(SEARCH_CACHE_STORAGE_KEY)
    if (!raw) {
      return { searchHistory: [], resultCache: [] }
    }
    const parsed = JSON.parse(raw) as Partial<PersistedSearchData>
    return {
      searchHistory: Array.isArray(parsed.searchHistory) ? parsed.searchHistory : [],
      resultCache: Array.isArray(parsed.resultCache) ? parsed.resultCache : [],
    }
  } catch {
    return { searchHistory: [], resultCache: [] }
  }
}

function savePersistedSearchData(data: PersistedSearchData): void {
  try {
    if (typeof localStorage === 'undefined') {
      return
    }
    localStorage.setItem(SEARCH_CACHE_STORAGE_KEY, JSON.stringify(data))
  } catch {
    return
  }
}

export function buildSearchCacheKey(
  query: string,
  excludedTerms: string[],
  activeTranslators: TranslatorId[],
): string {
  const normQuery = toAsciiTurkish(query.trim()).replace(/\s+/g, ' ')
  const normExcluded = [...excludedTerms].map((t) => toAsciiTurkish(t)).sort().join(',')
  const normTranslators = [...activeTranslators].sort().join(',')
  return `${normQuery}::${normExcluded}::${normTranslators}`
}

interface SearchState {
  activeView: ActiveView
  corpusReady: boolean
  corpusError: string | null
  loadingStage: string
  loadingPercent: number
  surahs: SurahMeta[]
  verses: VerseRecord[]
  availableTranslators: TranslatorId[]
  query: string
  excludedTerms: string[]
  analysis: SearchQueryAnalysis | null
  results: VerseSearchResult[]
  activeAiAnswer: string | null
  inspectedVerseKey: string | null
  inspectorTab: InspectorTab
  searchHistory: string[]
  resultCache: CachedSearchEntry[]
  initCorpus: () => Promise<void>
  setActiveView: (view: ActiveView) => void
  setQuery: (query: string) => void
  runSearchImmediate: (queryOverride?: string) => void
  toggleExcludedTerm: (term: string) => void
  clearSearch: () => void
  resetSearch: () => void
  applyAiDiscoveredVerses: (
    verseKeys: string[],
    extraKeywords?: string[],
  ) => VerseSearchResult[]
  setCachedAiAnswer: (query: string, aiAnswer: string) => void
  removeHistoryItem: (query: string) => void
  clearSearchHistory: () => void
  setInspectedVerseKey: (key: string | null, tab?: InspectorTab) => void
  setInspectorTab: (tab: InspectorTab) => void
  setEngineForTest: (engine: QuranSearchEngine | null) => void
}

let searchEngine: QuranSearchEngine | null = null
let initPromise: Promise<void> | null = null
let debounceTimer: ReturnType<typeof setTimeout> | null = null

const initialPersisted = loadPersistedSearchData()

export const useSearchStore = create<SearchState>((set, get) => ({
  activeView: 'search',
  corpusReady: false,
  corpusError: null,
  loadingStage: 'Hazırlanıyor...',
  loadingPercent: 0,
  surahs: [],
  verses: [],
  availableTranslators: TRANSLATORS.map((t) => t.id),
  query: '',
  excludedTerms: [],
  analysis: null,
  results: [],
  activeAiAnswer: null,
  inspectedVerseKey: null,
  inspectorTab: 'context',
  searchHistory: initialPersisted.searchHistory,
  resultCache: initialPersisted.resultCache,

  initCorpus: async () => {
    if (get().corpusReady) {
      return
    }
    if (initPromise) {
      return initPromise
    }

    initPromise = (async () => {
      try {
        const { surahs, verses } = await loadCorpus((stage, percent) => {
          set({ loadingStage: stage, loadingPercent: percent })
        })
        searchEngine = new QuranSearchEngine(verses, surahs)
        const availableTranslators = TRANSLATORS.filter((t) =>
          verses.some((v) => (v.translations[t.id] ?? '').trim().length > 0),
        ).map((t) => t.id)

        const settings = useSettingsStore.getState()
        if (availableTranslators.length > 0) {
          settings.setAvailableTranslators(availableTranslators)
        }

        set({
          surahs,
          verses,
          availableTranslators,
          corpusReady: true,
          corpusError: null,
          loadingStage: 'Hazır',
          loadingPercent: 100,
        })
      } catch (error) {
        initPromise = null
        set({
          corpusError:
            error instanceof Error ? error.message : 'Külliyat yüklenirken hata oluştu',
        })
      }
    })()

    return initPromise
  },

  setActiveView: (view) => set({ activeView: view }),

  setQuery: (query) => {
    const trimmed = query.trim()
    set({
      query,
      excludedTerms: trimmed ? get().excludedTerms : [],
    })

    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }

    if (!trimmed) {
      set({ analysis: null, results: [], activeAiAnswer: null })
      return
    }

    debounceTimer = setTimeout(() => {
      get().runSearchImmediate(query)
    }, 180)
  },

  runSearchImmediate: (queryOverride) => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    const targetQuery = queryOverride ?? get().query
    const trimmed = targetQuery.trim()
    if (queryOverride !== undefined) {
      set({ query: queryOverride })
    }
    if (!trimmed) {
      set({ analysis: null, results: [], activeAiAnswer: null })
      return
    }

    const activeTranslators = useSettingsStore.getState().activeTranslators
    const excludedTerms = get().excludedTerms
    const cacheKey = buildSearchCacheKey(trimmed, excludedTerms, activeTranslators)

    const currentHistory = get().searchHistory
    const nextHistory = [
      trimmed,
      ...currentHistory.filter(
        (item) => toAsciiTurkish(item) !== toAsciiTurkish(trimmed),
      ),
    ].slice(0, MAX_SEARCH_HISTORY_ITEMS)

    const existingCache = get().resultCache
    const cachedHit = existingCache.find((entry) => entry.normalizedKey === cacheKey)

    if (cachedHit) {
      const updatedEntry: CachedSearchEntry = {
        ...cachedHit,
        timestamp: Date.now(),
      }
      const nextCache = [
        updatedEntry,
        ...existingCache.filter((entry) => entry.normalizedKey !== cacheKey),
      ].slice(0, MAX_SEARCH_CACHE_ITEMS)

      savePersistedSearchData({
        searchHistory: nextHistory,
        resultCache: nextCache,
      })

      set({
        analysis: cachedHit.analysis,
        results: cachedHit.results,
        activeAiAnswer: cachedHit.aiAnswer ?? null,
        searchHistory: nextHistory,
        resultCache: nextCache,
      })
      return
    }

    if (!searchEngine) {
      return
    }

    const { analysis, results } = searchEngine.search(trimmed, {
      excludedTerms,
      activeTranslators,
      limit: 40,
    })

    const newEntry: CachedSearchEntry = {
      normalizedKey: cacheKey,
      query: trimmed,
      excludedTerms: [...excludedTerms],
      analysis,
      results,
      timestamp: Date.now(),
    }

    const nextCache = [
      newEntry,
      ...existingCache.filter((entry) => entry.normalizedKey !== cacheKey),
    ].slice(0, MAX_SEARCH_CACHE_ITEMS)

    savePersistedSearchData({
      searchHistory: nextHistory,
      resultCache: nextCache,
    })

    set({
      analysis,
      results,
      activeAiAnswer: null,
      searchHistory: nextHistory,
      resultCache: nextCache,
    })
  },

  toggleExcludedTerm: (term) => {
    const current = get().excludedTerms
    const exists = current.includes(term)
    const next = exists ? current.filter((item) => item !== term) : [...current, term]
    set({ excludedTerms: next })
    get().runSearchImmediate()
  },

  clearSearch: () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    set({
      query: '',
      excludedTerms: [],
      analysis: null,
      results: [],
      activeAiAnswer: null,
    })
  },

  resetSearch: () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    set({
      activeView: 'search',
      query: '',
      excludedTerms: [],
      analysis: null,
      results: [],
      activeAiAnswer: null,
      inspectedVerseKey: null,
    })
  },

  applyAiDiscoveredVerses: (verseKeys, extraKeywords = []) => {
    const state = get()
    const verseMap = new Map(state.verses.map((v) => [v.key, v]))
    const surahMap = new Map(state.surahs.map((s) => [s.id, s]))

    const hydrated: VerseSearchResult[] = []
    const seen = new Set<string>()

    verseKeys.forEach((key, idx) => {
      if (seen.has(key)) {
        return
      }
      const verse = verseMap.get(key)
      if (!verse) {
        return
      }
      const surah = surahMap.get(verse.surahId)
      if (!surah) {
        return
      }
      seen.add(key)
      hydrated.push({
        verse,
        surah,
        score: 900 - idx,
        matchedConcepts: [],
        highlightTerms: extraKeywords,
        isDirectReference: false,
        aiSelected: true,
      })
    })

    if (searchEngine && extraKeywords.length > 0 && hydrated.length < 12) {
      const activeTranslators = useSettingsStore.getState().activeTranslators
      const keywordSearch = searchEngine.search(extraKeywords.join(' '), {
        activeTranslators,
        limit: 12,
      })
      for (const hit of keywordSearch.results) {
        if (seen.has(hit.verse.key)) {
          continue
        }
        seen.add(hit.verse.key)
        hydrated.push({
          ...hit,
          aiSelected: false,
        })
        if (hydrated.length >= 16) {
          break
        }
      }
    }

    const trimmed = state.query.trim()
    const activeTranslators = useSettingsStore.getState().activeTranslators
    const nextAnalysis: SearchQueryAnalysis = state.analysis ?? {
      rawQuery: trimmed,
      activeConcepts: [],
      normalizedTokens: extraKeywords,
      expandedTerms: [],
      matchedRoots: [],
      excludedTerms: state.excludedTerms,
    }

    if (trimmed) {
      const cacheKey = buildSearchCacheKey(
        trimmed,
        state.excludedTerms,
        activeTranslators,
      )
      const entry: CachedSearchEntry = {
        normalizedKey: cacheKey,
        query: trimmed,
        excludedTerms: [...state.excludedTerms],
        analysis: nextAnalysis,
        results: hydrated,
        timestamp: Date.now(),
      }
      const nextCache = [
        entry,
        ...state.resultCache.filter((c) => c.normalizedKey !== cacheKey),
      ].slice(0, MAX_SEARCH_CACHE_ITEMS)

      savePersistedSearchData({
        searchHistory: state.searchHistory,
        resultCache: nextCache,
      })

      set({
        analysis: nextAnalysis,
        results: hydrated,
        activeAiAnswer: null,
        resultCache: nextCache,
      })
    } else {
      set({
        analysis: nextAnalysis,
        results: hydrated,
        activeAiAnswer: null,
      })
    }

    return hydrated
  },

  setCachedAiAnswer: (query, aiAnswer) => {
    const activeTranslators = useSettingsStore.getState().activeTranslators
    const cacheKey = buildSearchCacheKey(query, get().excludedTerms, activeTranslators)
    const existingCache = get().resultCache
    const target = existingCache.find((entry) => entry.normalizedKey === cacheKey)
    if (!target) {
      set({ activeAiAnswer: aiAnswer })
      return
    }
    const updated: CachedSearchEntry = {
      ...target,
      aiAnswer,
      timestamp: Date.now(),
    }
    const nextCache = [
      updated,
      ...existingCache.filter((entry) => entry.normalizedKey !== cacheKey),
    ].slice(0, MAX_SEARCH_CACHE_ITEMS)

    savePersistedSearchData({
      searchHistory: get().searchHistory,
      resultCache: nextCache,
    })

    set({
      activeAiAnswer: aiAnswer,
      resultCache: nextCache,
    })
  },

  removeHistoryItem: (queryToRemove) => {
    const nextHistory = get().searchHistory.filter((item) => item !== queryToRemove)
    savePersistedSearchData({
      searchHistory: nextHistory,
      resultCache: get().resultCache,
    })
    set({ searchHistory: nextHistory })
  },

  clearSearchHistory: () => {
    savePersistedSearchData({
      searchHistory: [],
      resultCache: get().resultCache,
    })
    set({ searchHistory: [] })
  },

  setInspectedVerseKey: (key, tab) =>
    set((state) => ({
      inspectedVerseKey: key,
      inspectorTab: tab ?? (key === null ? 'context' : state.inspectorTab),
    })),

  setInspectorTab: (tab) => set({ inspectorTab: tab }),

  setEngineForTest: (engine) => {
    searchEngine = engine
  },
}))
