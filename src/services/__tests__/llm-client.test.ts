import { describe, expect, it } from 'vitest'
import { filterGeminiTextModels, parseVerseDiscoveryJson } from '../ai/llm-client'

describe('filterGeminiTextModels', () => {
  it('filters out tts, audio, image, embedding, and non-text models while ranking text models', () => {
    const rawModels = [
      {
        name: 'models/gemini-2.5-flash-preview-tts',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemini-2.5-flash-native-audio-dialog',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemini-2.5-flash-image',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/text-embedding-004',
        supportedGenerationMethods: ['embedContent'],
      },
      {
        name: 'models/imagen-3.0-generate-002',
        supportedGenerationMethods: ['predict'],
      },
      {
        name: 'models/gemini-2.5-pro',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemini-2.5-flash',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemini-3.5-flash-lite',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemini-3.5-transcribe',
        supportedGenerationMethods: ['generateContent'],
      },
      {
        name: 'models/gemma-3-27b-it',
        supportedGenerationMethods: ['generateContent'],
      },
    ]

    const filtered = filterGeminiTextModels(rawModels)

    expect(filtered).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemma-3-27b-it',
    ])
    expect(filtered).not.toContain('gemini-2.5-flash-preview-tts')
    expect(filtered).not.toContain('gemini-2.5-flash-image')
    expect(filtered).not.toContain('gemini-3.5-transcribe')
    expect(filtered).not.toContain('text-embedding-004')
  })
})

describe('parseVerseDiscoveryJson', () => {
  it('parses raw JSON, strips markdown fences, deduplicates, and filters invalid keys', () => {
    const fenced = [
      '```json',
      '{"verseKeys":["4:43","[5:6]","4:43","999:1","0:5","invalid","2:219"],"keywords":["sarhoş","abdest","sarhoş","a"]}',
      '```',
    ].join('\n')

    const parsed = parseVerseDiscoveryJson(fenced)
    expect(parsed.verseKeys).toEqual(['4:43', '5:6', '2:219'])
    expect(parsed.keywords).toEqual(['sarhoş', 'abdest'])
  })

  it('recovers canonical verse keys even when model adds prose around JSON or omits JSON', () => {
    const prose = 'İlgili ayetler şunlardır: 21:30 ve 24:45 ayrıca 999:99 geçersiz.'
    const parsed = parseVerseDiscoveryJson(prose)
    expect(parsed.verseKeys).toEqual(['21:30', '24:45'])
  })
})
