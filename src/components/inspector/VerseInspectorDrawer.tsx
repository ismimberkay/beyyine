import { useEffect, useMemo } from 'react'
import { Bookmark, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSearchStore, type InspectorTab } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import { ContextPassageTab } from './ContextPassageTab'
import { PersonalNoteTab } from './PersonalNoteTab'
import { WordRootsTab } from './WordRootsTab'

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: 'context', label: 'Pasaj Bağlamı' },
  { id: 'roots', label: 'Kelime & Kökler' },
  { id: 'note', label: 'Notum & Kategori' },
]

export function VerseInspectorDrawer() {
  const inspectedVerseKey = useSearchStore((s) => s.inspectedVerseKey)
  const inspectorTab = useSearchStore((s) => s.inspectorTab)
  const verses = useSearchStore((s) => s.verses)
  const surahs = useSearchStore((s) => s.surahs)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)
  const setInspectorTab = useSearchStore((s) => s.setInspectorTab)

  const savedMap = useLibraryStore((s) => s.savedMap)
  const toggleVerseBookmark = useLibraryStore((s) => s.toggleVerseBookmark)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)

  useEffect(() => {
    if (!inspectedVerseKey) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setInspectedVerseKey(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [inspectedVerseKey, setInspectedVerseKey])

  const { verse, surah, prevKey, nextKey } = useMemo(() => {
    if (!inspectedVerseKey) {
      return { verse: undefined, surah: undefined, prevKey: null, nextKey: null }
    }
    const index = verses.findIndex((v) => v.key === inspectedVerseKey)
    const foundVerse = index >= 0 ? verses[index] : undefined
    const foundSurah = foundVerse
      ? surahs.find((s) => s.id === foundVerse.surahId)
      : undefined
    return {
      verse: foundVerse,
      surah: foundSurah,
      prevKey: index > 0 ? verses[index - 1].key : null,
      nextKey: index >= 0 && index < verses.length - 1 ? verses[index + 1].key : null,
    }
  }, [inspectedVerseKey, surahs, verses])

  if (!inspectedVerseKey || !verse || !surah) {
    return null
  }

  const isSaved = Boolean(savedMap[verse.key])

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setInspectedVerseKey(null)}
      />

      <aside className="relative z-10 flex h-[100dvh] w-full max-w-[520px] flex-col border-l border-white/[0.08] bg-[#101318] shadow-2xl">
        <header className="glass-panel sticky top-0 z-10 border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
                {verse.key}
              </span>
              <span className="text-sm font-semibold text-[#EEF2F6]">
                {surah.nameTr} Suresi
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!prevKey}
                onClick={() => prevKey && setInspectedVerseKey(prevKey)}
                title="Önceki ayet"
                aria-label="Önceki ayet"
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/[0.07] bg-[#161B22] text-[#94A3B8] transition-colors hover:text-[#EEF2F6] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={!nextKey}
                onClick={() => nextKey && setInspectedVerseKey(nextKey)}
                title="Sonraki ayet"
                aria-label="Sonraki ayet"
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/[0.07] bg-[#161B22] text-[#94A3B8] transition-colors hover:text-[#EEF2F6] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void toggleVerseBookmark(verse.key, primaryTranslator)}
                title={isSaved ? 'Kaydı kaldır' : 'Ayeti kaydet'}
                aria-label={isSaved ? 'Kaydı kaldır' : 'Ayeti kaydet'}
                className={`inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border transition-colors ${
                  isSaved
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                    : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:text-[#EEF2F6]'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setInspectedVerseKey(null)}
                title="İnceleyiciyi kapat"
                aria-label="İnceleyiciyi kapat"
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/[0.07] bg-[#161B22] text-[#94A3B8] transition-colors hover:text-[#EEF2F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-[#090B0E] p-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`min-h-[32px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                  inspectorTab === tab.id
                    ? 'bg-[#161B22] text-[#EEF2F6] shadow-sm'
                    : 'text-[#8E9FB3] hover:text-[#EEF2F6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {inspectorTab === 'context' && (
            <ContextPassageTab verse={verse} surah={surah} />
          )}
          {inspectorTab === 'roots' && <WordRootsTab verse={verse} />}
          {inspectorTab === 'note' && <PersonalNoteTab verseKey={verse.key} />}
        </div>
      </aside>
    </div>
  )
}
