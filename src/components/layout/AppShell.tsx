import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Menu } from 'lucide-react'
import { useSearchStore, type ActiveView } from '../../store/useSearchStore'
import { Sidebar } from './Sidebar'

interface AppShellProps {
  children: ReactNode
}

const VIEW_TITLES: Record<ActiveView, string> = {
  search: 'Kavram & Ayet Araştırma',
  reader: 'Sure Okuyucu',
  library: 'Kütüphanem',
}

export function AppShell({ children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const activeView = useSearchStore((s) => s.activeView)
  const setActiveView = useSearchStore((s) => s.setActiveView)
  const mainRef = useRef<HTMLElement>(null)

  const focusGlobalSearch = () => {
    if (useSearchStore.getState().activeView !== 'search') {
      setActiveView('search')
    }
    requestAnimationFrame(() => {
      const input = document.getElementById(
        'beyyine-search-input',
      ) as HTMLInputElement | null
      input?.focus()
    })
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [activeView])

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
        focusGlobalSearch()
        return
      }

      if (event.key === '/' && !isEditable) {
        event.preventDefault()
        event.stopPropagation()
        focusGlobalSearch()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setActiveView])

  return (
    <div className="relative flex min-h-[100dvh] bg-[#090B0E] text-[#EEF2F6]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.06),transparent_65%)]" />

      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-[100dvh] lg:shrink-0">
        <Sidebar />
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 h-[100dvh]">
            <Sidebar isMobile onCloseMobile={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#090B0E]/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              title="Menüyü aç"
              aria-label="Menüyü aç"
              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/[0.07] bg-[#101318] text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-medium text-[#EEF2F6]">
              {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={focusGlobalSearch}
              title="Arama kutusuna odaklan (/ veya Ctrl+K)"
              className="rounded-md border border-white/[0.07] bg-[#101318] px-2 py-0.5 font-mono text-[11px] text-[#8E9FB3] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
            >
              / veya Ctrl+K
            </button>
          </div>
        </header>

        <main
          ref={mainRef}
          className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
