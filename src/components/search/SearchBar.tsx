import { useRef } from 'react'
import { Search, X } from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'

export function SearchBar() {
  const inputRef = useRef<HTMLInputElement>(null)
  const query = useSearchStore((s) => s.query)
  const results = useSearchStore((s) => s.results)
  const analysis = useSearchStore((s) => s.analysis)
  const setQuery = useSearchStore((s) => s.setQuery)
  const clearSearch = useSearchStore((s) => s.clearSearch)

  const hasQuery = query.trim().length > 0

  return (
    <div className="relative">
      <div className="relative flex h-13 items-center rounded-2xl border border-white/[0.08] bg-[#101318] px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all duration-150 focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15">
        <Search className="mr-3 h-4 w-4 shrink-0 text-[#8E9FB3]" />
        <input
          id="beyyine-search-input"
          ref={inputRef}
          type="text"
          value={query}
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
    </div>
  )
}
