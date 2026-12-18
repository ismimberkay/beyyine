import type { SurahMeta } from '../types/quran'
import { toAsciiTurkish } from './turkish-normalizer'

export interface ParsedVerseReference {
  surahId: number
  ayahNumber?: number
}

function normalizeSurahName(value: string): string {
  return toAsciiTurkish(value)
    .replace(/[-'’`\s]+/g, '')
    .replace(/suresi$|sure$/g, '')
}

export function parseVerseReference(
  query: string,
  surahs: SurahMeta[],
): ParsedVerseReference | undefined {
  const trimmed = query.trim()
  if (!trimmed) {
    return undefined
  }

  const numericPair = trimmed.match(/^(\d{1,3})\s*[:/\s]\s*(\d{1,3})$/)
  if (numericPair) {
    const surahId = Number(numericPair[1])
    const ayahNumber = Number(numericPair[2])
    const surah = surahs.find((item) => item.id === surahId)
    if (surah && ayahNumber >= 1 && ayahNumber <= surah.ayahCount) {
      return { surahId, ayahNumber }
    }
    return undefined
  }

  const singleNumber = trimmed.match(/^(\d{1,3})$/)
  if (singleNumber) {
    const surahId = Number(singleNumber[1])
    const surah = surahs.find((item) => item.id === surahId)
    if (surah) {
      return { surahId }
    }
    return undefined
  }

  const nameAndVerse = trimmed.match(/^([^\d]+?)\s+(?:\d{1,3}\s*[:/]\s*)?(\d{1,3})$/)
  if (nameAndVerse) {
    const targetName = normalizeSurahName(nameAndVerse[1])
    const ayahNumber = Number(nameAndVerse[2])
    if (targetName.length >= 2) {
      const surah = surahs.find((item) => normalizeSurahName(item.nameTr) === targetName)
      if (surah && ayahNumber >= 1 && ayahNumber <= surah.ayahCount) {
        return { surahId: surah.id, ayahNumber }
      }
    }
  }

  const pureName = normalizeSurahName(trimmed)
  if (pureName.length >= 3) {
    const surah = surahs.find((item) => normalizeSurahName(item.nameTr) === pureName)
    if (surah) {
      return { surahId: surah.id }
    }
  }

  return undefined
}
