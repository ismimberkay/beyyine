import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, Search } from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'
import { toAsciiTurkish } from '../../services/turkish-normalizer'
import { TranslatorFilterBar } from '../search/TranslatorFilterBar'
import { VerseResultCard } from '../search/VerseResultCard'

const BATCH_SIZE = 30

export function SurahReaderView() {
  const surahs = useSearchStore((s) => s.surahs)
  const verses = useSearchStore((s) => s.verses)

  const [selectedSurahId, setSelectedSurahId] = useState(1)
  const [sortByRevelation, setSortByRevelation] = useState(false)
  const [surahFilter, setSurahFilter] = useState('')
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)
  const [jumpAyah, setJumpAyah] = useState<number>(1)

  const loadMoreRef = useRef<HTMLDivElement>(null)
  const verseRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const orderedSurahs = useMemo(() => {
    const q = toAsciiTurkish(surahFilter.trim())
    const list = [...surahs].sort((a, b) =>
      sortByRevelation ? a.revelationOrder - b.revelationOrder : a.id - b.id,
    )
    if (!q) {
      return list
    }
    return list.filter(
      (s) =>
        toAsciiTurkish(s.nameTr).includes(q) || String(s.id) === q,
    )
  }, [sortByRevelation, surahFilter, surahs])

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.id === selectedSurahId) ?? surahs[0],
    [selectedSurahId, surahs],
  )

  const surahVerses = useMemo(
    () =>
      verses
        .filter((v) => v.surahId === selectedSurahId)
        .sort((a, b) => a.ayahNumber - b.ayahNumber),
    [selectedSurahId, verses],
  )

  useEffect(() => {
    setVisibleCount(BATCH_SIZE)
    setJumpAyah(1)
    window.scrollTo({ top: 0, behavior: 'auto' })
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'auto' })
  }, [selectedSurahId])

  useEffect(() => {
    const target = loadMoreRef.current
    if (!target || visibleCount >= surahVerses.length) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(surahVerses.length, prev + BATCH_SIZE))
        }
      },
      { rootMargin: '200px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [surahVerses.length, visibleCount])

  const handleJumpAyah = (ayahNumber: number) => {
    setJumpAyah(ayahNumber)
    if (ayahNumber > visibleCount) {
      setVisibleCount(Math.min(surahVerses.length, ayahNumber + 5))
    }
    setTimeout(() => {
      const key = `${selectedSurahId}:${ayahNumber}`
      verseRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const displayedVerses = surahVerses.slice(0, visibleCount)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex h-9 flex-1 min-w-[200px] items-center rounded-xl border border-white/[0.07] bg-[#161B22] px-3">
            <Search className="mr-2 h-3.5 w-3.5 text-[#8E9FB3]" />
            <input
              type="text"
              value={surahFilter}
              onChange={(e) => setSurahFilter(e.target.value)}
              placeholder="Sure ara (örn. Bakara, 4)..."
              className="w-full bg-transparent text-base text-[#EEF2F6] placeholder-[#8E9FB3] focus:outline-none sm:text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortByRevelation((prev) => !prev)}
              title="Sure sıralamasını Mushaf ve İniş sırası arasında değiştir"
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-white/[0.07] bg-[#161B22] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-emerald-400" />
              {sortByRevelation ? 'İniş Sırası' : 'Mushaf Sırası'}
            </button>

            {selectedSurah && (
              <select
                value={jumpAyah}
                onChange={(e) => handleJumpAyah(Number(e.target.value))}
                title="Ayete git"
                aria-label="Ayet Seç"
                className="min-h-[32px] rounded-xl border border-white/[0.07] bg-[#161B22] px-2.5 py-1.5 text-base text-[#EEF2F6] sm:text-xs"
              >
                {Array.from({ length: selectedSurah.ayahCount }, (_, idx) => idx + 1).map(
                  (num) => (
                    <option key={num} value={num} className="bg-[#101318]">
                      {num}. Ayet
                    </option>
                  ),
                )}
              </select>
            )}
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {orderedSurahs.map((surah) => {
            const active = surah.id === selectedSurahId
            return (
              <button
                key={surah.id}
                type="button"
                onClick={() => setSelectedSurahId(surah.id)}
                title={
                  sortByRevelation
                    ? `${surah.nameTr} Suresi (Mushaf: ${surah.id}, ${surah.ayahCount} ayet)`
                    : `${surah.nameTr} Suresi (${surah.ayahCount} ayet)`
                }
                className={`min-h-[32px] shrink-0 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-emerald-500/35 bg-emerald-500/15 font-medium text-emerald-300'
                    : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.14] hover:text-[#EEF2F6]'
                }`}
              >
                <span className="font-mono text-[11px] opacity-80">
                  {sortByRevelation ? `${surah.revelationOrder}.` : `${surah.id}.`}
                </span>{' '}
                {surah.nameTr}{' '}
                <span className="text-[11px] text-[#8E9FB3]">
                  ({sortByRevelation ? surah.id : surah.ayahCount})
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-3 border-t border-white/[0.07] pt-3">
          <TranslatorFilterBar />
        </div>
      </div>

      {selectedSurah && (
        <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#101318] px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-[#EEF2F6]">
              {selectedSurah.id}. {selectedSurah.nameTr} Suresi
            </h2>
            <p className="text-xs text-[#8E9FB3]">
              {selectedSurah.ayahCount} Ayet · İniş Sırası: {selectedSurah.revelationOrder}
            </p>
          </div>
          <span className="font-arabic text-2xl text-emerald-300">
            {selectedSurah.nameAr}
          </span>
        </div>
      )}

      <div className="space-y-4">
        {displayedVerses.map((verse) => (
          <div
            key={verse.key}
            ref={(el) => {
              verseRefs.current[verse.key] = el
            }}
          >
            <VerseResultCard
              result={{
                verse,
                surah: selectedSurah!,
                score: 1,
                matchedConcepts: [],
                highlightTerms: [],
                isDirectReference: false,
              }}
            />
          </div>
        ))}
      </div>

      {visibleCount < surahVerses.length && (
        <div ref={loadMoreRef} className="flex justify-center py-4">
          <button
            type="button"
            onClick={() =>
              setVisibleCount((prev) => Math.min(surahVerses.length, prev + BATCH_SIZE))
            }
            className="rounded-xl border border-white/[0.08] bg-[#101318] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:border-white/[0.15] hover:text-[#EEF2F6]"
          >
            Devamını Göster ({visibleCount}/{surahVerses.length})
          </button>
        </div>
      )}
    </div>
  )
}
