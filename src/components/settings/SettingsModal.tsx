import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Eye, EyeOff, List, ShieldCheck, X, XCircle } from 'lucide-react'
import {
  listGeminiTextModels,
  synthesizeWithLlmDetails,
} from '../../services/ai/llm-client'
import { useSettingsStore, type ArabicFontSize } from '../../store/useSettingsStore'
import type { AiProviderType } from '../../types/ai'

const PROVIDER_OPTIONS: Array<{
  id: AiProviderType
  title: string
  subtitle: string
  defaultModel: string
}> = [
  {
    id: 'none',
    title: 'Kapalı (Sadece Arama & Prompt Kopyala)',
    subtitle: 'API anahtarı gerekmez; tek tıkla hazır prompt kopyalayabilirsiniz.',
    defaultModel: '',
  },
  {
    id: 'gemini',
    title: 'Google Gemini (Ücretsiz API)',
    subtitle: 'Google AI Studio üzerinden kredi kartsız ücretsiz anahtar.',
    defaultModel: 'gemini-3.5-flash-lite',
  },
  {
    id: 'openrouter',
    title: 'OpenRouter (:free Modeller)',
    subtitle: 'openrouter/free, Gemma 3 27B veya Llama 3.3 70B ücretsiz modeller.',
    defaultModel: 'openrouter/free',
  },
  {
    id: 'ollama',
    title: 'Ollama (Yerel / Offline)',
    subtitle: 'Kendi bilgisayarınızda tamamen çevrimdışı çalışır.',
    defaultModel: 'qwen2.5:7b',
  },
]

const GEMINI_PRESETS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
]

const OPENROUTER_PRESETS = [
  'openrouter/free',
  'google/gemma-3-27b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
]

