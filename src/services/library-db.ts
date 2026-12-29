import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { TRANSLATORS } from '../data/translators'
import type { Category, SavedVerseEntry } from '../types/library'
import type { SurahMeta, TranslatorId, VerseRecord } from '../types/quran'

export const LIBRARY_DB_NAME = 'beyyine-library-db'
export const LIBRARY_DB_VERSION = 1

const DEFAULT_CATEGORIES: Array<{ id: string; name: string; color: string }> = [
  { id: 'cat_ibadet', name: 'İbadet & Uygulama', color: '#10B981' },
  { id: 'cat_ahlak', name: 'Ahlak & İlkeler', color: '#38BDF8' },
  { id: 'cat_merak', name: 'Merak Ettiklerim', color: '#F59E0B' },
]

interface LibraryDbSchema extends DBSchema {
  categories: {
    key: string
    value: Category
  }
  saved_verses: {
    key: string
    value: SavedVerseEntry
  }
}

let libraryDbPromise: Promise<IDBPDatabase<LibraryDbSchema>> | null = null

function getLibraryDb(): Promise<IDBPDatabase<LibraryDbSchema>> {
  if (!libraryDbPromise) {
    libraryDbPromise = openDB<LibraryDbSchema>(LIBRARY_DB_NAME, LIBRARY_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('categories')) {
          db.createObjectStore('categories', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('saved_verses')) {
          db.createObjectStore('saved_verses', { keyPath: 'verseKey' })
        }
      },
    }).catch((err) => {
      libraryDbPromise = null
      throw err
    })
  }
  return libraryDbPromise
}

export async function getAllCategories(): Promise<Category[]> {
  const db = await getLibraryDb()
  const existing = await db.getAll('categories')
  if (existing.length > 0) {
    return existing.sort((a, b) => a.createdAt - b.createdAt)
  }

  const now = Date.now()
  const seeded: Category[] = DEFAULT_CATEGORIES.map((item, idx) => ({
    id: item.id,
    name: item.name,
    color: item.color,
    createdAt: now + idx,
  }))

  const tx = db.transaction('categories', 'readwrite')
  for (const cat of seeded) {
    tx.store.put(cat)
  }
  await tx.done

  return seeded
}

export async function createCategory(name: string, color: string): Promise<Category> {
  const db = await getLibraryDb()
  const category: Category = {
    id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: name.trim(),
    color,
    createdAt: Date.now(),
  }
  await db.put('categories', category)
  return category
}

export async function renameCategory(
  id: string,
  name: string,
  color: string,
): Promise<Category | null> {
  const db = await getLibraryDb()
  const existing = await db.get('categories', id)
  if (!existing) {
    return null
  }
  const updated: Category = {
    ...existing,
    name: name.trim(),
    color,
  }
  await db.put('categories', updated)
  return updated
}

export async function deleteCategory(id: string): Promise<void> {
  const db = await getLibraryDb()
  const tx = db.transaction(['categories', 'saved_verses'], 'readwrite')
  await tx.objectStore('categories').delete(id)
  const savedStore = tx.objectStore('saved_verses')
  const allSaved = await savedStore.getAll()
  for (const entry of allSaved) {
    if (entry.categoryIds.includes(id)) {
      savedStore.put({
        ...entry,
        categoryIds: entry.categoryIds.filter((cId) => cId !== id),
        updatedAt: Date.now(),
      })
    }
  }
  await tx.done
}

export async function getAllSavedVerses(): Promise<SavedVerseEntry[]> {
  const db = await getLibraryDb()
  const entries = await db.getAll('saved_verses')
  return entries.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function upsertSavedVerse(entry: SavedVerseEntry): Promise<SavedVerseEntry> {
  const db = await getLibraryDb()
  await db.put('saved_verses', entry)
  return entry
}

export async function removeSavedVerse(verseKey: string): Promise<void> {
  const db = await getLibraryDb()
  await db.delete('saved_verses', verseKey)
}

interface ExportPayload {
  version: number
  exportedAt: string
  categories: Category[]
  savedVerses: SavedVerseEntry[]
}

export async function exportLibraryJson(): Promise<string> {
  const [categories, savedVerses] = await Promise.all([
    getAllCategories(),
    getAllSavedVerses(),
  ])
  const payload: ExportPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    categories,
    savedVerses,
  }
  return JSON.stringify(payload, null, 2)
}

function isValidCategory(value: unknown): value is Category {
  if (!value || typeof value !== 'object') {
    return false
  }
  const obj = value as Record<string, unknown>
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.color === 'string' &&
    typeof obj.createdAt === 'number'
  )
}

