import { useState } from 'react'
import {
  Bookmark,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  X,
} from 'lucide-react'
import { TRANSLATORS } from '../../data/translators'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSearchStore, type ActiveView } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { TranslatorId } from '../../types/quran'

interface SidebarProps {
  onCloseMobile?: () => void
  isMobile?: boolean
}

const NAV_ITEMS: Array<{ id: ActiveView; label: string; icon: typeof Search }> = [
  { id: 'search', label: 'Araştır', icon: Search },
  { id: 'reader', label: 'Sure Okuyucu', icon: BookOpen },
  { id: 'library', label: 'Kütüphanem', icon: Bookmark },
]

const PRESET_COLORS = [
  { hex: '#10B981', label: 'Zümrüt' },
  { hex: '#38BDF8', label: 'Gök Mavisi' },
  { hex: '#F59E0B', label: 'Kehribar' },
  { hex: '#EC4899', label: 'Pembe' },
  { hex: '#A855F7', label: 'Mor' },
  { hex: '#EF4444', label: 'Kırmızı' },
]

export function Sidebar({ onCloseMobile, isMobile = false }: SidebarProps) {
  const activeView = useSearchStore((s) => s.activeView)
  const query = useSearchStore((s) => s.query)
  const availableTranslators = useSearchStore((s) => s.availableTranslators)
  const setActiveView = useSearchStore((s) => s.setActiveView)
  const resetSearch = useSearchStore((s) => s.resetSearch)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const activeTranslators = useSettingsStore((s) => s.activeTranslators)
  const showArabic = useSettingsStore((s) => s.showArabic)
  const sidebarCollapsed = useSettingsStore((s) => s.sidebarCollapsed)
  const setPrimaryTranslator = useSettingsStore((s) => s.setPrimaryTranslator)
  const toggleShowArabic = useSettingsStore((s) => s.toggleShowArabic)
  const toggleSidebarCollapsed = useSettingsStore((s) => s.toggleSidebarCollapsed)
  const setSettingsModalOpen = useSettingsStore((s) => s.setSettingsModalOpen)

  const categories = useLibraryStore((s) => s.categories)
  const savedMap = useLibraryStore((s) => s.savedMap)
  const selectedCategoryId = useLibraryStore((s) => s.selectedCategoryId)
  const setSelectedCategoryId = useLibraryStore((s) => s.setSelectedCategoryId)
  const addCategory = useLibraryStore((s) => s.addCategory)

  const [creatingCat, setCreatingCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0].hex)

  const collapsed = !isMobile && sidebarCollapsed
  const savedEntries = Object.values(savedMap)

  const handleSelectNav = (id: ActiveView) => {
    if (id === 'search' && activeView === 'search' && query.trim().length > 0) {
      resetSearch()
    } else {
      setActiveView(id)
    }
    if (id === 'library') {
      setSelectedCategoryId('all')
    }
    onCloseMobile?.()
  }

  const handleSelectCategory = (catId: string) => {
    setSelectedCategoryId(catId)
    setActiveView('library')
    onCloseMobile?.()
  }

  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim()
    if (!trimmed) {
      return
    }
    await addCategory(trimmed, newCatColor)
    setNewCatName('')
    setCreatingCat(false)
  }

  return (
    <aside
      className={`flex h-[100dvh] flex-col border-r border-white/[0.07] bg-[#101318] transition-all duration-150 ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className="flex h-14 items-center justify-between border-b border-white/[0.07] px-4">
        <button
          type="button"
          onClick={() => {
            resetSearch()
            onCloseMobile?.()
          }}
          title="Ana Sayfa — Aramayı Sıfırla"
          className="flex items-center gap-2.5 overflow-hidden text-left transition-opacity hover:opacity-85"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M4 6.5L12 3l8 3.5v11L12 21l-8-3.5v-11Z" />
              <path d="M12 3v18" />
            </svg>
          </div>
          {!collapsed && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-[#EEF2F6]">
                Beyyine
              </span>
              <span className="rounded border border-white/[0.07] bg-[#161B22] px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-emerald-400">
                SALT KUR&apos;AN
              </span>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            title="Menüyü kapat"
            aria-label="Menüyü kapat"
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#161B22] hover:text-[#EEF2F6]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={collapsed ? 'Kenar çubuğunu genişlet' : 'Kenar çubuğunu daralt'}
            aria-label={collapsed ? 'Kenar çubuğunu genişlet' : 'Kenar çubuğunu daralt'}
            className="hidden min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#8E9FB3] transition-colors hover:bg-[#161B22] hover:text-[#EEF2F6] lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeView === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'border border-emerald-500/20 bg-emerald-500/10 text-[#EEF2F6]'
                    : 'border border-transparent text-[#94A3B8] hover:bg-[#161B22] hover:text-[#EEF2F6]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-emerald-400' : 'text-[#8E9FB3]'
                    }`}
                  />
                  {!collapsed && <span>{item.label}</span>}
                </span>
                {!collapsed && item.id === 'library' && (
                  <span className="rounded-md border border-white/[0.07] bg-[#161B22] px-1.5 py-0.5 font-mono text-[11px] text-[#94A3B8]">
                    {savedEntries.length}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {!collapsed && (
          <div className="mt-5 border-t border-white/[0.07] pt-4">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9FB3]">
                Kategoriler
              </span>
              <button
                type="button"
                onClick={() => setCreatingCat((prev) => !prev)}
                title="Yeni kategori ekle"
                aria-label="Yeni kategori ekle"
                className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#8E9FB3] hover:bg-[#161B22] hover:text-[#EEF2F6]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {creatingCat && (
              <div className="mb-2 space-y-2 rounded-xl border border-white/[0.08] bg-[#161B22] p-2.5">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void handleCreateCategory()
                    }
                  }}
                  placeholder="Kategori adı..."
                  className="w-full rounded-lg border border-white/[0.08] bg-[#101318] px-2 py-1 text-base text-[#EEF2F6] placeholder-[#8E9FB3] sm:text-xs"
                  autoFocus
                />
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center">
                    {PRESET_COLORS.map((color) => (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() => setNewCatColor(color.hex)}
                        title={`Renk: ${color.label}`}
                        aria-label={`Kategori rengi: ${color.label}`}
                        className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-white/[0.05]"
                      >
                        <span
                          className={`h-3.5 w-3.5 rounded-full ${
                            newCatColor === color.hex ? 'ring-2 ring-white/60' : ''
                          }`}
                          style={{ backgroundColor: color.hex }}
                        />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCreateCategory()}
                    className="min-h-[32px] rounded-md bg-emerald-500/20 px-2.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30"
                  >
                    Ekle
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-0.5">
              {categories.map((cat) => {
                const count = savedEntries.filter((e) =>
                  e.categoryIds.includes(cat.id),
                ).length
                const isSelected =
                  activeView === 'library' && selectedCategoryId === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#161B22] text-[#EEF2F6]'
                        : 'text-[#94A3B8] hover:bg-[#161B22]/60 hover:text-[#EEF2F6]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#8E9FB3]">
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="space-y-3.5 border-t border-white/[0.07] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8]">Arapça Metin</span>
            <button
              type="button"
              role="switch"
              aria-checked={showArabic}
              onClick={toggleShowArabic}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                showArabic
                  ? 'border-emerald-500/40 bg-emerald-500/25'
                  : 'border-white/[0.1] bg-[#161B22]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full transition-transform duration-150 ${
                  showArabic
                    ? 'translate-x-4 bg-emerald-400'
                    : 'translate-x-1 bg-[#64748B]'
                }`}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="primary-translator-select"
              className="block text-xs font-medium text-[#94A3B8]"
            >
              Birincil Meal
            </label>
            <select
              id="primary-translator-select"
              value={primaryTranslator}
              onChange={(e) => setPrimaryTranslator(e.target.value as TranslatorId)}
              className="w-full rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1.5 text-base text-[#EEF2F6] transition-colors hover:border-white/[0.14] sm:text-xs"
            >
              {TRANSLATORS.map((t) => {
                const isAvailable = availableTranslators.includes(t.id)
                return (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={!isAvailable}
                    className="bg-[#101318] text-[#EEF2F6]"
                  >
                    {isAvailable ? t.name : `${t.name} (Yakında)`}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#161B22]/70 px-3 py-2">
            <span className="text-[11px] text-[#8E9FB3]">Karşılaştırma</span>
            <span className="font-mono text-[11px] text-emerald-400">
              {
                activeTranslators.filter((id) => availableTranslators.includes(id))
                  .length
              }
              /{availableTranslators.length} Meal Aktif
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setSettingsModalOpen(true)
              onCloseMobile?.()
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-[#161B22] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-emerald-500/30 hover:text-[#EEF2F6]"
          >
            <Settings2 className="h-3.5 w-3.5 text-emerald-400" />
            AI &amp; Ayarlar
          </button>
        </div>
      )}
    </aside>
  )
}
