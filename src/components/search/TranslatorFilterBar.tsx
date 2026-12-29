import { TRANSLATORS } from '../../data/translators'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'

export function TranslatorFilterBar() {
  const activeTranslators = useSettingsStore((s) => s.activeTranslators)
  const toggleTranslator = useSettingsStore((s) => s.toggleTranslator)
  const selectAllTranslators = useSettingsStore((s) => s.selectAllTranslators)
  const availableTranslators = useSearchStore((s) => s.availableTranslators)
  const runSearchImmediate = useSearchStore((s) => s.runSearchImmediate)
  const query = useSearchStore((s) => s.query)

  const handleToggle = (id: (typeof TRANSLATORS)[number]['id']) => {
    toggleTranslator(id)
    if (query.trim()) {
      runSearchImmediate()
    }
  }

  const handleSelectAll = () => {
    selectAllTranslators()
    if (query.trim()) {
      runSearchImmediate()
    }
  }

  const activeAvailableCount = availableTranslators.filter((id) =>
    activeTranslators.includes(id),
  ).length

  const allAvailableSelected = availableTranslators.every((id) =>
    activeTranslators.includes(id),
  )

  return (
    <div className="flex flex-wrap items-center gap-2">
      {TRANSLATORS.map((translator) => {
        const isAvailable = availableTranslators.includes(translator.id)
        const isActive = isAvailable && activeTranslators.includes(translator.id)
        const isLastActive = isActive && activeAvailableCount <= 1
        return (
          <button
            key={translator.id}
            type="button"
            disabled={!isAvailable}
            aria-pressed={isActive}
            title={
              !isAvailable
                ? 'Yakında'
                : isLastActive
                  ? 'En az bir meal aktif kalmalıdır'
                  : isActive
                    ? `${translator.name} mealini gizle${translator.source ? ` · ${translator.source}` : ''}`
                    : `${translator.name} mealini göster${translator.source ? ` · ${translator.source}` : ''}`
            }
            onClick={() => handleToggle(translator.id)}
            className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
              !isAvailable
                ? 'cursor-not-allowed border-white/[0.05] bg-[#0D1015] text-[#64748B]'
                : isActive
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-white/[0.07] bg-[#101318] text-[#8E9FB3] hover:border-white/[0.14] hover:text-[#EEF2F6]'
            }`}
          >
            <span>{translator.name}</span>
            {!isAvailable && (
              <span className="rounded bg-white/[0.05] px-1 py-0.5 text-[10px] text-[#8E9FB3]">
                Yakında
              </span>
            )}
          </button>
        )
      })}

      {!allAvailableSelected && (
        <button
          type="button"
          onClick={handleSelectAll}
          title="Mevcut tüm mealleri seç"
          className="min-h-[32px] shrink-0 rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
        >
          Tümünü Seç
        </button>
      )}
    </div>
  )
}
