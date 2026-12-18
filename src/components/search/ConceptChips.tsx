import { Plus, Sparkles, X } from 'lucide-react'
import { useSearchStore } from '../../store/useSearchStore'

export function ConceptChips() {
  const analysis = useSearchStore((s) => s.analysis)
  const excludedTerms = useSearchStore((s) => s.excludedTerms)
  const toggleExcludedTerm = useSearchStore((s) => s.toggleExcludedTerm)

  if (!analysis) {
    return null
  }

  const hasContent =
    analysis.activeConcepts.length > 0 ||
    analysis.expandedTerms.length > 0 ||
    analysis.matchedRoots.length > 0 ||
    excludedTerms.length > 0

  if (!hasContent) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {analysis.activeConcepts.map((concept) => (
        <span
          key={concept.id}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
        >
          <Sparkles className="h-3 w-3" />
          {concept.label}
        </span>
      ))}

      {analysis.matchedRoots.map((root) => (
        <span
          key={root}
          className="inline-flex items-center rounded-lg border border-sky-500/25 bg-sky-500/10 px-2 py-1 font-mono text-xs text-sky-300"
        >
          {root}
        </span>
      ))}

      {analysis.expandedTerms.map((term) => (
        <button
          key={term}
          type="button"
          onClick={() => toggleExcludedTerm(term)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1 text-xs text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
        >
          <span>{term}</span>
          <X className="h-3 w-3 text-[#64748B]" />
        </button>
      ))}

      {excludedTerms.map((term) => (
        <button
          key={`excluded-${term}`}
          type="button"
          onClick={() => toggleExcludedTerm(term)}
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-white/[0.07] bg-[#101318] px-2.5 py-1 text-xs text-[#64748B] line-through transition-colors hover:border-white/[0.14] hover:text-[#94A3B8]"
        >
          <span>{term}</span>
          <Plus className="h-3 w-3" />
        </button>
      ))}
    </div>
  )
}