export function SettingsModal() {
  const open = useSettingsStore((s) => s.settingsModalOpen)
  const setOpen = useSettingsStore((s) => s.setSettingsModalOpen)
  const aiSettings = useSettingsStore((s) => s.aiSettings)
  const setAiSettings = useSettingsStore((s) => s.setAiSettings)
  const showArabic = useSettingsStore((s) => s.showArabic)
  const arabicFontSize = useSettingsStore((s) => s.arabicFontSize)
  const expandAllByDefault = useSettingsStore((s) => s.expandAllTranslationsByDefault)
  const toggleShowArabic = useSettingsStore((s) => s.toggleShowArabic)
  const setArabicFontSize = useSettingsStore((s) => s.setArabicFontSize)
  const setExpandAllByDefault = useSettingsStore((s) => s.setExpandAllTranslationsByDefault)

  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [tab, setTab] = useState<'ai' | 'reading'>('ai')
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [listingModels, setListingModels] = useState(false)
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([])
  const [showDiscoveredModels, setShowDiscoveredModels] = useState(false)

  useEffect(() => {
    if (!open) {
      return
    }
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const getFocusable = (): HTMLElement[] => {
      if (!dialogRef.current) {
        return []
      }
      return Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
    }

    requestAnimationFrame(() => {
      const focusables = getFocusable()
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        dialogRef.current?.focus()
      }
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        return
      }
      if (event.key === 'Tab') {
        const focusables = getFocusable()
        if (focusables.length === 0) {
          event.preventDefault()
          return
        }
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey) {
          if (document.activeElement === first || !dialogRef.current?.contains(document.activeElement)) {
            event.preventDefault()
            last.focus()
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current?.contains(document.activeElement)
        ) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      const prev = previousFocusRef.current
      if (prev && document.contains(prev)) {
        prev.focus()
      }
    }
  }, [open, setOpen])

  if (!open) {
    return null
  }

  const handleSelectProvider = (provider: AiProviderType) => {
    const preset = PROVIDER_OPTIONS.find((item) => item.id === provider)
    setTestResult(null)
    setDiscoveredModels([])
    setShowDiscoveredModels(false)
    setAiSettings({
      provider,
      model: preset?.defaultModel || aiSettings.model,
    })
  }

  const handleToggleGeminiModels = async () => {
    if (showDiscoveredModels) {
      setShowDiscoveredModels(false)
      return
    }
    if (discoveredModels.length > 0) {
      setShowDiscoveredModels(true)
      return
    }
    setListingModels(true)
    setTestResult(null)
    try {
      const models = await listGeminiTextModels(aiSettings.apiKey)
      setDiscoveredModels(models)
      if (models.length === 0) {
        setShowDiscoveredModels(false)
        setTestResult({
          ok: false,
          message: 'Bu anahtar için uygun metin üretim modeli bulunamadı.',
        })
      } else {
        setShowDiscoveredModels(true)
      }
    } catch (error) {
      setShowDiscoveredModels(false)
      setTestResult({
        ok: false,
        message: error instanceof Error ? error.message : 'Modeller listelenemedi',
      })
    } finally {
      setListingModels(false)
    }
  }

  const handleTestConnection = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const reply = await synthesizeWithLlmDetails({
        settings: aiSettings,
        systemPrompt: 'Kısa cevap ver.',
        userPrompt: 'Sadece "Bağlantı başarılı" yaz.',
        timeoutMs: 12000,
      })
      if (aiSettings.provider === 'gemini' && reply.resolvedModel !== aiSettings.model) {
        setAiSettings({ model: reply.resolvedModel })
      }
      setTestResult({
        ok: true,
        message: `Bağlantı başarılı (Model: ${reply.resolvedModel})`,
      })
    } catch (error) {
      setTestResult({
        ok: false,
        message: error instanceof Error ? error.message : 'Bağlantı testi başarısız',
      })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        tabIndex={-1}
        className="relative z-10 flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#101318] shadow-2xl"
      >
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <h2 id="settings-modal-title" className="text-sm font-semibold text-[#EEF2F6]">
            AI &amp; Uygulama Ayarları
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="Ayarları kapat"
            aria-label="Ayarları kapat"
            className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-white/[0.07] bg-[#161B22] text-[#94A3B8] hover:text-[#EEF2F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="border-b border-white/[0.07] px-5 py-2.5">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-[#090B0E] p-1">
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`min-h-[32px] rounded-lg py-1.5 text-xs font-medium transition-colors ${
                tab === 'ai'
                  ? 'bg-[#161B22] text-[#EEF2F6]'
                  : 'text-[#8E9FB3] hover:text-[#EEF2F6]'
              }`}
            >
              AI Bağlantısı
            </button>
            <button
              type="button"
              onClick={() => setTab('reading')}
              className={`min-h-[32px] rounded-lg py-1.5 text-xs font-medium transition-colors ${
                tab === 'reading'
                  ? 'bg-[#161B22] text-[#EEF2F6]'
                  : 'text-[#8E9FB3] hover:text-[#EEF2F6]'
              }`}
            >
              Okuma Görünümü
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'ai' ? (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PROVIDER_OPTIONS.map((opt) => {
                  const selected = aiSettings.provider === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectProvider(opt.id)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-white/[0.07] bg-[#161B22]/70 hover:border-white/[0.14]'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#EEF2F6]">
                        {opt.title}
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                        {opt.subtitle}
                      </div>
                    </button>
                  )
                })}
              </div>

              {aiSettings.provider !== 'none' && (
                <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#161B22]/60 p-4">
                  {aiSettings.provider === 'ollama' ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#94A3B8]">
                        Ollama URL
                      </label>
                      <input
                        type="text"
                        value={aiSettings.ollamaUrl}
                        onChange={(e) => setAiSettings({ ollamaUrl: e.target.value })}
                        placeholder="http://localhost:11434"
                        className="w-full rounded-lg border border-white/[0.08] bg-[#101318] px-3 py-2 font-mono text-base text-[#EEF2F6] sm:text-xs"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-[#94A3B8]">
                        API Anahtarı
                      </label>
                      <div className="relative flex items-center">
                        <input
                          type={showKey ? 'text' : 'password'}
                          value={aiSettings.apiKey}
                          onChange={(e) => {
                            setDiscoveredModels([])
                            setShowDiscoveredModels(false)
                            setAiSettings({ apiKey: e.target.value })
                          }}
                          placeholder={
                            aiSettings.provider === 'gemini' ? 'AIza... veya AQ....' : 'sk-or-v1-...'
                          }
                          className="w-full rounded-lg border border-white/[0.08] bg-[#101318] py-2 pl-3 pr-10 font-mono text-base text-[#EEF2F6] sm:text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((prev) => !prev)}
                          title={showKey ? 'API anahtarını gizle' : 'API anahtarını göster'}
                          aria-label={showKey ? 'API anahtarını gizle' : 'API anahtarını göster'}
                          className="absolute right-1 inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-[#8E9FB3] hover:bg-white/[0.05] hover:text-[#EEF2F6]"
                        >
                          {showKey ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-[#94A3B8]">
                        Model
                      </label>
                      {aiSettings.provider === 'gemini' && (
                        <button
                          type="button"
                          disabled={listingModels}
                          onClick={() => void handleToggleGeminiModels()}
                          className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#101318] px-2 py-0.5 text-[11px] text-[#94A3B8] transition-colors hover:border-emerald-500/30 hover:text-emerald-300 disabled:opacity-50"
                        >
                          <List className="h-3 w-3" />
                          {listingModels
                            ? 'Listeleniyor...'
                            : showDiscoveredModels
                              ? 'Modelleri Gizle'
                              : 'Mevcut Modelleri Listele'}
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={aiSettings.model}
                      onChange={(e) => setAiSettings({ model: e.target.value })}
                      className="w-full rounded-lg border border-white/[0.08] bg-[#101318] px-3 py-2 font-mono text-base text-[#EEF2F6] sm:text-xs"
                    />
                    {aiSettings.provider === 'gemini' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(showDiscoveredModels && discoveredModels.length > 0
                          ? discoveredModels
                          : GEMINI_PRESETS
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAiSettings({ model: preset })}
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                              aiSettings.model === preset
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/[0.07] bg-[#101318] text-[#94A3B8] hover:text-emerald-300'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    )}
                    {aiSettings.provider === 'openrouter' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {OPENROUTER_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAiSettings({ model: preset })}
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                              aiSettings.model === preset
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/[0.07] bg-[#101318] text-[#94A3B8] hover:text-emerald-300'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      disabled={testing}
                      onClick={() => void handleTestConnection()}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {testing ? 'Test Ediliyor...' : 'Bağlantıyı Test Et'}
                    </button>
                  </div>

                  {testResult && (
                    <div
                      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                        testResult.ok
                          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {testResult.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#0C0F14] p-4 text-xs leading-relaxed text-[#94A3B8]">
                <div className="font-semibold text-[#EEF2F6]">
                  {aiSettings.provider === 'gemini' && 'Google Gemini Ücretsiz Anahtar Nasıl Alınır?'}
                  {aiSettings.provider === 'openrouter' && 'OpenRouter Ücretsiz Anahtar Nasıl Alınır?'}
                  {aiSettings.provider === 'ollama' && 'Ollama Bilgisayarda Nasıl Kurulur?'}
                  {aiSettings.provider === 'none' && 'API Anahtarı Olmadan Nasıl Kullanılır?'}
                </div>

                {aiSettings.provider === 'gemini' && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                      >
                        aistudio.google.com/apikey
                      </a>{' '}
                      adresini açın ve normal Google (Gmail) hesabınızla giriş yapın.
                    </li>
                    <li>
                      Ekrandaki <strong className="text-[#EEF2F6]">Create API key</strong> (API anahtarı oluştur) butonuna tıklayın. Ücretsiz kullanım için kredi kartı gerekmez.
                    </li>
                    <li>
                      Oluşan uzun kodu kopyalayıp yukarıdaki <strong className="text-[#EEF2F6]">API Anahtarı</strong> kutusuna yapıştırın.
                    </li>
                    <li>
                      <strong className="text-[#EEF2F6]">Bağlantıyı Test Et</strong> butonuna basın; yeşil onay görünce arama sonuçlarında yapay zeka sentezini kullanabilirsiniz.
                    </li>
                  </ol>
                )}

                {aiSettings.provider === 'openrouter' && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      <a
                        href="https://openrouter.ai"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                      >
                        openrouter.ai
                      </a>{' '}
                      sitesine girip Google veya e-posta hesabınızla ücretsiz üye olun.
                    </li>
                    <li>
                      <a
                        href="https://openrouter.ai/keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                      >
                        openrouter.ai/keys
                      </a>{' '}
                      sayfasını açıp <strong className="text-[#EEF2F6]">Create Key</strong> butonuna tıklayın.
                    </li>
                    <li>
                      Anahtara bir isim verin (ör. <code className="font-mono text-[#EEF2F6]">Beyyine</code>), kredi limitini boş bırakıp oluşturun. Çıkan <code className="font-mono text-[#EEF2F6]">sk-or-v1-...</code> kodunu kopyalayıp yukarıya yapıştırın.
                    </li>
                    <li>
                      Model olarak <code className="font-mono text-emerald-300">openrouter/free</code> veya sonu <code className="font-mono text-emerald-300">:free</code> ile biten ücretsiz bir modeli seçip <strong className="text-[#EEF2F6]">Bağlantıyı Test Et</strong> butonuna basın (kart gerekmez).
                    </li>
                  </ol>
                )}

                {aiSettings.provider === 'ollama' && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>
                      <a
                        href="https://ollama.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                      >
                        ollama.com
                      </a>{' '}
                      sitesinden programı indirip bilgisayarınıza normal bir uygulama gibi kurun.
                    </li>
                    <li>
                      Bilgisayarınızda Terminal / PowerShell açıp{' '}
                      <code className="font-mono text-emerald-300">ollama pull qwen2.5:7b</code>{' '}
                      yazarak Enter&apos;a basın (model bir kez bilgisayarınıza indirilir).
                    </li>
                    <li>
                      Tarayıcının erişebilmesi için PowerShell&apos;de{' '}
                      <code className="font-mono text-emerald-300">$env:OLLAMA_ORIGINS=&quot;*&quot;; ollama serve</code>{' '}
                      (Mac/Linux: <code className="font-mono text-emerald-300">OLLAMA_ORIGINS=&quot;*&quot; ollama serve</code>) komutunu çalıştırın.
                    </li>
                    <li>
                      Yukarıdaki <strong className="text-[#EEF2F6]">Bağlantıyı Test Et</strong> butonuna tıklayın.
                    </li>
                  </ol>
                )}

                {aiSettings.provider === 'none' && (
                  <ol className="list-decimal space-y-1.5 pl-4">
                    <li>Hiçbir hesap açmadan veya anahtar almadan Beyyine&apos;de arama yapabilirsiniz.</li>
                    <li>Arama sonuçlarının üstündeki <strong className="text-[#EEF2F6]">Hazır AI Promptunu Kopyala</strong> butonuna tıklayın.</li>
                    <li>Kullandığınız herhangi bir ücretsiz sohbete (ChatGPT, Gemini, Claude) yapıştırıp gönderin; sadece ilgili ayetlere dayalı yanıt alırsınız.</li>
                  </ol>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#8E9FB3]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  API anahtarınız sunucuya gönderilmez; yalnızca tarayıcınızda
                  (LocalStorage) saklanır.
                </span>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#161B22]/60 p-3.5">
                <div>
                  <div className="text-xs font-medium text-[#EEF2F6]">
                    Arapça Ayet Metni
                  </div>
                  <div className="text-[11px] text-[#8E9FB3]">
                    Ayet kartlarında Arapça hat gösterimi
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showArabic}
                  onClick={toggleShowArabic}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                    showArabic
                      ? 'border-emerald-500/40 bg-emerald-500/25'
                      : 'border-white/[0.1] bg-[#101318]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                      showArabic
                        ? 'translate-x-4 bg-emerald-400'
                        : 'translate-x-1 bg-[#64748B]'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#161B22]/60 p-3.5">
                <div className="text-xs font-medium text-[#EEF2F6]">
                  Arapça Yazı Boyutu
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['sm', 'md', 'lg'] as ArabicFontSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setArabicFontSize(size)}
                      className={`rounded-lg border py-1.5 text-xs font-medium ${
                        arabicFontSize === size
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/[0.07] bg-[#101318] text-[#94A3B8]'
                      }`}
                    >
                      {size === 'sm' ? 'Küçük' : size === 'md' ? 'Orta' : 'Büyük'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#161B22]/60 p-3.5">
                <div>
                  <div className="text-xs font-medium text-[#EEF2F6]">
                    Tüm Mealleri Varsayılan Açık Göster
                  </div>
                  <div className="text-[11px] text-[#8E9FB3]">
                    Kapatıldığında yalnızca birincil meal açık görünür
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={expandAllByDefault}
                  onClick={() => setExpandAllByDefault(!expandAllByDefault)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                    expandAllByDefault
                      ? 'border-emerald-500/40 bg-emerald-500/25'
                      : 'border-white/[0.1] bg-[#101318]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
                      expandAllByDefault
                        ? 'translate-x-4 bg-emerald-400'
                        : 'translate-x-1 bg-[#64748B]'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
