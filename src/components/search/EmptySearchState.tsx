import { ArrowUpRight, Clock, Compass, Sparkles, X } from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'
import { toAsciiTurkish } from '../../services/turkish-normalizer'

const STARTER_QUERIES = [
  'Alkol abdesti bozar mı?',
  "Kur'an'da sabır ve zorluk ilişkisi",
  'Anne babaya davranış ilkeleri',
  'Faiz ve ticaret ayrımı',
  'Nisâ 4:43',
  'Bakara 2:255',
]

export function EmptySearchState() {
  const runSearchImmediate = useSearchStore((s) => s.runSearchImmediate)
  const availableTranslators = useSearchStore((s) => s.availableTranslators)
  const searchHistory = useSearchStore((s) => s.searchHistory)
  const resultCache = useSearchStore((s) => s.resultCache)
  const removeHistoryItem = useSearchStore((s) => s.removeHistoryItem)
  const clearSearchHistory = useSearchStore((s) => s.clearSearchHistory)

  return (
    <div className="space-y-6 pt-4">
      <div className="rounded-2xl border border-white/[0.07] bg-[#101318] p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Compass className="h-3.5 w-3.5" />
          Sadece Kur&apos;an Temelli Karşılaştırmalı Araştırma
        </div>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#EEF2F6] sm:text-2xl">
          Doğrudan ayetler ve {availableTranslators.length} farklı Türkçe meal üzerinden araştırın
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
          Dış rivayet veya yorum katmanı olmadan, Türkçe kavram eşleştirmesi ve Arapça kök
          bağlantılarıyla ilgili tüm ayetleri yan yana karşılaştırın.
        </p>
      </div>

      {searchHistory.length > 0 && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#94A3B8]">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              <span>Son Aramalar</span>
            </div>
            <button
              type="button"
              onClick={clearSearchHistory}
              title="Tüm arama geçmişini temizle"
              className="min-h-[32px] rounded-lg px-2 text-xs text-[#8E9FB3] transition-colors hover:text-[#EEF2F6]"
            >
              Geçmişi Temizle
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {searchHistory.map((item) => {
              const hasAiCache = resultCache.some(
                (c) =>
                  toAsciiTurkish(c.query) === toAsciiTurkish(item) && Boolean(c.aiAnswer),
              )
              return (
                <div
                  key={item}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#161B22] pl-2.5 pr-0.5 text-xs text-[#CBD5E1] transition-colors hover:border-emerald-500/30"
                >
                  <button
                    type="button"
                    onClick={() => runSearchImmediate(item)}
                    title={item}
                    className="inline-flex min-h-[32px] items-center gap-1.5 py-1 hover:text-[#EEF2F6]"
                  >
                    <span className="max-w-[240px] truncate">{item}</span>
                    {hasAiCache && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/15 px-1 py-0.5 font-mono text-[10px] text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        AI
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(item)}
                    title="Geçmişten sil"
                    aria-label={`${item} geçmişten sil`}
                    className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-[#8E9FB3] hover:text-[#EEF2F6]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STARTER_QUERIES.map((starter) => (
          <button
            key={starter}
            type="button"
            onClick={() => runSearchImmediate(starter)}
            className="group flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#101318] px-4 py-3.5 text-left transition-all duration-150 hover:border-emerald-500/30 hover:bg-[#161B22]"
          >
            <span className="text-sm font-medium text-[#EEF2F6] group-hover:text-emerald-300">
              {starter}
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8E9FB3] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-emerald-400" />
          </button>
        ))}
      </div>
    </div>
  )
}
