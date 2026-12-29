import { useMemo } from 'react'
import { TRANSLATORS } from '../../data/translators'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { SurahMeta, VerseRecord } from '../../types/quran'

const TRANSLATOR_META_MAP = new Map(TRANSLATORS.map((t) => [t.id, t]))

interface ContextPassageTabProps {
  verse: VerseRecord
  surah: SurahMeta
}

export function ContextPassageTab({ verse, surah }: ContextPassageTabProps) {
  const verses = useSearchStore((s) => s.verses)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const primaryMeta = TRANSLATOR_META_MAP.get(primaryTranslator)
  const showArabic = useSettingsStore((s) => s.showArabic)

  const passageVerses = useMemo(() => {
    const startAyah = Math.max(1, verse.ayahNumber - 3)
    const endAyah = Math.min(surah.ayahCount, verse.ayahNumber + 3)
    return verses.filter(
      (v) =>
        v.surahId === verse.surahId &&
        v.ayahNumber >= startAyah &&
        v.ayahNumber <= endAyah,
    )
  }, [surah.ayahCount, verse.ayahNumber, verse.surahId, verses])

  return (
    <div className="space-y-3">
      <p className="text-xs text-[#94A3B8]">
        {surah.nameTr} Suresi, {Math.max(1, verse.ayahNumber - 3)}–
        {Math.min(surah.ayahCount, verse.ayahNumber + 3)}. ayetler arası bağlam
        akışı:
      </p>

      <div className="space-y-2.5">
        {passageVerses.map((item) => {
          const isTarget = item.key === verse.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setInspectedVerseKey(item.key)}
              className={`w-full rounded-xl border p-3.5 text-left transition-all duration-150 ${
                isTarget
                  ? 'border-emerald-500/50 bg-emerald-500/[0.08] shadow-[0_0_20px_-8px_rgba(16,185,129,0.35)]'
                  : 'border-white/[0.07] bg-[#161B22]/60 hover:border-white/[0.14] hover:bg-[#161B22]'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                    isTarget
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/[0.05] text-[#94A3B8]'
                  }`}
                >
                  {item.key}
                </span>
                {isTarget && (
                  <span className="text-[11px] font-medium text-emerald-400">
                    İncelenen Ayet
                  </span>
                )}
              </div>

              {showArabic && (
                <p
                  dir="rtl"
                  lang="ar"
                  className="mb-2 text-right font-arabic text-xl leading-[1.95] text-[#EEF2F6]"
                >
                  {item.arabicText}
                </p>
              )}

              <p
                className={`text-xs leading-relaxed ${
                  isTarget ? 'text-[#EEF2F6]' : 'text-[#CBD5E1]'
                }`}
              >
                {item.translations[primaryTranslator]}
              </p>
              {isTarget && primaryMeta?.source && (
                <p className="mt-1.5 text-[10px] text-[#8E9FB3]">
                  {primaryMeta.source}
                </p>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
