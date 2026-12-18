import { useEffect, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSettingsStore } from '../../store/useSettingsStore'

interface PersonalNoteTabProps {
  verseKey: string
}

const PRESET_COLORS = [
  { hex: '#10B981', label: 'Zümrüt' },
  { hex: '#38BDF8', label: 'Gök Mavisi' },
  { hex: '#F59E0B', label: 'Kehribar' },
  { hex: '#EC4899', label: 'Pembe' },
  { hex: '#A855F7', label: 'Mor' },
  { hex: '#EF4444', label: 'Kırmızı' },
]

export function PersonalNoteTab({ verseKey }: PersonalNoteTabProps) {
  const categories = useLibraryStore((s) => s.categories)
  const savedEntry = useLibraryStore((s) => s.savedMap[verseKey])
  const toggleVerseCategory = useLibraryStore((s) => s.toggleVerseCategory)
  const saveVerseNote = useLibraryStore((s) => s.saveVerseNote)
  const addCategory = useLibraryStore((s) => s.addCategory)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)

  const [note, setNote] = useState(savedEntry?.note ?? '')
  const [savedFeedback, setSavedFeedback] = useState(false)
  const [creatingCat, setCreatingCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0].hex)

  useEffect(() => {
    setNote(savedEntry?.note ?? '')
  }, [verseKey, savedEntry?.note])

  const handleSaveNote = async () => {
    await saveVerseNote(verseKey, note, primaryTranslator)
    setSavedFeedback(true)
    setTimeout(() => setSavedFeedback(false), 1800)
  }

  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim()
    if (!trimmed) {
      return
    }
    const created = await addCategory(trimmed, newCatColor)
    await toggleVerseCategory(verseKey, created.id, primaryTranslator)
    setNewCatName('')
    setCreatingCat(false)
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-medium text-[#94A3B8]">Kategoriler</h4>
          {!creatingCat && (
            <button
              type="button"
              onClick={() => setCreatingCat(true)}
              title="Yeni kategori oluştur"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs text-emerald-400 hover:bg-white/[0.04] hover:text-emerald-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Kategori
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = savedEntry?.categoryIds.includes(cat.id) ?? false
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => toggleVerseCategory(verseKey, cat.id, primaryTranslator)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-[#EEF2F6]'
                    : 'border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:border-white/[0.14]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span>{cat.name}</span>
                {active && <Check className="h-3 w-3 text-emerald-400" />}
              </button>
            )
          })}
        </div>

        {creatingCat && (
          <div className="space-y-2 rounded-xl border border-white/[0.1] bg-[#161B22] p-3">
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
              className="w-full rounded-lg border border-white/[0.08] bg-[#101318] px-3 py-1.5 text-base text-[#EEF2F6] placeholder-[#8E9FB3] sm:text-xs"
              autoFocus
            />
            <div className="flex items-center justify-between gap-2">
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
                      className={`h-4 w-4 rounded-full ${
                        newCatColor === color.hex ? 'scale-125 ring-2 ring-white/50' : ''
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingCat(false)}
                  className="min-h-[32px] px-2 text-xs text-[#8E9FB3] hover:text-[#EEF2F6]"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateCategory()}
                  className="min-h-[32px] rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
                >
                  Oluştur
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="personal-verse-note"
            className="text-xs font-medium text-[#94A3B8]"
          >
            Kişisel Araştırma Notum
          </label>
          {savedFeedback && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              Kaydedildi
            </span>
          )}
        </div>

        <textarea
          id="personal-verse-note"
          rows={6}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Bu ayetten çıkardığım not / araştırma özeti..."
          className="w-full rounded-xl border border-white/[0.08] bg-[#161B22] p-3.5 text-base leading-relaxed text-[#EEF2F6] placeholder-[#8E9FB3] focus:border-emerald-500/40 focus:outline-none sm:text-sm"
        />

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleSaveNote()}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25"
          >
            Notu Kaydet
          </button>
        </div>
      </div>
    </div>
  )
}
