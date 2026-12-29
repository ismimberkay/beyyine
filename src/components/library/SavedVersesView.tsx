import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  Download,
  FileDown,
  Microscope,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { TRANSLATORS } from '../../data/translators'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import { toAsciiTurkish } from '../../services/turkish-normalizer'
import type { SavedVerseEntry } from '../../types/library'
import { CategoryBadge } from './CategoryBadge'

const PRESET_COLORS = [
  { hex: '#10B981', label: 'Zümrüt' },
  { hex: '#38BDF8', label: 'Gök Mavisi' },
  { hex: '#F59E0B', label: 'Kehribar' },
  { hex: '#EC4899', label: 'Pembe' },
  { hex: '#A855F7', label: 'Mor' },
  { hex: '#EF4444', label: 'Kırmızı' },
]

interface StatusBanner {
  type: 'success' | 'error'
  message: string
}

export function SavedVersesView() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const categories = useLibraryStore((s) => s.categories)
  const savedMap = useLibraryStore((s) => s.savedMap)
  const selectedCategoryId = useLibraryStore((s) => s.selectedCategoryId)
  const librarySearchQuery = useLibraryStore((s) => s.librarySearchQuery)
  const setSelectedCategoryId = useLibraryStore((s) => s.setSelectedCategoryId)
  const setLibrarySearchQuery = useLibraryStore((s) => s.setLibrarySearchQuery)
  const toggleVerseBookmark = useLibraryStore((s) => s.toggleVerseBookmark)
  const restoreSavedVerse = useLibraryStore((s) => s.restoreSavedVerse)
  const addCategory = useLibraryStore((s) => s.addCategory)
  const removeCategory = useLibraryStore((s) => s.removeCategory)
  const exportJson = useLibraryStore((s) => s.exportJson)
  const exportMarkdown = useLibraryStore((s) => s.exportMarkdown)
  const importJson = useLibraryStore((s) => s.importJson)

  const verses = useSearchStore((s) => s.verses)
  const surahs = useSearchStore((s) => s.surahs)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)

  const [creatingCat, setCreatingCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState(PRESET_COLORS[0].hex)
  const [statusBanner, setStatusBanner] = useState<StatusBanner | null>(null)
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null)
  const [removedVerseUndo, setRemovedVerseUndo] = useState<SavedVerseEntry | null>(null)

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current)
      }
      if (undoTimerRef.current) {
        clearTimeout(undoTimerRef.current)
      }
    }
  }, [])

  const showBanner = (banner: StatusBanner, durationMs: number) => {
    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current)
    }
    setStatusBanner(banner)
    bannerTimerRef.current = setTimeout(() => {
      setStatusBanner(null)
    }, durationMs)
  }

  const versesMap = useMemo(() => new Map(verses.map((v) => [v.key, v])), [verses])
  const surahsMap = useMemo(() => new Map(surahs.map((s) => [s.id, s])), [surahs])
  const categoriesMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )
  const translatorMetaMap = useMemo(
    () => new Map(TRANSLATORS.map((t) => [t.id, t])),
    [],
  )

  const allEntries = useMemo(
    () => Object.values(savedMap).sort((a, b) => b.updatedAt - a.updatedAt),
    [savedMap],
  )

  const filteredEntries = useMemo(() => {
    const q = toAsciiTurkish(librarySearchQuery.trim())
    return allEntries.filter((entry) => {
      if (
        selectedCategoryId !== 'all' &&
        !entry.categoryIds.includes(selectedCategoryId)
      ) {
        return false
      }
      if (!q) {
        return true
      }
      const verse = versesMap.get(entry.verseKey)
      const surah = verse ? surahsMap.get(verse.surahId) : undefined
      const haystack = toAsciiTurkish(
        [
          entry.verseKey,
          surah?.nameTr ?? '',
          entry.note,
          verse?.translations[entry.preferredTranslator] ?? '',
          verse?.translations[primaryTranslator] ?? '',
        ].join(' '),
      )
      return haystack.includes(q)
    })
  }, [
    allEntries,
    librarySearchQuery,
    primaryTranslator,
    selectedCategoryId,
    surahsMap,
    versesMap,
  ])

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleExportJson = async () => {
    const json = await exportJson()
    triggerDownload(json, 'beyyine-kutuphane-yedek.json', 'application/json')
    showBanner({ type: 'success', message: 'JSON yedeği indirildi' }, 2500)
  }

  const handleExportMarkdown = async () => {
    const md = await exportMarkdown(versesMap, surahsMap)
    triggerDownload(md, 'beyyine-notlar.md', 'text/markdown;charset=utf-8')
    showBanner({ type: 'success', message: 'Markdown dosyası indirildi' }, 2500)
  }

  const handleImportFile = async (file: File | undefined) => {
    if (!file) {
      return
    }
    try {
      const result = await importJson(file)
      showBanner(
        {
          type: 'success',
          message: `${result.categories} kategori ve ${result.verses} ayet içe aktarıldı`,
        },
        3500,
      )
    } catch (error) {
      showBanner(
        {
          type: 'error',
          message: error instanceof Error ? error.message : 'Yedek yüklenemedi',
        },
        4500,
      )
    }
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

  const handleDeleteCategory = async (categoryId: string) => {
    if (confirmDeleteCatId !== categoryId) {
      setConfirmDeleteCatId(categoryId)
      return
    }
    await removeCategory(categoryId)
    setConfirmDeleteCatId(null)
  }

  const handleRemoveVerse = async (entry: SavedVerseEntry) => {
    await toggleVerseBookmark(entry.verseKey, primaryTranslator)
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current)
    }
    setRemovedVerseUndo(entry)
    undoTimerRef.current = setTimeout(() => {
      setRemovedVerseUndo(null)
    }, 5000)
  }

  const handleUndoRemoveVerse = async () => {
    if (!removedVerseUndo) {
      return
    }
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current)
      undoTimerRef.current = null
    }
    const entryToRestore = removedVerseUndo
    setRemovedVerseUndo(null)
    await restoreSavedVerse(entryToRestore)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#EEF2F6]">Kişisel Kütüphanem</h2>
          <p className="text-xs text-[#94A3B8]">
            {allEntries.length} kayıtlı ayet · {categories.length} kategori
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#101318] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
          >
            <Download className="h-3.5 w-3.5" />
            JSON Yedekle
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#101318] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:border-white/[0.14] hover:text-[#EEF2F6]"
          >
            <Upload className="h-3.5 w-3.5" />
            Yedek Yükle
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          <button
            type="button"
            onClick={() => void handleExportMarkdown()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <FileDown className="h-3.5 w-3.5" />
            Markdown İndir
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          role={statusBanner.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            statusBanner.type === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {statusBanner.message}
        </div>
      )}

      <div className="relative flex h-11 items-center rounded-xl border border-white/[0.07] bg-[#101318] px-3.5">
        <Search className="mr-2.5 h-4 w-4 text-[#8E9FB3]" />
        <input
          type="text"
          value={librarySearchQuery}
          onChange={(e) => setLibrarySearchQuery(e.target.value)}
          placeholder="Kayıtlı ayetlerde ve notlarımda ara..."
          className="h-full w-full bg-transparent text-base text-[#EEF2F6] placeholder-[#8E9FB3] focus:outline-none sm:text-sm"
        />
        {librarySearchQuery && (
          <button
            type="button"
            onClick={() => setLibrarySearchQuery('')}
            title="Aramayı temizle"
            aria-label="Kütüphane aramasını temizle"
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-[#94A3B8] transition-colors hover:bg-[#161B22] hover:text-[#EEF2F6]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setConfirmDeleteCatId(null)
            setSelectedCategoryId('all')
          }}
          className={`min-h-[32px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            selectedCategoryId === 'all'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-white/[0.07] bg-[#101318] text-[#94A3B8] hover:border-white/[0.14]'
          }`}
        >
          Tümü ({allEntries.length})
        </button>

        {categories.map((cat) => {
          const count = allEntries.filter((e) => e.categoryIds.includes(cat.id)).length
          const isSelected = selectedCategoryId === cat.id
          const isConfirming = confirmDeleteCatId === cat.id
          return (
            <div
              key={cat.id}
              className={`inline-flex items-center rounded-lg border text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-[#EEF2F6]'
                  : 'border-white/[0.07] bg-[#101318] text-[#94A3B8] hover:border-white/[0.14]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteCatId(null)
                  setSelectedCategoryId(cat.id)
                }}
                className="inline-flex min-h-[32px] items-center gap-1.5 pl-3 pr-1.5 py-1.5"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span>{cat.name}</span>
                <span className="font-mono text-[11px] text-[#8E9FB3]">({count})</span>
              </button>
              {isConfirming ? (
                <div className="flex items-center gap-1 pr-1">
                  <button
                    type="button"
                    onClick={() => void handleDeleteCategory(cat.id)}
                    title="Kategoriyi kalıcı olarak sil"
                    aria-label={`${cat.name} kategorisini silmeyi onayla`}
                    className="inline-flex min-h-[32px] items-center rounded-md bg-rose-500/20 px-2 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/30"
                  >
                    Sil?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCatId(null)}
                    title="Silmeyi iptal et"
                    aria-label="Kategori silmeyi iptal et"
                    className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#EEF2F6]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDeleteCategory(cat.id)}
                  title="Kategoriyi sil"
                  aria-label={`${cat.name} kategorisini sil`}
                  className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-r-lg text-[#8E9FB3] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )
        })}

        {creatingCat ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.12] bg-[#161B22] px-2.5 py-1">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleCreateCategory()
                } else if (e.key === 'Escape') {
                  setCreatingCat(false)
                }
              }}
              placeholder="Kategori adı..."
              className="w-36 bg-transparent text-base text-[#EEF2F6] placeholder-[#8E9FB3] focus:outline-none sm:w-28 sm:text-xs"
              autoFocus
            />
            <div className="flex items-center gap-0.5">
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
                    className={`h-3.5 w-3.5 rounded-full transition-transform ${
                      newCatColor === color.hex ? 'scale-125 ring-2 ring-white/60' : ''
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleCreateCategory()}
              className="min-h-[32px] rounded-md bg-emerald-500/20 px-2.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
            >
              Ekle
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCreatingCat(true)}
            title="Yeni kategori oluştur"
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-dashed border-white/[0.12] bg-[#101318] px-3 py-1.5 text-xs text-[#94A3B8] hover:border-white/[0.2] hover:text-[#EEF2F6]"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Kategori
          </button>
        )}
      </div>

      {filteredEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-[#101318] px-6 py-16 text-center">
          <Bookmark className="h-8 w-8 text-[#8E9FB3]" />
          <p className="mt-3 text-sm font-medium text-[#EEF2F6]">
            {allEntries.length === 0
              ? 'Henüz kayıtlı ayet bulunmuyor'
              : 'Bu filtre veya aramayla eşleşen kayıtlı ayet bulunamadı'}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
            {allEntries.length === 0
              ? 'Arama sonuçlarından veya sure okuyucudan ayetleri kategorilere kaydedebilir, kişisel araştırma notları ekleyebilirsiniz.'
              : 'Farklı bir kategori seçebilir veya arama filtresini temizleyebilirsiniz.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEntries.map((entry) => {
            const verse = versesMap.get(entry.verseKey)
            const surah = verse ? surahsMap.get(verse.surahId) : undefined
            const activeTranslator = entry.preferredTranslator || primaryTranslator
            return (
              <article
                key={entry.verseKey}
                className="rounded-2xl border border-white/[0.07] bg-[#101318] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-300">
                      {entry.verseKey}
                    </span>
                    <span className="text-sm font-medium text-[#EEF2F6]">
                      {surah ? `${surah.nameTr} Suresi` : entry.verseKey}
                    </span>
                    {entry.categoryIds.map((cId) => {
                      const cat = categoriesMap.get(cId)
                      return cat ? <CategoryBadge key={cId} category={cat} /> : null
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectedVerseKey(entry.verseKey, 'note')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-sky-500/30 hover:text-sky-300"
                    >
                      <Microscope className="h-3.5 w-3.5" />
                      Düzenle / Bağlam
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveVerse(entry)}
                      title="Ayeti kütüphaneden kaldır"
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/[0.07] bg-[#161B22] px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:border-rose-500/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Kaldır
                    </button>
                  </div>
                </div>

                {verse && (
                  <div className="mt-4 space-y-3">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="text-right font-arabic text-2xl leading-[2] text-[#EEF2F6]"
                    >
                      {verse.arabicText}
                    </p>
                    <div className="rounded-xl border border-white/[0.07] bg-[#161B22]/70 p-3.5">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                        <span>
                          {translatorMetaMap.get(activeTranslator)?.name ?? activeTranslator}
                        </span>
                        {translatorMetaMap.get(activeTranslator)?.source && (
                          <span className="text-[10px] font-normal text-[#8E9FB3]">
                            · {translatorMetaMap.get(activeTranslator)?.source}
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#EEF2F6]">
                        {verse.translations[activeTranslator]}
                      </p>
                    </div>
                  </div>
                )}

                {entry.note.trim() && (
                  <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
                    <div className="mb-1 text-[11px] font-medium text-amber-300">
                      Kişisel Notum
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#CBD5E1]">
                      {entry.note}
                    </p>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {removedVerseUndo && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/[0.12] bg-[#161B22] px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-xs text-[#EEF2F6] shadow-2xl"
        >
          <span>Ayet kütüphaneden kaldırıldı</span>
          <button
            type="button"
            onClick={() => void handleUndoRemoveVerse()}
            title="Kaldırılan ayeti geri yükle"
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Geri Al
          </button>
        </div>
      )}
    </div>
  )
}
