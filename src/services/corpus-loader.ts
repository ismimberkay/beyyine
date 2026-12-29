import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SurahMeta, VerseRecord, WordMorphology } from '../types/quran'

export const CORPUS_DB_NAME = 'beyyine-corpus-db'
const LEGACY_CORPUS_DB_NAME = 'quran-lens-db'
export const CORPUS_DB_VERSION = 1
export const CORPUS_VERSION = '2026.6.0'

export function resolveAssetUrl(
  relativePath: string,
  baseUrl: string = import.meta.env?.BASE_URL ?? './',
): string {
  const cleanBase = (baseUrl || './').replace(/\/+$/, '')
  const cleanPath = relativePath.replace(/^\/+/, '')
  return `${cleanBase}/${cleanPath}`
}

export function sortVersesNumerically(verses: VerseRecord[]): VerseRecord[] {
  return [...verses].sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber)
}

interface MorphologyRecord {
  verseKey: string
  words: WordMorphology[]
}

interface BeyyineCorpusDbSchema extends DBSchema {
  meta: {
    key: string
    value: string | SurahMeta[] | boolean
  }
  verses: {
    key: string
    value: VerseRecord
  }
  morphology: {
    key: string
    value: MorphologyRecord
  }
}

let dbPromise: Promise<IDBPDatabase<BeyyineCorpusDbSchema>> | null = null

function getDb(): Promise<IDBPDatabase<BeyyineCorpusDbSchema>> {
  if (!dbPromise) {
    try {
      if (
        typeof indexedDB !== 'undefined' &&
        typeof indexedDB.deleteDatabase === 'function'
      ) {
        indexedDB.deleteDatabase(LEGACY_CORPUS_DB_NAME)
      }
    } catch {
      void 0
    }
    dbPromise = openDB<BeyyineCorpusDbSchema>(CORPUS_DB_NAME, CORPUS_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta')
        }
        if (!db.objectStoreNames.contains('verses')) {
          db.createObjectStore('verses', { keyPath: 'key' })
        }
        if (!db.objectStoreNames.contains('morphology')) {
          db.createObjectStore('morphology', { keyPath: 'verseKey' })
        }
      },
    }).catch((err) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

export async function loadCorpus(
  onProgress?: (stage: string, percent: number) => void,
): Promise<{ surahs: SurahMeta[]; verses: VerseRecord[] }> {
  onProgress?.('Yerel önbellek kontrol ediliyor...', 5)
  const db = await getDb()

  const cachedVersion = await db.get('meta', 'CORPUS_VERSION')
  if (cachedVersion === CORPUS_VERSION) {
    const [cachedSurahs, cachedVerses] = await Promise.all([
      db.get('meta', 'surahs'),
      db.getAll('verses'),
    ])
    if (
      Array.isArray(cachedSurahs) &&
      cachedSurahs.length === 114 &&
      cachedVerses.length === 6236 &&
      cachedVerses.some((v) => (v.translations.abdulaziz_bayindir ?? '').trim().length > 0) &&
      cachedVerses.some((v) => (v.translations.saban_piris ?? '').trim().length > 0)
    ) {
      onProgress?.('Önbellekten yüklendi', 100)
      return { surahs: cachedSurahs, verses: sortVersesNumerically(cachedVerses) }
    }
  }

  onProgress?.('Sure listesi indiriliyor...', 20)
  const surahsResponse = await fetch(
    `${resolveAssetUrl('data/surahs-meta.json')}?v=${CORPUS_VERSION}`,
    {
      cache: 'no-store',
    },
  )
  if (!surahsResponse.ok) {
    throw new Error(`Sure metaverisi yüklenemedi (${surahsResponse.status})`)
  }
  const surahs = (await surahsResponse.json()) as SurahMeta[]

  onProgress?.('Ayet külliyatı indiriliyor...', 50)
  const versesResponse = await fetch(
    `${resolveAssetUrl('data/quran-corpus.json')}?v=${CORPUS_VERSION}`,
    {
      cache: 'no-store',
    },
  )
  if (!versesResponse.ok) {
    throw new Error(`Ayet külliyatı yüklenemedi (${versesResponse.status})`)
  }
  const verses = sortVersesNumerically((await versesResponse.json()) as VerseRecord[])

  onProgress?.('IndexedDB veritabanına yazılıyor...', 80)
  const tx = db.transaction(['meta', 'verses', 'morphology'], 'readwrite')
  const metaStore = tx.objectStore('meta')
  const versesStore = tx.objectStore('verses')

  await versesStore.clear()
  for (const verse of verses) {
    versesStore.put(verse)
  }
  if (cachedVersion !== CORPUS_VERSION) {
    await tx.objectStore('morphology').clear()
    metaStore.delete('morphologyLoaded')
  }
  metaStore.put(surahs, 'surahs')
  metaStore.put(CORPUS_VERSION, 'CORPUS_VERSION')
  await tx.done

  onProgress?.('Hazır', 100)
  return { surahs, verses }
}

let morphologyLoadPromise: Promise<Record<string, WordMorphology[]>> | null = null

async function loadAllMorphology(
  db: IDBPDatabase<BeyyineCorpusDbSchema>,
): Promise<Record<string, WordMorphology[]>> {
  if (!morphologyLoadPromise) {
    morphologyLoadPromise = (async () => {
      const response = await fetch(
        `${resolveAssetUrl('data/quran-morphology.json')}?v=${CORPUS_VERSION}`,
        {
          cache: 'no-store',
        },
      )
      if (!response.ok) {
        throw new Error(`Morfoloji verisi yüklenemedi (${response.status})`)
      }
      const morphologyMap = (await response.json()) as Record<string, WordMorphology[]>

      const tx = db.transaction(['meta', 'morphology'], 'readwrite')
      const morphologyStore = tx.objectStore('morphology')
      for (const [key, words] of Object.entries(morphologyMap)) {
        morphologyStore.put({ verseKey: key, words })
      }
      tx.objectStore('meta').put(true, 'morphologyLoaded')
      await tx.done

      return morphologyMap
    })().finally(() => {
      morphologyLoadPromise = null
    })
  }
  return morphologyLoadPromise
}

export async function getVerseMorphology(verseKey: string): Promise<WordMorphology[]> {
  const db = await getDb()
  const cached = await db.get('morphology', verseKey)
  if (cached) {
    return cached.words
  }

  const alreadyLoaded = await db.get('meta', 'morphologyLoaded')
  if (alreadyLoaded === true) {
    return []
  }

  const morphologyMap = await loadAllMorphology(db)
  return morphologyMap[verseKey] ?? []
}
