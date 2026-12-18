export type AiProviderType = 'none' | 'gemini' | 'openrouter' | 'ollama'

export interface AiSettings {
  provider: AiProviderType
  apiKey: string
  model: string
  ollamaUrl: string
}