const AVAILABLE_IMPORT_TRANSLATORS = new Set<TranslatorId>(
  TRANSLATORS.map((t) => t.id),
)

function sanitizeTranslator(value: unknown): TranslatorId {
  if (typeof value === 'string' && AVAILABLE_IMPORT_TRANSLATORS.has(value as TranslatorId)) {
    return value as TranslatorId
  }
  return 'mehmet_okuyan'
}

function normalizeImportedSavedVerse(value: unknown): SavedVerseEntry | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const obj = value as Record<string, unknown>
  if (
    typeof obj.verseKey !== 'string' ||
    !Array.isArray(obj.categoryIds) ||
    !obj.categoryIds.every((id) => typeof id === 'string') ||
    typeof obj.note !== 'string' ||
    typeof obj.createdAt !== 'number' ||
    typeof obj.updatedAt !== 'number'
  ) {
    return null
  }
  return {
    verseKey: obj.verseKey,
    categoryIds: obj.categoryIds,
    note: obj.note,
    preferredTranslator: sanitizeTranslator(obj.preferredTranslator),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  }
}

export async function importLibraryJson(
  rawJson: string,
): Promise<{ categories: number; verses: number }> {
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>
  } catch {
    throw new Error(
      'Geçersiz JSON dosyası. Lütfen Beyyine tarafından dışa aktarılan geçerli bir yedek dosyası seçin.',
    )
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      'Geçersiz JSON dosyası. Lütfen Beyyine tarafından dışa aktarılan geçerli bir yedek dosyası seçin.',
    )
  }

  const rawCategories = Array.isArray(parsed.categories) ? parsed.categories : []
  const rawVerses = Array.isArray(parsed.savedVerses) ? parsed.savedVerses : []

  const validCategories = rawCategories.filter(isValidCategory)
  const validVerses = rawVerses
    .map(normalizeImportedSavedVerse)
    .filter((entry): entry is SavedVerseEntry => entry !== null)

  if (validCategories.length === 0 && validVerses.length === 0) {
    throw new Error('Yedek dosyasında geçerli kategori veya ayet bulunamadı')
  }

  const db = await getLibraryDb()
  const tx = db.transaction(['categories', 'saved_verses'], 'readwrite')
  const catStore = tx.objectStore('categories')
  const verseStore = tx.objectStore('saved_verses')

  for (const cat of validCategories) {
    catStore.put(cat)
  }
  for (const verse of validVerses) {
    verseStore.put(verse)
  }
  await tx.done

  return {
    categories: validCategories.length,
    verses: validVerses.length,
  }
}

export async function exportLibraryMarkdown(
  versesMap: Map<string, VerseRecord>,
  surahsMap: Map<number, SurahMeta>,
): Promise<string> {
  const [categories, savedVerses] = await Promise.all([
    getAllCategories(),
    getAllSavedVerses(),
  ])

  const translatorMap = new Map<TranslatorId, string>(
    TRANSLATORS.map((t) => [t.id, t.name]),
  )

  const lines: string[] = [
    '# Beyyine — Kişisel Ayet Kütüphanesi',
    '',
    `Dışa Aktarma Tarihi: ${new Date().toLocaleDateString('tr-TR')}`,
    '',
  ]

  const formatEntry = (entry: SavedVerseEntry) => {
    const verse = versesMap.get(entry.verseKey)
    const surah = verse ? surahsMap.get(verse.surahId) : undefined
    const header = surah
      ? `### ${surah.nameTr} Suresi (${entry.verseKey})`
      : `### Ayet ${entry.verseKey}`

    lines.push(header)
    if (verse) {
      lines.push('')
      lines.push(`> ${verse.arabicText}`)
      lines.push('')
      const translatorName =
        translatorMap.get(entry.preferredTranslator) ?? entry.preferredTranslator
      const translationText = verse.translations[entry.preferredTranslator] ?? ''
      lines.push(`**${translatorName}:** ${translationText}`)
    }
    if (entry.note.trim()) {
      lines.push('')
      lines.push(`**Notum:** ${entry.note.trim()}`)
    }
    lines.push('')
  }

  for (const category of categories) {
    const matching = savedVerses.filter((v) => v.categoryIds.includes(category.id))
    if (matching.length === 0) {
      continue
    }
    lines.push(`## ${category.name}`)
    lines.push('')
    for (const entry of matching) {
      formatEntry(entry)
    }
  }

  const uncategorized = savedVerses.filter((v) => v.categoryIds.length === 0)
  if (uncategorized.length > 0) {
    lines.push('## Kategorisiz')
    lines.push('')
    for (const entry of uncategorized) {
      formatEntry(entry)
    }
  }

  return lines.join('\n')
}
