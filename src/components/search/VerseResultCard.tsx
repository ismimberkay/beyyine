import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bookmark, Check, ChevronDown, ChevronUp, Copy, Microscope } from 'lucide-react'
import { CONCEPT_THESAURUS } from '../../data/concept-thesaurus'
import { TRANSLATORS } from '../../data/translators'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore, type ArabicFontSize } from '../../store/useSettingsStore'
import type { VerseSearchResult } from '../../types/search'
import { BookmarkPopover } from '../library/BookmarkPopover'

interface VerseResultCardProps {
  result: VerseSearchResult
}

const ARABIC_SIZE_CLASS: Record<ArabicFontSize, string> = {
  sm: 'text-xl sm:text-2xl',
  md: 'text-2xl sm:text-[28px]',
  lg: 'text-3xl sm:text-[34px]',
}

const CONCEPT_LABEL_MAP = new Map(CONCEPT_THESAURUS.map((c) => [c.id, c.label]))
const TRANSLATOR_META_MAP = new Map(TRANSLATORS.map((t) => [t.id, t]))

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function toTurkishRegexPattern(term: string): string {
  return Array.from(escapeRegExp(term))
    .map((ch) => {
      if (ch === 'İ' || ch === 'I') {
        return '[iıîIİÎ]'
      }
      switch (ch.toLowerCase()) {
        case 'a':
        case 'â':
          return '[aâAÂ]'
        case 'i':
        case 'ı':
        case 'î':
          return '[iıîIİÎ]'
        case 'u':
        case 'ü':
        case 'û':
          return '[uüûUÜÛ]'
        case 'o':
        case 'ö':
          return '[oöOÖ]'
        case 's':
        case 'ş':
          return '[sşSŞ]'
        case 'g':
        case 'ğ':
          return '[gğGĞ]'
        case 'c':
        case 'ç':
          return '[cçCÇ]'
        default:
          return ch
      }
    })
    .join('')
}

function renderHighlightedText(text: string, terms: string[]): ReactNode {
  const validTerms = terms
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length)

  if (validTerms.length === 0 || !text) {
    return text
  }

  const pattern = validTerms.map(toTurkishRegexPattern).join('|')
  const regex = new RegExp(`(${pattern})`, 'giu')
  const parts = text.split(regex)

  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return (
        <mark
          key={`${index}-${part}`}
          className="rounded-[3px] bg-emerald-500/15 px-0 text-emerald-200"
        >
          {part}
        </mark>
      )
    }
    return part
  })
}

