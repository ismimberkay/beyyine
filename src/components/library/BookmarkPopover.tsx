import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Check, FileText, Plus, Trash2 } from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'

interface BookmarkPopoverProps {
  verseKey: string
  anchorRef?: RefObject<HTMLElement | null>
  onClose: () => void
}

const PRESET_COLORS = [
  { hex: '#10B981', label: 'Zümrüt' },
  { hex: '#38BDF8', label: 'Gök Mavisi' },
  { hex: '#F59E0B', label: 'Kehribar' },
  { hex: '#EC4899', label: 'Pembe' },
  { hex: '#A855F7', label: 'Mor' },
  { hex: '#EF4444', label: 'Kırmızı' },
]

export function BookmarkPopover({ verseKey, anchorRef, onClose }: BookmarkPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const categories = useLibraryStore((s) => s.categories)
  const savedEntry = useLibraryStore((s) => s.savedMap[verseKey])
  const toggleVerseCategory = useLibraryStore((s) => s.toggleVerseCategory)
  const toggleVerseBookmark = useLibraryStore((s) => s.toggleVerseBookmark)
  const addCategory = useLibraryStore((s) => s.addCategory)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)

  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(PRESET_COLORS[0].hex)
  const [openUpward, setOpenUpward] = useState(false)

  useLayoutEffect(() => {
    const updatePosition = () => {
      const target = anchorRef?.current ?? containerRef.current?.parentElement
      if (!target) {
        return
      }
      const rect = target.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      setOpenUpward(spaceBelow < 260)
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [anchorRef])

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose()
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const handleCreateCategory = async () => {
    const trimmed = newName.trim()
    if (!trimmed) {
      return
    }
    const created = await addCategory(trimmed, newColor)
    await toggleVerseCategory(verseKey, created.id, primaryTranslator)
    setNewName('')
    setCreating(false)
  }

  return (
    <div
      ref={containerRef}
      className={`absolute right-0 z-40 w-64 rounded-xl border border-white/[0.12] bg-[#161B22] p-3 shadow-2xl ${
        openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-[#EEF2F6]">Kategoriler</span>
        {savedEntry && (
          <button
            type="button"
            onClick={async () => {
              await toggleVerseBookmark(verseKey, primaryTranslator)
              onClose()
            }}
            title="Ayeti kütüphaneden kaldır"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] text-rose-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Kaldır
          </button>
        )}
      </div>

      <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
        {categories.map((cat) => {
          const checked = savedEntry?.categoryIds.includes(cat.id) ?? false
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => toggleVerseCategory(verseKey, cat.id, primaryTranslator)}
              className={`flex min-h-[32px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                checked
                  ? 'bg-emerald-500/10 text-[#EEF2F6]'
                  : 'text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#EEF2F6]'
              }`}
            >
              <span className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="truncate">{cat.name}</span>
              </span>
              {checked && <Check className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
          )
        })}
      </div>

      {creating ? (
        <div className="mt-2 space-y-2 border-t border-white/[0.07] pt-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void handleCreateCategory()
              }
            }}
            placeholder="Kategori adı..."
            className="w-full rounded-lg border border-white/[0.1] bg-[#101318] px-2.5 py-1.5 text-xs text-[#EEF2F6] placeholder-[#8E9FB3]"
            autoFocus
          />
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center">
              {PRESET_COLORS.map((color) => (
                <button
                  key={color.hex}
                  type="button"
                  onClick={() => setNewColor(color.hex)}
                  title={`Renk: ${color.label}`}
                  aria-label={`Kategori rengi: ${color.label}`}
                  className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg hover:bg-white/[0.05]"
                >
                  <span
                    className={`h-3.5 w-3.5 rounded-full transition-transform ${
                      newColor === color.hex ? 'scale-125 ring-2 ring-white/50' : ''
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleCreateCategory()}
              className="min-h-[32px] shrink-0 rounded-md bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30"
            >
              Ekle
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-2">
          <button
            type="button"
            onClick={() => setCreating(true)}
            title="Yeni kategori oluştur"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-xs text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#EEF2F6]"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Kategori
          </button>

          <button
            type="button"
            onClick={() => {
              setInspectedVerseKey(verseKey, 'note')
              onClose()
            }}
            title="Bu ayete kişisel not ekle"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-white/[0.1]"
          >
            <FileText className="h-3.5 w-3.5" />
            Not Ekle
          </button>
        </div>
      )}
    </div>
  )
}
