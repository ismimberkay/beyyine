import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, RefreshCw, Settings2, Sparkles } from 'lucide-react'
import { synthesizeWithLlm } from '../../services/ai/llm-client'
import { buildQuranOnlyPrompt } from '../../services/ai/prompt-builder'
import { useSearchStore } from '../../store/useSearchStore'
import { useSettingsStore } from '../../store/useSettingsStore'
import type { AiProviderType } from '../../types/ai'

const PROVIDER_LABELS: Record<AiProviderType, string> = {
  none: 'Kapalı',
  gemini: 'Gemini',
  openrouter: 'OpenRouter',
  ollama: 'Ollama',
}

function renderInlineFormatting(
  line: string,
  onCiteClick: (verseKey: string) => void,
): ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\[\d{1,3}:\d{1,3}\])/g
  const parts = line.split(tokenRegex)

  return parts.map((part, idx) => {
    const citationMatch = part.match(/^\[(\d{1,3}:\d{1,3})\]$/)
    if (citationMatch) {
      const verseKey = citationMatch[1]
      return (
        <button
          key={`${idx}-${verseKey}`}
          type="button"
          onClick={() => onCiteClick(verseKey)}
          className="mx-0.5 inline-flex items-center rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-sky-300 transition-colors hover:bg-sky-500/25"
        >
          [{verseKey}]
        </button>
      )
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${idx}-bold`} className="font-semibold text-[#EEF2F6]">
          {part.slice(2, -2)}
        </strong>
      )
    }

    return part
  })
}

function renderMarkdownBlocks(
  markdown: string,
  onCiteClick: (verseKey: string) => void,
): ReactNode {
  const lines = markdown.split('\n')
  const blocks: ReactNode[] = []
  let bulletBuffer: string[] = []

  const flushBullets = (keyPrefix: number) => {
    if (bulletBuffer.length === 0) {
      return
    }
    blocks.push(
      <ul key={`ul-${keyPrefix}`} className="list-disc space-y-1.5 pl-5 text-sm text-[#CBD5E1]">
        {bulletBuffer.map((item, idx) => (
          <li key={`li-${keyPrefix}-${idx}`} className="leading-relaxed">
            {renderInlineFormatting(item, onCiteClick)}
          </li>
        ))}
      </ul>,
    )
    bulletBuffer = []
  }

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushBullets(idx)
      return
    }
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/)
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1])
      return
    }
    flushBullets(idx)
    blocks.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed text-[#CBD5E1]">
        {renderInlineFormatting(trimmed, onCiteClick)}
      </p>,
    )
  })

  flushBullets(lines.length)
  return <div className="space-y-2.5">{blocks}</div>
}

export function AiSynthesisPanel() {
  const query = useSearchStore((s) => s.query)
  const results = useSearchStore((s) => s.results)
  const activeAiAnswer = useSearchStore((s) => s.activeAiAnswer)
  const setCachedAiAnswer = useSearchStore((s) => s.setCachedAiAnswer)
  const setInspectedVerseKey = useSearchStore((s) => s.setInspectedVerseKey)

  const aiSettings = useSettingsStore((s) => s.aiSettings)
  const primaryTranslator = useSettingsStore((s) => s.primaryTranslator)
  const activeTranslators = useSettingsStore((s) => s.activeTranslators)
  const setSettingsModalOpen = useSettingsStore((s) => s.setSettingsModalOpen)

  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    abortRef.current?.abort()
    setError(null)
    setLoading(false)
  }, [query])

  const orderedTranslators = useMemo(() => {
    const rest = activeTranslators.filter((id) => id !== primaryTranslator)
    return activeTranslators.includes(primaryTranslator)
      ? [primaryTranslator, ...rest]
      : activeTranslators
  }, [activeTranslators, primaryTranslator])

  const builtPrompt = useMemo(() => {
    if (!query.trim() || results.length === 0) {
      return null
    }
    return buildQuranOnlyPrompt({
      query,
      results,
      translators: orderedTranslators,
      maxVerses: 12,
    })
  }, [orderedTranslators, query, results])

  if (!query.trim() || results.length === 0 || !builtPrompt) {
    return null
  }

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(builtPrompt.combinedCopyText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2600)
    } catch {
      return
    }
  }

  const handleSynthesize = async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)

    try {
      const response = await synthesizeWithLlm({
        settings: aiSettings,
        systemPrompt: builtPrompt.systemPrompt,
        userPrompt: builtPrompt.userPrompt,
        signal: controller.signal,
      })
      setCachedAiAnswer(query, response)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Sentezleme sırasında beklenmeyen bir hata oluştu.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#101318]/90 p-4 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-[#EEF2F6]">
            Salt Kur&apos;an AI Sentezi
          </span>
          {aiSettings.provider !== 'none' && (
            <span className="rounded-md border border-white/[0.08] bg-[#161B22] px-2 py-0.5 font-mono text-[11px] text-emerald-300">
              {PROVIDER_LABELS[aiSettings.provider]}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {aiSettings.provider !== 'none' && !activeAiAnswer && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSynthesize()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? 'Ayetlerle Sentezleniyor...' : 'Ayetlerle Sentezle (Salt Kur’an AI)'}
            </button>
          )}

          {aiSettings.provider !== 'none' && activeAiAnswer && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSynthesize()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#161B22] px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:border-emerald-500/30 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Yenileniyor...' : 'Yeniden Üret'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#161B22] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-white/[0.15] hover:text-[#EEF2F6]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">
                  Kopyalandı! İstediğin ücretsiz AI sohbetine yapıştırabilirsin
                </span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>
                  {aiSettings.provider === 'none'
                    ? 'Hazır AI Promptunu Kopyala'
                    : 'Hazır Promptu Kopyala'}
                </span>
              </>
            )}
          </button>

          {aiSettings.provider === 'none' && (
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Ücretsiz AI Bağla
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="rounded-md border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 font-medium text-amber-200 hover:bg-amber-400/20"
          >
            Hazır Promptu Kopyala
          </button>
        </div>
      )}

      {activeAiAnswer && (
        <div className="mt-3.5 rounded-xl border border-white/[0.07] bg-[#0C0F14] p-4">
          {renderMarkdownBlocks(activeAiAnswer, (verseKey) =>
            setInspectedVerseKey(verseKey, 'context'),
          )}
        </div>
      )}
    </section>
  )
}
