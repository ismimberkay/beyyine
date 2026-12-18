const STOP_WORDS = new Set<string>([
  'mı',
  'mi',
  'mu',
  'mü',
  'mıdır',
  'midir',
  'mudur',
  'müdür',
  'ne',
  'nasıl',
  'nedir',
  'nelerdir',
  'göre',
  'kuranda',
  'kuran',
  'ayet',
  'hakkında',
  'ilgili',
  'var',
  'yok',
  'bozar',
  'caiz',
  'günah',
  'sevap',
  'ile',
  've',
  'veya',
  'için',
  'bir',
  'bu',
  'şu',
  'da',
  'de',
  'ki',
])

const SUFFIXES = [
  'ları',
  'leri',
  'ndan',
  'nden',
  'dan',
  'den',
  'tan',
  'ten',
  'nda',
  'nde',
  'lar',
  'ler',
  'lik',
  'lık',
  'luk',
  'lük',
  'nın',
  'nin',
  'nun',
  'nün',
  'in',
  'ın',
  'un',
  'ün',
  'da',
  'de',
  'ta',
  'te',
  'yı',
  'yi',
  'yu',
  'yü',
  'nı',
  'ni',
  'nu',
  'nü',
  'i',
  'ı',
  'u',
  'ü',
]

export function foldTurkish(input: string): string {
  return input
    .replaceAll('İ', 'i')
    .replaceAll('I', 'ı')
    .replaceAll('Ş', 'ş')
    .replaceAll('Ğ', 'ğ')
    .replaceAll('Ü', 'ü')
    .replaceAll('Ö', 'ö')
    .replaceAll('Ç', 'ç')
    .replaceAll('Â', 'a')
    .replaceAll('Î', 'i')
    .replaceAll('Û', 'u')
    .replaceAll('â', 'a')
    .replaceAll('î', 'i')
    .replaceAll('û', 'u')
    .toLowerCase()
}

export function toAsciiTurkish(input: string): string {
  return foldTurkish(input)
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
}

export function stemTurkishWord(token: string): string {
  const folded = foldTurkish(token)
  if (folded.length <= 3) {
    return folded
  }
  for (const suffix of SUFFIXES) {
    if (folded.endsWith(suffix) && folded.length - suffix.length >= 3) {
      return folded.slice(0, folded.length - suffix.length)
    }
  }
  return folded
}

export function normalizeToken(token: string): string {
  const cleaned = foldTurkish(token).replace(/[^\p{L}\p{N}-]/gu, '').trim()
  if (!cleaned || STOP_WORDS.has(cleaned)) {
    return ''
  }
  const stemmed = stemTurkishWord(cleaned)
  if (!stemmed || STOP_WORDS.has(stemmed)) {
    return ''
  }
  return stemmed
}

export function tokenizeTurkish(text: string): string[] {
  const rawParts = foldTurkish(text).split(/[\s,.;:!?()[\]{}"'’‘/\\]+/u)
  const seen = new Set<string>()
  const result: string[] = []
  for (const part of rawParts) {
    const normalized = normalizeToken(part)
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized)
      result.push(normalized)
    }
  }
  return result
}

export function isTurkishStopWord(token: string): boolean {
  return STOP_WORDS.has(foldTurkish(token).trim())
}

export function hasArabicScript(input: string): boolean {
  return /[\u0600-\u06FF]/.test(input)
}

export function normalizeArabicRoot(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\s\-‐‑‒–—]+/g, '')
    .trim()
}
