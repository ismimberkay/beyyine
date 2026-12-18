import type { TranslatorId } from './quran'

export interface Category {
  id: string
  name: string
  color: string
  createdAt: number
}

export interface SavedVerseEntry {
  verseKey: string
  categoryIds: string[]
  note: string
  preferredTranslator: TranslatorId
  createdAt: number
  updatedAt: number
}
