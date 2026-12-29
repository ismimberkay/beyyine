import type { AiSettings } from '../../types/ai'
import { buildVerseDiscoveryPrompt } from './prompt-builder'

export interface LlmSynthesisParams {
  settings: AiSettings
  systemPrompt: string
  userPrompt: string
  signal?: AbortSignal
  timeoutMs?: number
}

export interface LlmSynthesisResult {
  text: string
  resolvedModel: string
}

export interface GeminiModelInfo {
  name?: string
  supportedGenerationMethods?: string[]
}

const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
]

const EXCLUDED_GEMINI_MODEL_SUBSTRINGS = [
  'tts',
  'audio',
  'image',
  'imagen',
  'veo',
  'embedding',
  'aqa',
  'robotics',
  'computer-use',
  'live',
  'vision-only',
  'transcribe',
  'customtools',
  'nano-banana',
]

const PREFERRED_MODEL_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite-preview',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
]

export function filterGeminiTextModels(models: GeminiModelInfo[]): string[] {
  const unique = new Set<string>()

  for (const model of models) {
    const rawName = model.name?.trim()
    if (!rawName) {
      continue
    }
    if (!model.supportedGenerationMethods?.includes('generateContent')) {
      continue
    }
    const stripped = rawName.replace(/^models\//, '')
    const lower = stripped.toLowerCase()
    if (!lower.startsWith('gemini-') && !lower.startsWith('gemma-')) {
      continue
    }
    if (EXCLUDED_GEMINI_MODEL_SUBSTRINGS.some((bad) => lower.includes(bad))) {
      continue
    }
    unique.add(stripped)
  }

  return Array.from(unique).sort((a, b) => {
    const aPref = PREFERRED_MODEL_ORDER.indexOf(a)
    const bPref = PREFERRED_MODEL_ORDER.indexOf(b)
    if (aPref !== -1 && bPref !== -1) {
      return aPref - bPref
    }
    if (aPref !== -1) {
      return -1
    }
    if (bPref !== -1) {
      return 1
    }
    const aFlash = a.toLowerCase().includes('flash') ? 0 : 1
    const bFlash = b.toLowerCase().includes('flash') ? 0 : 1
    if (aFlash !== bFlash) {
      return aFlash - bFlash
    }
    const aGemini = a.toLowerCase().startsWith('gemini-') ? 0 : 1
    const bGemini = b.toLowerCase().startsWith('gemini-') ? 0 : 1
    if (aGemini !== bGemini) {
      return aGemini - bGemini
    }
    return a.localeCompare(b)
  })
}

function parseApiErrorDetail(rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string; status?: string }
      message?: string
    }
    return parsed.error?.message || parsed.message || rawBody.slice(0, 180)
  } catch {
    return rawBody.slice(0, 180)
  }
}

