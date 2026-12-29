import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { TRANSLATORS } from '../data/translators'
import type { AiSettings } from '../types/ai'
import type { TranslatorId } from '../types/quran'

export type ArabicFontSize = 'sm' | 'md' | 'lg'
export type AiTranslationScope = 'single' | 'selected'

export const AI_SETTINGS_STORAGE_KEY = 'beyyine-ai-settings-v1'

const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: 'none',
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
  ollamaUrl: 'http://localhost:11434',
}

function loadInitialAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY)
    if (!raw) {
      return DEFAULT_AI_SETTINGS
    }
    const parsed = JSON.parse(raw) as Partial<AiSettings>
    return {
      provider: parsed.provider ?? 'none',
      apiKey: parsed.apiKey ?? '',
      model: parsed.model ?? 'gemini-3.5-flash-lite',
      ollamaUrl: parsed.ollamaUrl ?? 'http://localhost:11434',
    }
  } catch {
    return DEFAULT_AI_SETTINGS
  }
}

interface SettingsState {
  primaryTranslator: TranslatorId
  activeTranslators: TranslatorId[]
  availableTranslators: TranslatorId[]
  showArabic: boolean
  arabicFontSize: ArabicFontSize
  expandAllTranslationsByDefault: boolean
  sidebarCollapsed: boolean
  aiTranslationScope: AiTranslationScope
  aiSettings: AiSettings
  settingsModalOpen: boolean
  setAvailableTranslators: (ids: TranslatorId[]) => void
  setPrimaryTranslator: (id: TranslatorId) => void
  toggleTranslator: (id: TranslatorId) => void
  selectAllTranslators: () => void
  setShowArabic: (show: boolean) => void
  toggleShowArabic: () => void
  setArabicFontSize: (size: ArabicFontSize) => void
  setExpandAllTranslationsByDefault: (value: boolean) => void
  setSidebarCollapsed: (value: boolean) => void
  toggleSidebarCollapsed: () => void
  setAiTranslationScope: (scope: AiTranslationScope) => void
  setAiSettings: (patch: Partial<AiSettings>) => void
  setSettingsModalOpen: (open: boolean) => void
}

const DEFAULT_AVAILABLE_TRANSLATORS: TranslatorId[] = TRANSLATORS.map((t) => t.id)

