import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { getVerseMorphology } from '../../services/corpus-loader'
import { tokenizeTurkish } from '../../services/turkish-normalizer'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { VerseRecord, WordMorphology } from '../../types/quran'

interface WordRootsTabProps {
  verse: VerseRecord
}

export function WordRootsTab({ verse }: WordRootsTabProps) {
  const [words, setWords] = useState<WordMorphology[]>([])
  const [loading, setLoading] = useState(true)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const runSearchImmediate = useSearchStore((s) => s.runSearchImmediate)
  const setActiveView = useSearchStore((s) => s.setActiveView)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    getVerseMorphology(verse.key)
      .then((result) => {
        if (!cancelled) {
          setWords(result)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWords([])
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [verse.key])

  const fallbackTokens = useMemo(() => {
    const text = verse.translations[primaryTranslator] ?? ''
    return tokenizeTurkish(text).slice(0, 12)
  }, [primaryTranslator, verse.translations])

  const handleCrossSearch = (term: string) => {
    setActiveView('search')
    setInspectedVerseKey(null)
    runSearchImmediate(term)
  }

  if (loading) {
    return (
      <div className="space-y-2.5">
        <div className="h-14 animate-pulse rounded-xl bg-[#161B22]" />
        <div className="h-14 animate-pulse rounded-xl bg-[#161B22]" />
        <div className="h-14 animate-pulse rounded-xl bg-[#161B22]" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {verse.rootTags.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-[#94A3B8]">
            Ayet Kök Etiketleri (Çapraz Arama)
          </h4>
          <div className="flex flex-wrap gap-2">
            {verse.rootTags.map((root) => (
              <button
                key={root}
                type="button"
                onClick={() => handleCrossSearch(root)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 font-mono text-xs text-sky-300 transition-colors hover:bg-sky-500/20"
              >
                <Search className="h-3 w-3" />
                {root}
              </button>
            ))}
          </div>
        </div>
      )}

      {words.length > 0 ? (
        <div className="space-y-2.5">
          <h4 className="text-xs font-medium text-[#94A3B8]">
            Kelime Bazlı Morfoloji ve Kökler
          </h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {words.map((word) => (
              <div
                key={word.position}
                className="rounded-xl border border-white/[0.07] bg-[#161B22]/80 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl leading-relaxed text-[#EEF2F6]"
                  >
                    {word.arabic}
                  </span>
                  {word.root && (
                    <button
                      type="button"
                      onClick={() => handleCrossSearch(word.root!)}
                      className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-300 transition-colors hover:bg-sky-500/20"
                    >
                      {word.root}
                    </button>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#8E9FB3]">
                  {word.transliteration}
                </div>
                <div className="mt-1 text-xs font-medium text-[#CBD5E1]">
                  {word.glossTr}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#161B22]/60 p-4">
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Bu ayet için detaylı kelime morfolojisi henüz yerel pakette bulunmuyor.
            Aşağıdaki anahtar kelimelere tıklayarak Kur&apos;an genelinde çapraz arama
            yapabilirsiniz:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {fallbackTokens.map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => handleCrossSearch(token)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#101318] px-2.5 py-1 text-xs text-[#CBD5E1] transition-colors hover:border-emerald-500/30 hover:text-emerald-300"
              >
                <Search className="h-3 w-3 text-[#8E9FB3]" />
                {token}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