function normalizeAiError(
  status: number,
  rawBody: string,
  provider: AiSettings['provider'],
): string {
  const detail = parseApiErrorDetail(rawBody)
  const lower = `${rawBody} ${detail}`.toLowerCase()

  if (provider === 'gemini') {
    const isInvalidKey =
      status === 401 ||
      status === 403 ||
      lower.includes('api_key_invalid') ||
      lower.includes('api key not valid') ||
      lower.includes('permission_denied')

    if (isInvalidKey) {
      return `Gemini API anahtarı geçersiz (HTTP ${status}): ${detail}`
    }
    if (status === 429 || lower.includes('quota') || lower.includes('rate')) {
      return `Gemini kota/hız limiti aşıldı (HTTP ${status}): ${detail}`
    }
    if (status === 400) {
      return `Gemini istek/model hatası (HTTP 400): ${detail}`
    }
    return `Gemini API hatası (HTTP ${status}): ${detail}`
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api key') ||
    lower.includes('unauthorized')
  ) {
    return `API anahtarı geçersiz veya eksik (HTTP ${status}): ${detail}`
  }
  if (status === 429 || lower.includes('rate limit') || lower.includes('quota')) {
    return `Ücretsiz kullanım limiti aşıldı (HTTP ${status}): ${detail}`
  }
  if (provider === 'ollama') {
    return `Yerel Ollama hatası (HTTP ${status}): ${detail}`
  }
  return `Yapay zeka yanıtı alınamadı (HTTP ${status}): ${detail}`
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort(new Error('TIMEOUT'))
  }, timeoutMs)
  const onExternalAbort = () => controller.abort(externalSignal?.reason)

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer)
      throw new DOMException('Aborted', 'AbortError')
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (err) {
    if (timedOut && !externalSignal?.aborted) {
      throw new Error('İstek zaman aşımına uğradı. Lütfen tekrar deneyin.')
    }
    throw err
  } finally {
    clearTimeout(timer)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const cleanModel = model.trim().replace(/^models\//, '') || 'gemini-3.5-flash-lite'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel,
  )}:generateContent`

  const payload: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
    },
  }

  if (systemPrompt.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemPrompt }],
    }
  }

  return fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    },
    timeoutMs,
    signal,
  )
}

export async function listGeminiTextModels(
  apiKey: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('Google Gemini API anahtarı girilmemiş.')
  }
  const response = await fetchWithTimeout(
    'https://generativelanguage.googleapis.com/v1beta/models',
    {
      headers: { 'x-goog-api-key': cleanKey },
    },
    10000,
    signal,
  )
  if (!response.ok) {
    const text = await response.text()
    throw new Error(normalizeAiError(response.status, text, 'gemini'))
  }
  const data = (await response.json()) as {
    models?: GeminiModelInfo[]
  }
  return filterGeminiTextModels(data.models ?? [])
}

function shouldRetryNextGeminiModel(status: number, bodyText: string): boolean {
  if (status === 404) {
    return true
  }
  if (status === 400 && bodyText.toLowerCase().includes('response modalities')) {
    return true
  }
  return false
}

function extractGeminiText(data: {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string; thought?: boolean }> }
  }>
}): string {
  const parts = data.candidates?.[0]?.content?.parts ?? []
  const answerParts = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text ?? '')
    .join('')
    .trim()
  if (answerParts) {
    return answerParts
  }
  return parts
    .map((p) => p.text ?? '')
    .join('')
    .trim()
}

export async function synthesizeWithLlmDetails({
  settings,
  systemPrompt,
  userPrompt,
  signal,
  timeoutMs = 25000,
}: LlmSynthesisParams): Promise<LlmSynthesisResult> {
  if (settings.provider === 'none') {
    throw new Error('Yapay zeka sağlayıcısı seçilmedi.')
  }

  if (settings.provider === 'gemini') {
    const apiKey = settings.apiKey.trim()
    if (!apiKey) {
      throw new Error('Google Gemini API anahtarı girilmemiş.')
    }

    const requestedModel =
      settings.model.trim().replace(/^models\//, '') || 'gemini-3.5-flash-lite'
    const presetCandidates = Array.from(
      new Set([requestedModel, ...GEMINI_FALLBACK_MODELS]),
    )
    const tried = new Set<string>()

    let lastResponse: Response | null = null
    let lastBodyText = ''
    let resolvedModel = requestedModel

    for (const candidate of presetCandidates) {
      tried.add(candidate)
      try {
        const res = await callGeminiModel(
          candidate,
          apiKey,
          systemPrompt,
          userPrompt,
          timeoutMs,
          signal,
        )
        if (res.ok) {
          lastResponse = res
          resolvedModel = candidate
          break
        }
        const errText = await res.text()
        lastResponse = res
        lastBodyText = errText
        if (!shouldRetryNextGeminiModel(res.status, errText)) {
          throw new Error(normalizeAiError(res.status, errText, 'gemini'))
        }
      } catch (err) {
        if (signal?.aborted) {
          throw err
        }
        if (err instanceof TypeError) {
          throw new Error(
            'Gemini API sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.',
          )
        }
        if (err instanceof Error && err.message.startsWith('Gemini')) {
          throw err
        }
        lastBodyText = 'İstek zaman aşımına uğradı'
      }
    }

    if (!lastResponse?.ok) {
      let discoveredModels: string[] = []
      try {
        discoveredModels = await listGeminiTextModels(apiKey, signal)
      } catch {
        discoveredModels = []
      }

      let extraAttempts = 0
      for (const candidate of discoveredModels) {
        if (tried.has(candidate) || extraAttempts >= 3) {
          continue
        }
        extraAttempts += 1
        tried.add(candidate)
        try {
          const res = await callGeminiModel(
            candidate,
            apiKey,
            systemPrompt,
            userPrompt,
            timeoutMs,
            signal,
          )
          if (res.ok) {
            lastResponse = res
            resolvedModel = candidate
            break
          }
          const errText = await res.text()
          lastResponse = res
          lastBodyText = errText
          if (!shouldRetryNextGeminiModel(res.status, errText)) {
            throw new Error(normalizeAiError(res.status, errText, 'gemini'))
          }
        } catch (err) {
          if (signal?.aborted) {
            throw err
          }
          if (err instanceof TypeError) {
            throw new Error(
              'Gemini API sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.',
            )
          }
          if (err instanceof Error && err.message.startsWith('Gemini')) {
            throw err
          }
          lastBodyText = 'İstek zaman aşımına uğradı'
        }
      }
    }

    if (!lastResponse) {
      throw new Error(
        `Gemini API yanıt vermedi (${lastBodyText || 'zaman aşımı'}). Farklı bir model seçin.`,
      )
    }

    if (!lastResponse.ok) {
      throw new Error(normalizeAiError(lastResponse.status, lastBodyText, 'gemini'))
    }

    const data = (await lastResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> }
      }>
    }
    const content = extractGeminiText(data)
    if (!content) {
      throw new Error('Gemini boş yanıt döndürdü.')
    }
    return { text: content, resolvedModel }
  }

  if (settings.provider === 'openrouter') {
    const model = settings.model.trim() || 'openrouter/free'
    const apiKey = settings.apiKey.trim()
    if (!apiKey) {
      throw new Error('OpenRouter API anahtarı girilmemiş.')
    }

    const response = await fetchWithTimeout(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      timeoutMs,
      signal,
    )

    if (!response.ok) {
      const text = await response.text()
      throw new Error(normalizeAiError(response.status, text, 'openrouter'))
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) {
      throw new Error('OpenRouter boş yanıt döndürdü.')
    }
    return { text: content, resolvedModel: model }
  }

  const baseUrl = (settings.ollamaUrl.trim() || 'http://localhost:11434').replace(
    /\/+$/,
    '',
  )
  const model = settings.model.trim() || 'qwen2.5:7b'

  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/api/chat`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      timeoutMs,
      signal,
    )

    if (!response.ok) {
      const text = await response.text()
      throw new Error(normalizeAiError(response.status, text, 'ollama'))
    }

    const data = (await response.json()) as { message?: { content?: string } }
    const content = data.message?.content?.trim()
    if (!content) {
      throw new Error('Ollama boş yanıt döndürdü.')
    }
    return { text: content, resolvedModel: model }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    if (error instanceof TypeError) {
      throw new Error(
        'Yerel Ollama sunucusuna ulaşılamadı. OLLAMA_ORIGINS="*" ollama serve ile başlatıldığından emin olun.',
      )
    }
    throw error
  }
}

