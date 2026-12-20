import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Search,
  X,
} from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'
import { parseVerseReference } from '../../services/reference-parser'
import { toAsciiTurkish } from '../../services/turkish-normalizer'
import { TranslatorFilterBar } from '../search/TranslatorFilterBar'
import { VerseResultCard } from '../search/VerseResultCard'

const BATCH_SIZE = 30
const AYAH_PAGE_SIZE = 50

interface PendingJump {
  surahId: number
  ayahNumber: number
  nonce: number
}

export function SurahReaderView() {
  const surahs = useSearchStore((s) => s.surahs)
  const verses = useSearchStore((s) => s.verses)

  const [selectedSurahId, setSelectedSurahId] = useState(1)
  const [sortByRevelation, setSortByRevelation] = useState(false)
  const [surahFilter, setSurahFilter] = useState('')
  const [surahMenuOpen, setSurahMenuOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)
  const [jumpAyah, setJumpAyah] = useState(1)
  const [ayahInput, setAyahInput] = useState('1')
  const [ayahMenuOpen, setAyahMenuOpen] = useState(false)
  const [ayahPageIndex, setAyahPageIndex] = useState(0)
  const [pendingJump, setPendingJump] = useState<PendingJump | null>(null)

  const loadMoreRef = useRef<HTMLDivElement>(null)
  const verseRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const surahPickerRef = useRef<HTMLDivElement>(null)
  const surahTriggerRef = useRef<HTMLButtonElement>(null)
  const surahSearchInputRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const ayahPickerRef = useRef<HTMLDivElement>(null)
  const ayahTriggerRef = useRef<HTMLButtonElement>(null)
  const jumpNonceRef = useRef(0)

  const sortedSurahs = useMemo(
    () =>
      [...surahs].sort((a, b) =>
        sortByRevelation ? a.revelationOrder - b.revelationOrder : a.id - b.id,
      ),
    [sortByRevelation, surahs],
  )

  const parsedRef = useMemo(
    () => parseVerseReference(surahFilter, surahs),
    [surahFilter, surahs],
  )

  const orderedSurahs = useMemo(() => {
    const raw = surahFilter.trim()
    if (!raw) {
      return sortedSurahs
    }
    const q = toAsciiTurkish(raw)
    const isNumeric = /^\d+$/.test(q)
    return sortedSurahs.filter((s) => {
      if (parsedRef && s.id === parsedRef.surahId) {
        return true
      }
      if (toAsciiTurkish(s.nameTr).includes(q)) {
        return true
      }
      if (isNumeric) {
        const primaryNum = String(sortByRevelation ? s.revelationOrder : s.id)
        const secondaryNum = String(sortByRevelation ? s.id : s.revelationOrder)
        return primaryNum === q || primaryNum.startsWith(q) || secondaryNum === q
      }
      return false
    })
  }, [parsedRef, sortByRevelation, sortedSurahs, surahFilter])

  const selectedSurah = useMemo(
    () => surahs.find((s) => s.id === selectedSurahId) ?? surahs[0],
    [selectedSurahId, surahs],
  )

  const currentOrderIndex = useMemo(
    () => sortedSurahs.findIndex((s) => s.id === selectedSurahId),
    [selectedSurahId, sortedSurahs],
  )

  const prevSurah = currentOrderIndex > 0 ? sortedSurahs[currentOrderIndex - 1] : undefined
  const nextSurah =
    currentOrderIndex >= 0 && currentOrderIndex < sortedSurahs.length - 1
      ? sortedSurahs[currentOrderIndex + 1]
      : undefined

  const surahVerses = useMemo(
    () =>
      verses
        .filter((v) => v.surahId === selectedSurahId)
        .sort((a, b) => a.ayahNumber - b.ayahNumber),
    [selectedSurahId, verses],
  )

  const ayahRanges = useMemo(() => {
    const total = selectedSurah?.ayahCount ?? 0
    if (total <= 0) {
      return []
    }
    const ranges: Array<{ start: number; end: number }> = []
    for (let start = 1; start <= total; start += AYAH_PAGE_SIZE) {
      ranges.push({ start, end: Math.min(total, start + AYAH_PAGE_SIZE - 1) })
    }
    return ranges
  }, [selectedSurah?.ayahCount])

  const prevSurahIdRef = useRef(selectedSurahId)

  useEffect(() => {
    if (prevSurahIdRef.current === selectedSurahId) {
      return
    }
    prevSurahIdRef.current = selectedSurahId
    if (!pendingJump || pendingJump.surahId !== selectedSurahId) {
      setVisibleCount(BATCH_SIZE)
      setJumpAyah(1)
      setAyahInput('1')
      setAyahPageIndex(0)
      window.scrollTo({ top: 0, behavior: 'auto' })
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [selectedSurahId, pendingJump])

  useEffect(() => {
    if (!pendingJump) {
      return
    }
    if (pendingJump.surahId !== selectedSurahId) {
      return
    }
    if (visibleCount < pendingJump.ayahNumber) {
      setVisibleCount(Math.min(surahVerses.length, pendingJump.ayahNumber + 5))
      return
    }
    const key = `${pendingJump.surahId}:${pendingJump.ayahNumber}`
    const target = verseRefs.current[key]
    if (!target) {
      return
    }
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
    setPendingJump(null)
  }, [pendingJump, selectedSurahId, surahVerses.length, visibleCount])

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

  useEffect(() => {
    if (!surahMenuOpen) {
      return
    }
    const activeIdx = orderedSurahs.findIndex((s) => s.id === selectedSurahId)
    setHighlightedIndex(activeIdx >= 0 ? activeIdx : 0)
    const rafId = window.requestAnimationFrame(() => {
      surahSearchInputRef.current?.focus()
      optionRefs.current[selectedSurahId]?.scrollIntoView({ block: 'nearest' })
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [surahMenuOpen])

  useEffect(() => {
    if (!surahMenuOpen) {
      return
    }
    const highlighted = orderedSurahs[highlightedIndex]
    if (highlighted) {
      optionRefs.current[highlighted.id]?.scrollIntoView({ block: 'nearest' })
    }
  }, [highlightedIndex, orderedSurahs, surahMenuOpen])

  useEffect(() => {
    if (!surahMenuOpen && !ayahMenuOpen) {
      return
    }
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (surahMenuOpen && surahPickerRef.current && !surahPickerRef.current.contains(target)) {
        setSurahMenuOpen(false)
      }
      if (ayahMenuOpen && ayahPickerRef.current && !ayahPickerRef.current.contains(target)) {
        setAyahMenuOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      if (surahMenuOpen) {
        setSurahMenuOpen(false)
        surahTriggerRef.current?.focus()
      }
      if (ayahMenuOpen) {
        setAyahMenuOpen(false)
        ayahTriggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [surahMenuOpen, ayahMenuOpen])

  const selectSurah = (surahId: number, targetAyah?: number) => {
    setSurahMenuOpen(false)
    setSurahFilter('')
    if (targetAyah && targetAyah >= 1) {
      const surah = surahs.find((s) => s.id === surahId)
      const clamped = surah ? Math.min(surah.ayahCount, targetAyah) : targetAyah
      setSelectedSurahId(surahId)
      setJumpAyah(clamped)
      setAyahInput(String(clamped))
      setAyahPageIndex(Math.floor((clamped - 1) / AYAH_PAGE_SIZE))
      setVisibleCount((prev) =>
        surahId === selectedSurahId
          ? Math.max(prev, clamped + 5)
          : Math.max(BATCH_SIZE, clamped + 5),
      )
      jumpNonceRef.current += 1
      setPendingJump({ surahId, ayahNumber: clamped, nonce: jumpNonceRef.current })
      return
    }
    setPendingJump(null)
    setSelectedSurahId(surahId)
  }

  const handleJumpAyah = (rawAyah: number) => {
    if (!selectedSurah) {
      return
    }
    const clamped = Math.max(1, Math.min(selectedSurah.ayahCount, Math.trunc(rawAyah)))
    setJumpAyah(clamped)
    setAyahInput(String(clamped))
    setAyahPageIndex(Math.floor((clamped - 1) / AYAH_PAGE_SIZE))
    setAyahMenuOpen(false)
    jumpNonceRef.current += 1
    setPendingJump({
      surahId: selectedSurah.id,
      ayahNumber: clamped,
      nonce: jumpNonceRef.current,
    })
  }

  const handleAyahSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = Number.parseInt(ayahInput.trim(), 10)
    if (Number.isNaN(parsed)) {
      setAyahInput(String(jumpAyah))
      return
    }
    handleJumpAyah(parsed)
  }

  const handleSurahSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (orderedSurahs.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % orderedSurahs.length)
      }
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (orderedSurahs.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + orderedSurahs.length) % orderedSurahs.length,
        )
      }
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (parsedRef?.ayahNumber) {
        selectSurah(parsedRef.surahId, parsedRef.ayahNumber)
        return
      }
      const target = orderedSurahs[highlightedIndex] ?? orderedSurahs[0]
      if (target) {
        selectSurah(target.id)
      }
    }
  }

  const parsedRefSurah = parsedRef?.ayahNumber
    ? surahs.find((s) => s.id === parsedRef.surahId)
    : undefined

  const highlightedSurah = orderedSurahs[highlightedIndex]
  const activeDescendantId =
    surahMenuOpen && highlightedSurah ? `surah-option-${highlightedSurah.id}` : undefined

  const activeAyahRange = ayahRanges[ayahPageIndex] ?? ayahRanges[0]
  const displayedVerses = surahVerses.slice(0, visibleCount)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-white/[0.08] bg-[#101318] p-4 shadow-[0_8px_24px_rgba(0,0,0,0.32),0_1px_2px_rgba(0,0,0,0.4)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div ref={surahPickerRef} className="relative flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              disabled={!prevSurah}
              onClick={() => prevSurah && selectSurah(prevSurah.id)}
              aria-label={prevSurah ? `Önceki sure: ${prevSurah.nameTr}` : 'Önceki sure yok'}
              title={prevSurah ? `Önceki: ${prevSurah.nameTr}` : 'İlk sure'}
              className="inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-white/[0.08] bg-[#161B22] text-[#94A3B8] transition-colors hover:border-white/[0.18] hover:bg-[#1C232D] hover:text-[#EEF2F6] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-9 sm:min-w-9"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              ref={surahTriggerRef}
              type="button"
              onClick={() => {
                setAyahMenuOpen(false)
                setSurahMenuOpen((prev) => !prev)
              }}
              aria-haspopup="listbox"
              aria-expanded={surahMenuOpen}
              aria-controls="surah-picker-panel"
              className="flex min-h-11 min-w-0 flex-1 touch-manipulation items-center justify-between gap-2 rounded-xl border border-white/[0.09] bg-[#161B22] px-3 py-1.5 text-left transition-colors hover:border-white/[0.18] hover:bg-[#1C232D] sm:min-h-9 sm:max-w-sm"
            >
              {selectedSurah ? (
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 font-mono text-xs tabular-nums text-emerald-400">
                    {sortByRevelation ? `${selectedSurah.revelationOrder}.` : `${selectedSurah.id}.`}
                  </span>
                  <span className="truncate text-sm font-medium text-[#EEF2F6]">
                    {selectedSurah.nameTr}
                  </span>
                  <span className="hidden shrink-0 text-xs tabular-nums text-[#8E9FB3] sm:inline">
                    {sortByRevelation
                      ? `Mushaf ${selectedSurah.id} · ${selectedSurah.ayahCount} ayet`
                      : `${selectedSurah.ayahCount} ayet`}
                  </span>
                </span>
              ) : (
                <span className="text-sm text-[#8E9FB3]">Sure seç…</span>
              )}
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#8E9FB3] transition-transform duration-150 ${
                  surahMenuOpen ? 'rotate-180 text-emerald-400' : ''
                }`}
              />
            </button>

            <button
              type="button"
              disabled={!nextSurah}
              onClick={() => nextSurah && selectSurah(nextSurah.id)}
              aria-label={nextSurah ? `Sonraki sure: ${nextSurah.nameTr}` : 'Sonraki sure yok'}
              title={nextSurah ? `Sonraki: ${nextSurah.nameTr}` : 'Son sure'}
              className="inline-flex min-h-11 min-w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-white/[0.08] bg-[#161B22] text-[#94A3B8] transition-colors hover:border-white/[0.18] hover:bg-[#1C232D] hover:text-[#EEF2F6] disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-9 sm:min-w-9"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {surahMenuOpen && (
              <div
                id="surah-picker-panel"
                className="absolute left-0 top-full z-40 mt-2 w-[min(calc(100vw-2rem),460px)] rounded-2xl border border-white/[0.12] bg-[#101318] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.6),0_2px_8px_rgba(0,0,0,0.4)]"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex min-h-11 items-center gap-2 rounded-xl border border-white/[0.09] bg-[#161B22] px-3 transition-colors focus-within:border-emerald-500/65 focus-within:ring-1 focus-within:ring-emerald-500/35 sm:min-h-9">
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#8E9FB3]" />
                    <input
                      ref={surahSearchInputRef}
                      type="text"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={surahMenuOpen}
                      aria-controls="surah-listbox"
                      aria-activedescendant={activeDescendantId}
                      value={surahFilter}
                      onChange={(e) => {
                        setSurahFilter(e.target.value)
                        setHighlightedIndex(0)
                      }}
                      onKeyDown={handleSurahSearchKeyDown}
                      aria-label="Sure adı, numara veya Sure:Ayet ara"
                      placeholder="Sure adı, numara veya 2:255…"
                      className="w-full bg-transparent text-base text-[#EEF2F6] placeholder-[#8E9FB3] focus:outline-none sm:text-xs"
                    />
                    {surahFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setSurahFilter('')
                          setHighlightedIndex(0)
                          surahSearchInputRef.current?.focus()
                        }}
                        aria-label="Aramayı temizle"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8E9FB3] transition-colors hover:bg-white/[0.08] hover:text-[#EEF2F6] sm:h-6 sm:w-6"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div
                      role="group"
                      aria-label="Sure sıralaması"
                      className="inline-flex rounded-lg border border-white/[0.08] bg-[#161B22] p-0.5"
                    >
                      <button
                        type="button"
                        aria-pressed={!sortByRevelation}
                        onClick={() => {
                          setSortByRevelation(false)
                          setHighlightedIndex(0)
                        }}
                        className={`min-h-10 touch-manipulation rounded-md px-2.5 text-xs font-medium transition-colors sm:min-h-8 ${
                          !sortByRevelation
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'text-[#94A3B8] hover:text-[#EEF2F6]'
                        }`}
                      >
                        Mushaf Sırası
                      </button>
                      <button
                        type="button"
                        aria-pressed={sortByRevelation}
                        onClick={() => {
                          setSortByRevelation(true)
                          setHighlightedIndex(0)
                        }}
                        className={`min-h-10 touch-manipulation rounded-md px-2.5 text-xs font-medium transition-colors sm:min-h-8 ${
                          sortByRevelation
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'text-[#94A3B8] hover:text-[#EEF2F6]'
                        }`}
                      >
                        İniş Sırası
                      </button>
                    </div>

                    <span className="font-mono text-[11px] tabular-nums text-[#8E9FB3]">
                      {orderedSurahs.length}/114 sure
                    </span>
                  </div>

                  {parsedRef?.ayahNumber && parsedRefSurah && (
                    <button
                      type="button"
                      onClick={() => selectSurah(parsedRef.surahId, parsedRef.ayahNumber)}
                      className="flex min-h-10 w-full touch-manipulation items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-left text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25"
                    >
                      <span className="tabular-nums">
                        {parsedRefSurah.id}. {parsedRefSurah.nameTr}, {parsedRef.ayahNumber}. Ayete git
                      </span>
                      <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    </button>
                  )}
                </div>

                <div
                  id="surah-listbox"
                  role="listbox"
                  aria-label="Sure listesi"
                  className="mt-2.5 max-h-72 overflow-y-auto overscroll-contain pr-1"
                >
                  {orderedSurahs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#161B22]/60 px-4 py-8 text-center">
                      <p className="text-xs font-medium text-[#EEF2F6]">
                        Eşleşen sure bulunamadı
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSurahFilter('')
                          surahSearchInputRef.current?.focus()
                        }}
                        className="mt-2.5 min-h-9 rounded-lg border border-white/[0.1] bg-[#161B22] px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/10"
                      >
                        Filtreyi temizle
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {orderedSurahs.map((surah, idx) => {
                        const active = surah.id === selectedSurahId
                        const highlighted = idx === highlightedIndex
                        return (
                          <button
                            key={surah.id}
                            id={`surah-option-${surah.id}`}
                            ref={(el) => {
                              optionRefs.current[surah.id] = el
                            }}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => selectSurah(surah.id)}
                            className={`flex min-h-10 w-full touch-manipulation items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                              active
                                ? 'border-emerald-500/40 bg-emerald-500/15 font-medium text-emerald-200'
                                : highlighted
                                  ? 'border-white/[0.16] bg-[#1C232D] text-[#EEF2F6]'
                                  : 'border-transparent bg-[#161B22]/70 text-[#94A3B8] hover:border-white/[0.14] hover:bg-[#1C232D] hover:text-[#EEF2F6]'
                            }`}
                          >
                            <span className="flex min-w-0 items-baseline gap-1.5">
                              <span className="w-7 shrink-0 font-mono text-[11px] tabular-nums opacity-80">
                                {sortByRevelation ? `${surah.revelationOrder}.` : `${surah.id}.`}
                              </span>
                              <span className="truncate">{surah.nameTr}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#8E9FB3]">
                              {sortByRevelation ? `M${surah.id} · ${surah.ayahCount}` : `${surah.ayahCount} ayet`}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={sortByRevelation}
              onClick={() => setSortByRevelation((prev) => !prev)}
              title="Sure sıralamasını Mushaf ve İniş sırası arasında değiştir"
              className="inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#161B22] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/[0.18] hover:bg-[#1C232D] hover:text-[#EEF2F6] sm:min-h-9"
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-emerald-400" />
              <span>{sortByRevelation ? 'İniş' : 'Mushaf'}</span>
            </button>

            {selectedSurah && (
              <div ref={ayahPickerRef} className="relative">
                <form
                  onSubmit={handleAyahSubmit}
                  className="flex min-h-11 items-center rounded-xl border border-white/[0.09] bg-[#161B22] pl-2.5 pr-1 transition-colors focus-within:border-emerald-500/65 focus-within:ring-1 focus-within:ring-emerald-500/35 sm:min-h-9"
                >
                  <label
                    htmlFor="ayah-jump-input"
                    className="mr-1.5 text-xs font-medium text-[#8E9FB3]"
                  >
                    Ayet
                  </label>
                  <input
                    id="ayah-jump-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={ayahInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 3)
                      setAyahInput(digits)
                    }}
                    onBlur={() => {
                      if (!ayahInput.trim()) {
                        setAyahInput(String(jumpAyah))
                      }
                    }}
                    aria-label={`Ayet numarası (1 ile ${selectedSurah.ayahCount} arası)`}
                    className="w-10 bg-transparent text-center font-mono text-base tabular-nums text-[#EEF2F6] focus:outline-none sm:text-xs"
                  />
                  <span className="mr-1 font-mono text-xs tabular-nums text-[#8E9FB3]">
                    /{selectedSurah.ayahCount}
                  </span>
                  <button
                    ref={ayahTriggerRef}
                    type="button"
                    onClick={() => {
                      setSurahMenuOpen(false)
                      setAyahMenuOpen((prev) => !prev)
                    }}
                    aria-label="Hızlı ayet seçiciyi aç"
                    aria-expanded={ayahMenuOpen}
                    aria-controls="ayah-picker-panel"
                    className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg text-[#8E9FB3] transition-colors hover:bg-white/[0.08] hover:text-[#EEF2F6] sm:h-7 sm:w-7"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        ayahMenuOpen ? 'rotate-180 text-emerald-400' : ''
                      }`}
                    />
                  </button>
                </form>

                {ayahMenuOpen && (
                  <div
                    id="ayah-picker-panel"
                    className="absolute right-0 top-full z-40 mt-2 w-[min(calc(100vw-2rem),320px)] rounded-2xl border border-white/[0.12] bg-[#101318] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.6),0_2px_8px_rgba(0,0,0,0.4)]"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <span className="text-xs font-medium text-[#EEF2F6]">
                        Ayete Git
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleJumpAyah(1)}
                          className="min-h-10 touch-manipulation rounded-md border border-white/[0.08] bg-[#161B22] px-2.5 text-xs text-[#94A3B8] transition-colors hover:border-white/[0.16] hover:text-[#EEF2F6] sm:min-h-8 sm:text-[11px]"
                        >
                          İlk
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJumpAyah(selectedSurah.ayahCount)}
                          className="min-h-10 touch-manipulation rounded-md border border-white/[0.08] bg-[#161B22] px-2.5 text-xs tabular-nums text-[#94A3B8] transition-colors hover:border-white/[0.16] hover:text-[#EEF2F6] sm:min-h-8 sm:text-[11px]"
                        >
                          Son ({selectedSurah.ayahCount})
                        </button>
                      </div>
                    </div>

                    {ayahRanges.length > 1 && (
                      <div className="mb-2 flex flex-wrap gap-1">
                        {ayahRanges.map((range, idx) => (
                          <button
                            key={range.start}
                            type="button"
                            aria-pressed={idx === ayahPageIndex}
                            onClick={() => setAyahPageIndex(idx)}
                            className={`min-h-10 touch-manipulation rounded-md border px-2.5 font-mono text-xs tabular-nums transition-colors sm:min-h-8 sm:px-2 sm:text-[11px] ${
                              idx === ayahPageIndex
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.16] hover:text-[#EEF2F6]'
                            }`}
                          >
                            {range.start}–{range.end}
                          </button>
                        ))}
                      </div>
                    )}

                    {activeAyahRange && (
                      <div className="grid max-h-56 grid-cols-5 gap-1 overflow-y-auto overscroll-contain pr-0.5">
                        {Array.from(
                          { length: activeAyahRange.end - activeAyahRange.start + 1 },
                          (_, i) => activeAyahRange.start + i,
                        ).map((num) => {
                          const active = num === jumpAyah
                          return (
                            <button
                              key={num}
                              type="button"
                              aria-current={active ? 'true' : undefined}
                              onClick={() => handleJumpAyah(num)}
                              className={`min-h-9 touch-manipulation rounded-lg border font-mono text-xs tabular-nums transition-colors ${
                                active
                                  ? 'border-emerald-500/45 bg-emerald-500/20 font-medium text-emerald-200'
                                  : 'border-white/[0.06] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.18] hover:bg-[#1C232D] hover:text-[#EEF2F6]'
                              }`}
                            >
                              {num}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-3.5 border-t border-white/[0.06] pt-3">
          <TranslatorFilterBar />
        </div>
      </div>

      {selectedSurah && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101318] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-balance text-base font-semibold tabular-nums text-[#EEF2F6]">
              {selectedSurah.id}. {selectedSurah.nameTr} Suresi
            </h2>
            <p className="text-xs tabular-nums text-[#8E9FB3]">
              {selectedSurah.ayahCount} Ayet · İniş Sırası: {selectedSurah.revelationOrder}
            </p>
          </div>
          <span className="shrink-0 font-arabic text-2xl text-emerald-300">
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
            className="min-h-11 touch-manipulation rounded-xl border border-white/[0.08] bg-[#101318] px-4 py-2 text-xs font-medium tabular-nums text-[#94A3B8] transition-colors hover:border-white/[0.16] hover:bg-[#161B22] hover:text-[#EEF2F6] sm:min-h-9"
          >
            Devamını Göster ({visibleCount}/{surahVerses.length})
          </button>
        </div>
      )}
    </div>
  )
}