export function VerseResultCard({ result }: VerseResultCardProps) {
  const { verse, surah, matchedConcepts, highlightTerms } = result
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const activeTranslators = useSettingsStore((s) => s.activeTranslators)
  const showArabic = useSettingsStore((s) => s.showArabic)
  const arabicFontSize = useSettingsStore((s) => s.arabicFontSize)
  const expandAllByDefault = useSettingsStore((s) => s.expandAllTranslationsByDefault)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)

  const categories = useLibraryStore((s) => s.categories)
  const savedEntry = useLibraryStore((s) => s.savedMap[verse.key])
  const toggleVerseBookmark = useLibraryStore((s) => s.toggleVerseBookmark)

  const [expanded, setExpanded] = useState(expandAllByDefault)
  useEffect(() => {
    setExpanded(expandAllByDefault)
  }, [expandAllByDefault])
  const [copied, setCopied] = useState(false)
  const [popoverOpen, setPopoverOpen] = useState(false)
  const bookmarkButtonRef = useRef<HTMLButtonElement>(null)

  const populatedActiveTranslators = activeTranslators.filter(
    (id) => (verse.translations[id] ?? '').trim().length > 0,
  )

  const spotlightTranslator = populatedActiveTranslators.includes(primaryTranslator)
    ? primaryTranslator
    : populatedActiveTranslators[0] ?? 'mehmet_okuyan'

  const spotlightMeta = TRANSLATOR_META_MAP.get(spotlightTranslator)
  const spotlightText = (verse.translations[spotlightTranslator] ?? '').trim()
  const otherTranslators = TRANSLATORS.filter(
    (t) =>
      populatedActiveTranslators.includes(t.id) &&
      t.id !== spotlightTranslator &&
      (verse.translations[t.id] ?? '').trim().length > 0,
  )

  const assignedCategories = savedEntry
    ? categories.filter((c) => savedEntry.categoryIds.includes(c.id))
    : []

  const handleCopy = async () => {
    const lines = [`${surah.nameTr} ${verse.key}`]
    if (showArabic) {
      lines.push(verse.arabicText)
    }
    for (const id of activeTranslators) {
      const meta = TRANSLATOR_META_MAP.get(id)
      const text = verse.translations[id]
      if (meta && text) {
        lines.push(`${meta.name}: ${text}`)
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      return
    }
  }

  const handleBookmarkClick = async () => {
    if (!savedEntry) {
      await toggleVerseBookmark(verse.key, primaryTranslator)
    }
    setPopoverOpen((prev) => !prev)
  }

  return (
    <article className="rounded-2xl border border-white/[0.07] bg-[#101318] p-5 transition-colors duration-150 hover:border-white/[0.12] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
            {verse.key}
          </span>
          <span className="text-sm font-medium text-[#EEF2F6]">
            {surah.nameTr} Suresi
          </span>
          <span className="text-xs text-[#8E9FB3]">· {verse.ayahNumber}. Ayet</span>

          {result.aiSelected && (
            <span
              title="Bu ayet yapay zeka tarafından seçildi ve yerel külliyattan doğrulandı"
              className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300"
            >
              AI Seçimi
            </span>
          )}

          {assignedCategories.length > 0 && (
            <div className="flex items-center gap-1">
              {assignedCategories.map((cat) => (
                <span
                  key={cat.id}
                  title={cat.name}
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
              ))}
            </div>
          )}

          {matchedConcepts.map((conceptId) => (
            <span
              key={conceptId}
              className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
            >
              {CONCEPT_LABEL_MAP.get(conceptId) ?? conceptId}
            </span>
          ))}
        </div>

        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            title="Ayeti ve aktif mealleri kopyala"
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              copied
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.14] hover:text-[#EEF2F6]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Kopyala</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setInspectedVerseKey(verse.key, 'context')}
            title="Pasaj bağlamı ve kök analizi"
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-sky-500/30 hover:text-sky-300"
          >
            <Microscope className="h-3.5 w-3.5" />
            <span>Bağlam &amp; Kökler</span>
          </button>

          <button
            ref={bookmarkButtonRef}
            type="button"
            onClick={() => void handleBookmarkClick()}
            title={savedEntry ? 'Kayıtlı ayet kategorilerini düzenle' : 'Ayeti kütüphaneye kaydet'}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              savedEntry
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.14] hover:text-[#EEF2F6]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${savedEntry ? 'fill-current' : ''}`} />
            <span>{savedEntry ? 'Kaydedildi' : 'Kaydet'}</span>
          </button>

          {popoverOpen && (
            <BookmarkPopover
              verseKey={verse.key}
              anchorRef={bookmarkButtonRef}
              onClose={() => setPopoverOpen(false)}
            />
          )}
        </div>
      </div>

      {showArabic && (
        <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#0C0F14] px-4 py-3.5">
          <p
            dir="rtl"
            lang="ar"
            className={`text-right font-arabic leading-[2.1] text-[#EEF2F6] ${ARABIC_SIZE_CLASS[arabicFontSize]}`}
          >
            {verse.arabicText}
          </p>
        </div>
      )}

      {spotlightText && (
        <div className="mt-4 rounded-xl border border-white/[0.07] border-l-2 border-l-emerald-500 bg-[#161B22]/80 p-4">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#EEF2F6]">
              {spotlightMeta?.name ?? spotlightTranslator}
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              Birincil
            </span>
            {spotlightMeta?.source && (
              <span className="text-[10px] text-[#8E9FB3]">
                {spotlightMeta.source}
              </span>
            )}
          </div>
          <p className="text-sm leading-relaxed text-[#EEF2F6]">
            {renderHighlightedText(spotlightText, highlightTerms)}
          </p>
        </div>
      )}

      {otherTranslators.length > 0 && (
        <div className="mt-4">
          {!expandAllByDefault && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#EEF2F6]"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>Karşılaştırmayı gizle</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Diğer {otherTranslators.length} meali karşılaştır</span>
                </>
              )}
            </button>
          )}

          {(expandAllByDefault || expanded) && (
            <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#0D1015]">
              {otherTranslators.map((translator) => (
                <div
                  key={translator.id}
                  className="grid gap-1.5 px-4 py-3 sm:grid-cols-[140px_1fr] sm:gap-4"
                >
                  <div className="text-xs font-medium text-[#8E9FB3]">
                    <div>{translator.name}</div>
                    {translator.source && (
                      <div className="mt-0.5 text-[10px] font-normal leading-snug text-[#64748B]">
                        {translator.source}
                      </div>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">
                    {renderHighlightedText(
                      verse.translations[translator.id] ?? '',
                      highlightTerms,
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  )
}
