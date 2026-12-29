import MiniSearch from 'minisearch'
import { CONCEPT_THESAURUS } from '../data/concept-thesaurus'
import { TRANSLATORS } from '../data/translators'
import type { SurahMeta, TranslatorId, VerseRecord } from '../types/quran'
import type { ConceptMatch, SearchQueryAnalysis, VerseSearchResult } from '../types/search'
import { parseVerseReference } from './reference-parser'
import {
  foldTurkish,
  hasArabicScript,
  isTurkishStopWord,
  normalizeArabicRoot,
  toAsciiTurkish,
  tokenizeTurkish,
} from './turkish-normalizer'

interface IndexedVerseDoc {
  key: string
  surahName: string
  roots: string
  text_edip_yuksel: string
  text_erhan_aktas: string
  text_yasar_nuri_ozturk: string
  text_abdulaziz_bayindir: string
  text_hubeyb_ondes: string
  text_bayraktar_bayrakli: string
  text_mehmet_okuyan: string
  text_saban_piris: string
}

export interface SearchOptions {
  excludedTerms?: string[]
  activeTranslators?: TranslatorId[]
  limit?: number
}

const ALL_TRANSLATOR_IDS: TranslatorId[] = TRANSLATORS.map((t) => t.id)

function translatorFieldName(id: TranslatorId): keyof IndexedVerseDoc {
  return `text_${id}`
}

export class QuranSearchEngine {
  private readonly surahMap = new Map<number, SurahMeta>()
  private readonly surahs: SurahMeta[]
  private readonly verseMap = new Map<string, VerseRecord>()
  private readonly versesBySurah = new Map<number, VerseRecord[]>()
  private readonly versesByRoot = new Map<string, VerseRecord[]>()
  private readonly versesByCompactRoot = new Map<string, VerseRecord[]>()
  private readonly canonicalRootByCompact = new Map<string, string>()
  private readonly asciiTextByVerse = new Map<string, Record<TranslatorId, string>>()
  private readonly miniSearch: MiniSearch<IndexedVerseDoc>

  constructor(verses: VerseRecord[], surahs: SurahMeta[]) {
    this.surahs = surahs
    for (const surah of surahs) {
      this.surahMap.set(surah.id, surah)
    }

    const docs: IndexedVerseDoc[] = []
    for (const verse of verses) {
      this.verseMap.set(verse.key, verse)

      const list = this.versesBySurah.get(verse.surahId) ?? []
      list.push(verse)
      this.versesBySurah.set(verse.surahId, list)

      for (const root of verse.rootTags) {
        const rootList = this.versesByRoot.get(root) ?? []
        rootList.push(verse)
        this.versesByRoot.set(root, rootList)

        const compact = normalizeArabicRoot(root)
        if (compact) {
          if (!this.canonicalRootByCompact.has(compact)) {
            this.canonicalRootByCompact.set(compact, root)
          }
          const compactList = this.versesByCompactRoot.get(compact) ?? []
          if (!compactList.some((v) => v.key === verse.key)) {
            compactList.push(verse)
            this.versesByCompactRoot.set(compact, compactList)
          }
        }
      }

      const asciiByTranslator = {} as Record<TranslatorId, string>
      for (const id of ALL_TRANSLATOR_IDS) {
        asciiByTranslator[id] = toAsciiTurkish(verse.translations[id] ?? '')
      }
      this.asciiTextByVerse.set(verse.key, asciiByTranslator)

      const surahName = this.surahMap.get(verse.surahId)?.nameTr ?? ''
      docs.push({
        key: verse.key,
        surahName,
        roots: verse.rootTags.join(' '),
        text_edip_yuksel: verse.translations.edip_yuksel ?? '',
        text_erhan_aktas: verse.translations.erhan_aktas ?? '',
        text_yasar_nuri_ozturk: verse.translations.yasar_nuri_ozturk ?? '',
        text_abdulaziz_bayindir: verse.translations.abdulaziz_bayindir ?? '',
        text_hubeyb_ondes: verse.translations.hubeyb_ondes ?? '',
        text_bayraktar_bayrakli: verse.translations.bayraktar_bayrakli ?? '',
        text_mehmet_okuyan: verse.translations.mehmet_okuyan ?? '',
        text_saban_piris: verse.translations.saban_piris ?? '',
      })
    }

    for (const [surahId, list] of this.versesBySurah.entries()) {
      list.sort((a, b) => a.ayahNumber - b.ayahNumber)
      this.versesBySurah.set(surahId, list)
    }

    this.miniSearch = new MiniSearch<IndexedVerseDoc>({
      idField: 'key',
      fields: [
        'surahName',
        'key',
        'roots',
        'text_edip_yuksel',
        'text_erhan_aktas',
        'text_yasar_nuri_ozturk',
        'text_abdulaziz_bayindir',
        'text_hubeyb_ondes',
        'text_bayraktar_bayrakli',
        'text_mehmet_okuyan',
        'text_saban_piris',
      ],
      processTerm: (term) => {
        const normalized = toAsciiTurkish(term).replace(/[^\p{L}\p{N}-]/gu, '')
        return normalized.length >= 2 ? normalized : null
      },
    })

    this.miniSearch.addAll(docs)
  }

