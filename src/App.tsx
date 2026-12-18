import { useEffect } from 'react'
import { AlertCircle, SearchX } from 'lucide-react'
import { VerseInspectorDrawer } from './components/inspector/VerseInspectorDrawer'
import { AppShell } from './components/layout/AppShell'
import { SavedVersesView } from './components/library/SavedVersesView'
import { SurahReaderView } from './components/reader/SurahReaderView'
import { AiSynthesisPanel } from './components/search/AiSynthesisPanel'
import { ConceptChips } from './components/search/ConceptChips'
import { EmptySearchState } from './components/search/EmptySearchState'
import { SearchBar } from './components/search/SearchBar'
import { TranslatorFilterBar } from './components/search/TranslatorFilterBar'
import { VerseResultCard } from './components/search/VerseResultCard'
import { SettingsModal } from './components/settings/SettingsModal'
import { useLibraryStore } from './store/useLibraryStore'
import { useSearchStore } from './store/useSearchStore'

export function App() {
  const activeView = useSearchStore((s) => s.activeView)
  const corpusReady = useSearchStore((s) => s.corpusReady)
  const corpusError = useSearchStore((s) => s.corpusError)
  const loadingStage = useSearchStore((s) => s.loadingStage)
  const loadingPercent = useSearchStore((s) => s.loadingPercent)
  const query = useSearchStore((s) => s.query)
  const results = useSearchStore((s) => s.results)
  const initCorpus = useSearchStore((s) => s.initCorpus)
  const initLibrary = useLibraryStore((s) => s.initLibrary)

  useEffect(() => {
    void initCorpus()
    void initLibrary()
  }, [initCorpus, initLibrary])

  if (!corpusReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090B0E] px-4 text-[#EEF2F6]">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.07] bg-[#101318] p-6">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-tight text-[#EEF2F6]">
              Beyyine
            </span>
            <span className="font-mono text-xs text-emerald-400">
              {loadingPercent}%
            </span>
          </div>

          {corpusError ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{corpusError}</span>
            </div>
          ) : (
            <>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#161B22]">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${loadingPercent}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-[#94A3B8]">{loadingStage}</p>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <AppShell>
        {activeView === 'search' && (
          <div className="space-y-4">
            <SearchBar />
            <TranslatorFilterBar />
            <ConceptChips />
            <AiSynthesisPanel />

            {!query.trim() ? (
              <EmptySearchState />
            ) : results.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#101318] px-6 py-14 text-center">
                <SearchX className="h-8 w-8 text-[#8E9FB3]" />
                <p className="mt-3 text-sm font-medium text-[#EEF2F6]">
                  Eşleşen ayet bulunamadı
                </p>
                <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
                  Farklı bir kavram deneyebilir veya yukarıdaki panelden yapay zekanın
                  ilgili ayetleri bulmasını isteyebilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                {results.map((result) => (
                  <VerseResultCard key={result.verse.key} result={result} />
                ))}
              </div>
            )}
          </div>
        )}

        {activeView === 'reader' && <SurahReaderView />}
        {activeView === 'library' && <SavedVersesView />}
      </AppShell>

      <VerseInspectorDrawer />
      <SettingsModal />
    </>
  )
}

export default App