export async function synthesizeWithLlm(params: LlmSynthesisParams): Promise<string> {
  const result = await synthesizeWithLlmDetails(params)
  return result.text
}

export interface VerseDiscoveryResult {
  verseKeys: string[]
  keywords: string[]
  resolvedModel: string
}

export function parseVerseDiscoveryJson(rawText: string): {
  verseKeys: string[]
  keywords: string[]
} {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  const jsonStart = stripped.indexOf('{')
  const jsonEnd = stripped.lastIndexOf('}')
  const candidate =
    jsonStart !== -1 && jsonEnd > jsonStart
      ? stripped.slice(jsonStart, jsonEnd + 1)
      : stripped

  let parsed: unknown
  try {
    parsed = JSON.parse(candidate)
  } catch {
    const fallbackMatches = rawText.match(/\b\d{1,3}:\d{1,3}\b/g) ?? []
    const fallbackKeys = Array.from(
      new Set(
        fallbackMatches.filter((key) => {
          const [s, a] = key.split(':').map(Number)
          return s >= 1 && s <= 114 && a >= 1 && a <= 286
        }),
      ),
    ).slice(0, 12)
    return { verseKeys: fallbackKeys, keywords: [] }
  }

  const obj = (parsed && typeof parsed === 'object' ? parsed : {}) as {
    verseKeys?: unknown
    keywords?: unknown
  }

  const rawKeys = Array.isArray(obj.verseKeys) ? obj.verseKeys : []
  const validKeys: string[] = []
  const seenKeys = new Set<string>()

  for (const item of rawKeys) {
    if (typeof item !== 'string') {
      continue
    }
    const clean = item.trim().replace(/^\[|\]$/g, '')
    if (!/^\d{1,3}:\d{1,3}$/.test(clean)) {
      continue
    }
    const [surahId, ayahNum] = clean.split(':').map(Number)
    if (surahId < 1 || surahId > 114 || ayahNum < 1 || ayahNum > 286) {
      continue
    }
    const canonical = `${surahId}:${ayahNum}`
    if (!seenKeys.has(canonical)) {
      seenKeys.add(canonical)
      validKeys.push(canonical)
      if (validKeys.length >= 12) {
        break
      }
    }
  }

  const rawKeywords = Array.isArray(obj.keywords) ? obj.keywords : []
  const keywords = Array.from(
    new Set(
      rawKeywords
        .filter((k): k is string => typeof k === 'string')
        .map((k) => k.trim())
        .filter((k) => k.length >= 2),
    ),
  ).slice(0, 8)

  return { verseKeys: validKeys, keywords }
}

export async function discoverVersesWithAi(
  query: string,
  settings: AiSettings,
  signal?: AbortSignal,
): Promise<VerseDiscoveryResult> {
  const { systemPrompt, userPrompt } = buildVerseDiscoveryPrompt(query)
  const response = await synthesizeWithLlmDetails({
    settings,
    systemPrompt,
    userPrompt,
    signal,
    timeoutMs: 20000,
  })
  const parsed = parseVerseDiscoveryJson(response.text)
  return {
    verseKeys: parsed.verseKeys,
    keywords: parsed.keywords,
    resolvedModel: response.resolvedModel,
  }
}
