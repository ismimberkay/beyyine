import type { SurahMeta, VerseRecord } from './quran'

export interface ConceptMatch {
  id: string
  label: string
  triggerTokens: string[]
  expandedTerms: string[]
  arabicRoots: string[]
}

export interface SearchQueryAnalysis {
  rawQuery: string
  directReference?: {
    surahId: number
    ayahNumber?: number
  }
  activeConcepts: ConceptMatch[]
  normalizedTokens: string[]
  expandedTerms: string[]
  matchedRoots: string[]
  excludedTerms: string[]
}

export interface VerseSearchResult {
  verse: VerseRecord
  surah: SurahMeta
  score: number
  matchedConcepts: string[]
  highlightTerms: string[]
  isDirectReference: boolean
  aiSelected?: boolean
}