function sanitizeTranslators(
  active: TranslatorId[],
  primary: TranslatorId,
  available: TranslatorId[],
): { activeTranslators: TranslatorId[]; primaryTranslator: TranslatorId } {
  const validAvailable = available.length > 0 ? available : DEFAULT_AVAILABLE_TRANSLATORS
  const filteredActive = active.filter((id) => validAvailable.includes(id))
  const nextActive = filteredActive.length > 0 ? filteredActive : [validAvailable[0]]
  const nextPrimary = nextActive.includes(primary) ? primary : nextActive[0]
  return {
    activeTranslators: nextActive,
    primaryTranslator: nextPrimary,
  }
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      primaryTranslator: 'mehmet_okuyan',
      activeTranslators: DEFAULT_AVAILABLE_TRANSLATORS,
      availableTranslators: DEFAULT_AVAILABLE_TRANSLATORS,
      showArabic: true,
      arabicFontSize: 'md',
      expandAllTranslationsByDefault: true,
      sidebarCollapsed: false,
      aiTranslationScope: 'single',
      aiSettings: loadInitialAiSettings(),
      settingsModalOpen: false,

      setAvailableTranslators: (ids) =>
        set((state) => {
          const validAvailable = ids.length > 0 ? ids : DEFAULT_AVAILABLE_TRANSLATORS
          const sanitized = sanitizeTranslators(
            state.activeTranslators,
            state.primaryTranslator,
            validAvailable,
          )
          return {
            availableTranslators: validAvailable,
            activeTranslators: sanitized.activeTranslators,
            primaryTranslator: sanitized.primaryTranslator,
          }
        }),

      setPrimaryTranslator: (id) =>
        set((state) => {
          if (!state.availableTranslators.includes(id)) {
            return state
          }
          const availableActive = state.activeTranslators.filter((item) =>
            state.availableTranslators.includes(item),
          )
          return {
            primaryTranslator: id,
            activeTranslators: availableActive.includes(id)
              ? availableActive
              : [...availableActive, id],
          }
        }),

      toggleTranslator: (id) =>
        set((state) => {
          if (!state.availableTranslators.includes(id)) {
            return state
          }
          const availableActive = state.activeTranslators.filter((item) =>
            state.availableTranslators.includes(item),
          )
          const isActive = availableActive.includes(id)
          if (isActive) {
            if (availableActive.length <= 1) {
              return state
            }
            const nextActive = availableActive.filter((item) => item !== id)
            const nextPrimary =
              state.primaryTranslator === id || !nextActive.includes(state.primaryTranslator)
                ? nextActive[0]
                : state.primaryTranslator
            return {
              activeTranslators: nextActive,
              primaryTranslator: nextPrimary,
            }
          }
          const nextActive = [...availableActive, id]
          const nextPrimary = nextActive.includes(state.primaryTranslator)
            ? state.primaryTranslator
            : nextActive[0]
          return {
            activeTranslators: nextActive,
            primaryTranslator: nextPrimary,
          }
        }),

      selectAllTranslators: () =>
        set((state) => {
          const nextActive = [...state.availableTranslators]
          const nextPrimary = nextActive.includes(state.primaryTranslator)
            ? state.primaryTranslator
            : nextActive[0]
          return {
            activeTranslators: nextActive,
            primaryTranslator: nextPrimary,
          }
        }),

      setShowArabic: (show) => set({ showArabic: show }),
      toggleShowArabic: () => set((state) => ({ showArabic: !state.showArabic })),
      setArabicFontSize: (size) => set({ arabicFontSize: size }),
      setExpandAllTranslationsByDefault: (value) =>
        set({ expandAllTranslationsByDefault: value }),
      setSidebarCollapsed: (value) => set({ sidebarCollapsed: value }),
      toggleSidebarCollapsed: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

      setAiTranslationScope: (scope) => set({ aiTranslationScope: scope }),

      setAiSettings: (patch) =>
        set((state) => {
          const next = { ...state.aiSettings, ...patch }
          try {
            localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(next))
          } catch {
            return { aiSettings: next }
          }
          return { aiSettings: next }
        }),

      setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
    }),
    {
      name: 'beyyine-settings-v1',
      version: 2,
      migrate: (persistedState, version) => {
        const persisted = (persistedState ?? {}) as {
          primaryTranslator: TranslatorId
          activeTranslators: TranslatorId[]
          showArabic: boolean
          arabicFontSize: ArabicFontSize
          expandAllTranslationsByDefault: boolean
          sidebarCollapsed: boolean
          aiTranslationScope: AiTranslationScope
        }
        if (version < 2 && Array.isArray(persisted.activeTranslators)) {
          const next = [...persisted.activeTranslators]
          if (
            persisted.activeTranslators.length === 6 &&
            !next.includes('abdulaziz_bayindir')
          ) {
            next.push('abdulaziz_bayindir')
          }
          if (
            (persisted.activeTranslators.length === 6 ||
              persisted.activeTranslators.length === 7) &&
            !next.includes('saban_piris')
          ) {
            next.push('saban_piris')
          }
          return { ...persisted, activeTranslators: next }
        }
        return persisted
      },
      partialize: (state) => ({
        primaryTranslator: state.primaryTranslator,
        activeTranslators: state.activeTranslators,
        showArabic: state.showArabic,
        arabicFontSize: state.arabicFontSize,
        expandAllTranslationsByDefault: state.expandAllTranslationsByDefault,
        sidebarCollapsed: state.sidebarCollapsed,
        aiTranslationScope: state.aiTranslationScope,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<SettingsState>
        const merged = {
          ...currentState,
          ...persisted,
          availableTranslators: currentState.availableTranslators,
        }
        const sanitized = sanitizeTranslators(
          merged.activeTranslators,
          merged.primaryTranslator,
          merged.availableTranslators,
        )
        return {
          ...merged,
          activeTranslators: sanitized.activeTranslators,
          primaryTranslator: sanitized.primaryTranslator,
        }
      },
    },
  ),
)