  analyzeQuery(rawQuery: string, excludedTerms: string[] = []): SearchQueryAnalysis {
    const directReference = parseVerseReference(rawQuery, this.surahs)
    const excludedSet = new Set(excludedTerms.map((term) => toAsciiTurkish(term)))

    if (hasArabicScript(rawQuery)) {
      const arabicTokens = rawQuery
        .trim()
        .split(/[\s,.;:!?()[\]{}"'’‘/\\]+/u)
        .filter((token) => hasArabicScript(token))
      const matchedRoots = new Set<string>()
      for (const token of arabicTokens) {
        const compact = normalizeArabicRoot(token)
        const canonical = compact ? this.canonicalRootByCompact.get(compact) : undefined
        if (canonical) {
          matchedRoots.add(canonical)
        } else if (token.trim()) {
          matchedRoots.add(token.trim())
        }
      }
      return {
        rawQuery,
        directReference,
        activeConcepts: [],
        normalizedTokens: arabicTokens,
        expandedTerms: [],
        matchedRoots: Array.from(matchedRoots),
        excludedTerms,
      }
    }

    const normalizedTokens = tokenizeTurkish(rawQuery)
    const foldedQuery = foldTurkish(rawQuery)
    const asciiQuery = toAsciiTurkish(rawQuery)
    const rawWords = foldedQuery.split(/[\s,.;:!?()[\]{}"'’‘/\\]+/u).filter(Boolean)
    const asciiWords = rawWords.map((w) => toAsciiTurkish(w))

    const activeConcepts: ConceptMatch[] = []

    for (const concept of CONCEPT_THESAURUS) {
      const matched = concept.triggerTokens.some((trigger) => {
        const asciiTrigger = toAsciiTurkish(trigger)
        if (asciiTrigger.includes(' ')) {
          return asciiQuery.includes(asciiTrigger)
        }
        return (
          asciiWords.some((word) => word === asciiTrigger || word.startsWith(asciiTrigger)) ||
          normalizedTokens.some((token) => toAsciiTurkish(token) === asciiTrigger)
        )
      })
      if (matched) {
        activeConcepts.push(concept)
      }
    }

    const expandedSet = new Set<string>()
    const rootSet = new Set<string>()

    for (const concept of activeConcepts) {
      for (const term of concept.expandedTerms) {
        if (!excludedSet.has(toAsciiTurkish(term))) {
          expandedSet.add(term)
        }
      }
      for (const root of concept.arabicRoots) {
        rootSet.add(root)
      }
    }

    return {
      rawQuery,
      directReference,
      activeConcepts,
      normalizedTokens: normalizedTokens.filter((t) => !excludedSet.has(toAsciiTurkish(t))),
      expandedTerms: Array.from(expandedSet),
      matchedRoots: Array.from(rootSet),
      excludedTerms,
    }
  }

  search(rawQuery: string, options: SearchOptions = {}): {
    analysis: SearchQueryAnalysis
    results: VerseSearchResult[]
  } {
    const excludedTerms = options.excludedTerms ?? []
    const activeTranslators =
      options.activeTranslators && options.activeTranslators.length > 0
        ? options.activeTranslators
        : ALL_TRANSLATOR_IDS
    const limit = options.limit ?? 40

    const analysis = this.analyzeQuery(rawQuery, excludedTerms)
    const trimmed = rawQuery.trim()
    if (!trimmed) {
      return { analysis, results: [] }
    }

    if (analysis.directReference) {
      const { surahId, ayahNumber } = analysis.directReference
      const surah = this.surahMap.get(surahId)
      if (surah) {
        if (ayahNumber !== undefined) {
          const verse = this.verseMap.get(`${surahId}:${ayahNumber}`)
          if (verse) {
            return {
              analysis,
              results: [
                {
                  verse,
                  surah,
                  score: 1000,
                  matchedConcepts: analysis.activeConcepts.map((c) => c.id),
                  highlightTerms: [],
                  isDirectReference: true,
                },
              ],
            }
          }
        } else {
          const surahVerses = this.versesBySurah.get(surahId) ?? []
          return {
            analysis,
            results: surahVerses.slice(0, limit).map((verse, idx) => ({
              verse,
              surah,
              score: 1000 - idx,
              matchedConcepts: [],
              highlightTerms: [],
              isDirectReference: true,
            })),
          }
        }
      }
    }

    if (hasArabicScript(trimmed)) {
      const arabicTokens = trimmed
        .split(/[\s,.;:!?()[\]{}"'’‘/\\]+/u)
        .filter((token) => hasArabicScript(token))
      const matchedVerseScores = new Map<string, { verse: VerseRecord; score: number }>()

      for (const token of arabicTokens) {
        const cleanToken = token.trim()
        const compactToken = normalizeArabicRoot(cleanToken)
        const exactMatches = this.versesByRoot.get(cleanToken) ?? []
        const compactMatches = compactToken
          ? this.versesByCompactRoot.get(compactToken) ?? []
          : []

        for (const verse of exactMatches) {
          const prev = matchedVerseScores.get(verse.key)
          matchedVerseScores.set(verse.key, {
            verse,
            score: (prev?.score ?? 0) + 600,
          })
        }

        for (const verse of compactMatches) {
          const prev = matchedVerseScores.get(verse.key)
          if (!prev) {
            matchedVerseScores.set(verse.key, {
              verse,
              score: 500,
            })
          }
        }
      }

      const rootResults: VerseSearchResult[] = []
      for (const { verse, score } of matchedVerseScores.values()) {
        const surah = this.surahMap.get(verse.surahId)
        if (!surah) {
          continue
        }
        rootResults.push({
          verse,
          surah,
          score,
          matchedConcepts: [],
          highlightTerms: [],
          isDirectReference: false,
        })
      }

      rootResults.sort(
        (a, b) =>
          b.score - a.score ||
          a.verse.surahId - b.verse.surahId ||
          a.verse.ayahNumber - b.verse.ayahNumber,
      )

      const rootLimit = options.limit ?? Math.max(limit, rootResults.length)
      return {
        analysis,
        results: rootResults.slice(0, rootLimit),
      }
    }

    const searchTerms = Array.from(
      new Set([...analysis.normalizedTokens, ...analysis.expandedTerms]),
    )
    if (searchTerms.length === 0 && analysis.matchedRoots.length === 0) {
      return { analysis, results: [] }
    }

    const queryTokensForMiniSearch = Array.from(
      new Set(
        searchTerms
          .flatMap((term) => term.split(/\s+/))
          .filter((token) => token.length >= 2 && !isTurkishStopWord(token)),
      ),
    )

    const activeFields = [
      'surahName',
      'key',
      'roots',
      ...activeTranslators.map((id) => translatorFieldName(id)),
    ]

    const candidateScores = new Map<string, number>()

    if (queryTokensForMiniSearch.length > 0) {
      const miniResults = this.miniSearch.search(queryTokensForMiniSearch.join(' '), {
        fields: activeFields,
        combineWith: 'OR',
        prefix: true,
        fuzzy: queryTokensForMiniSearch.length <= 3 ? 0.12 : false,
      })
      const maxHits = Math.min(miniResults.length, 300)
      for (let i = 0; i < maxHits; i += 1) {
        const hit = miniResults[i]
        candidateScores.set(String(hit.id), hit.score)
      }
    }

    for (const root of analysis.matchedRoots) {
      const rootVerses = this.versesByRoot.get(root) ?? []
      for (const verse of rootVerses) {
        const prev = candidateScores.get(verse.key) ?? 0
        candidateScores.set(verse.key, prev + 8)
      }
    }

    const excludedSet = new Set(excludedTerms.map((term) => toAsciiTurkish(term)))
    const preparedConcepts = analysis.activeConcepts.map((concept) => ({
      id: concept.id,
      roots: concept.arabicRoots,
      terms: [...concept.expandedTerms, ...concept.triggerTokens]
        .map((t) => toAsciiTurkish(t))
        .filter((ascii) => !excludedSet.has(ascii)),
    }))
    const preparedSearchTerms = searchTerms.map((term) => ({
      raw: term,
      ascii: toAsciiTurkish(term),
    }))

    const results: VerseSearchResult[] = []

    for (const [key, baseScore] of candidateScores.entries()) {
      const verse = this.verseMap.get(key)
      if (!verse) {
        continue
      }
      const surah = this.surahMap.get(verse.surahId)
      if (!surah) {
        continue
      }

      const asciiMap = this.asciiTextByVerse.get(key)
      const combinedText = asciiMap
        ? activeTranslators.map((id) => asciiMap[id]).join(' ')
        : ''

      const matchedConcepts: string[] = []
      for (const concept of preparedConcepts) {
        const termHit = concept.terms.some((ascii) => combinedText.includes(ascii))
        const rootHit = concept.roots.some((root) => verse.rootTags.includes(root))
        if (termHit || rootHit) {
          matchedConcepts.push(concept.id)
        }
      }

      let finalScore = baseScore
      for (const root of analysis.matchedRoots) {
        if (verse.rootTags.includes(root)) {
          finalScore += 12
        }
      }

      if (analysis.activeConcepts.length >= 2 && matchedConcepts.length >= 2) {
        finalScore *= Math.pow(3.5, matchedConcepts.length - 1)
      }

      const highlightTerms = preparedSearchTerms
        .filter((item) => combinedText.includes(item.ascii))
        .map((item) => item.raw)

      results.push({
        verse,
        surah,
        score: finalScore,
        matchedConcepts,
        highlightTerms,
        isDirectReference: false,
      })
    }

    results.sort((a, b) => b.score - a.score)
    return {
      analysis,
      results: results.slice(0, limit),
    }
  }
}
