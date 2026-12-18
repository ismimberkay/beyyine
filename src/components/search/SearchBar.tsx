import { useEffect, useRef, useState } from 'react'
import { Clock, Search, Sparkles, X } from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'
import { toAsciiTurkish } from '../../services/turkish-normalizer'

export function SearchBar() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const activeView = useSearchStore((s) => s.activeView)
  const query = useSearchStore((s) => s.query)
  const results = useSearchStore((s) => s.results)
  const analysis = useSearchStore((s) => s.analysis)
  const searchHistory = useSearchStore((s) => s.searchHistory)
  const resultCache = useSearchStore((s) => s.resultCache)
  const setQuery = useSearchStore((s) => s.setQuery)
  const runSearchImmediate = useSearchStore((s) => s.runSearchImmediate)
  const clearSearch = useSearchStore((s) => s.clearSearch)
  const removeHistoryItem = useSearchStore((s) => s.removeHistoryItem)
  const clearSearchHistory = useSearchStore((s) => s.clearSearchHistory)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        return
      }

      if (event.key === '/' && !isEditable) {
        event.preventDefault()
        event.stopPropagation()
        requestAnimationFrame(() => {
          inputRef.current?.focus()
        })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const hasQuery = query.trim().length > 0
  const showHistoryDropdown =
    focused && !hasQuery && activeView !== 'search' && searchHistory.length > 0

  return (
    <div className="relative">
      <div className="relative flex h-13 items-center rounded-2xl border border-white/[0.08] bg-[#101318] px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all duration-150 focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15">
        <Search className="mr-3 h-4 w-4 shrink-0 text-[#8E9FB3]" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Merak ettiğin soruyu, kavramı veya Sure:Ayet (örn. alkol abdesti bozar mı, 4:43) yaz..."
          className="h-full w-full border-0 bg-transparent text-base text-[#EEF2F6] placeholder-[#8E9FB3] outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:[box-shadow:none] sm:text-sm"
        />

        <div className="ml-2 flex shrink-0 items-center gap-2">
          {hasQuery && analysis && (
            <span className="rounded-md border border-white/[0.07] bg-[#161B22] px-2 py-0.5 font-mono text-[11px] text-[#94A3B8]">
              {results.length} sonuç
            </span>
          )}
          {hasQuery ? (
            <button
              type="button"
              onClick={clearSearch}
              title="Aramayı temizle"
              aria-label="Aramayı temizle"
              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#161B22] hover:text-[#EEF2F6]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden rounded border border-white/[0.07] bg-[#161B22] px-1.5 py-0.5 font-mono text-[11px] text-[#8E9FB3] sm:inline-block">
              /
            </kbd>
          )}
        </div>
      </div>

      {showHistoryDropdown && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-white/[0.1] bg-[#101318] p-2.5 shadow-2xl">
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-[#8E9FB3]">Son Aramalar</span>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={clearSearchHistory}
              title="Arama geçmişini temizle"
              className="min-h-[32px] px-2 text-[11px] text-[#8E9FB3] transition-colors hover:text-[#EEF2F6]"
            >
              Geçmişi Temizle
            </button>
          </div>
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {searchHistory.map((item) => {
              const hasAiCache = resultCache.some(
                (c) =>
                  toAsciiTurkish(c.query) === toAsciiTurkish(item) && Boolean(c.aiAnswer),
              )
              return (
                <div
                  key={item}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1 transition-colors hover:bg-[#161B22]"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runSearchImmediate(item)
                      inputRef.current?.blur()
                    }}
                    title={item}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-[#CBD5E1] hover:text-[#EEF2F6]"
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#8E9FB3]" />
                    <span className="max-w-[240px] truncate">{item}</span>
                    {hasAiCache && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        AI
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => removeHistoryItem(item)}
                    title="Geçmişten sil"
                    aria-label={`${item} geçmişten sil`}
                    className="ml-2 inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#8E9FB3] hover:text-[#EEF2F6]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
