import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import type { SurahMeta, TranslatorId, VerseRecord, WordMorphology } from '../src/types/quran'

const TRANSLATOR_IDS: TranslatorId[] = [
  'edip_yuksel',
  'erhan_aktas',
  'yasar_nuri_ozturk',
  'abdulaziz_bayindir',
  'hubeyb_ondes',
  'bayraktar_bayrakli',
  'mehmet_okuyan',
  'saban_piris',
]

const AUTHOR_NAME_MATCHERS: Record<TranslatorId, string[]> = {
  edip_yuksel: ['edip yuksel'],
  erhan_aktas: ['erhan aktas'],
  yasar_nuri_ozturk: ['yasar nuri ozturk'],
  abdulaziz_bayindir: ['abdulaziz bayindir', 'suleymaniye vakfi'],
  hubeyb_ondes: ['hubeyb ondes'],
  bayraktar_bayrakli: ['bayraktar bayrakli'],
  mehmet_okuyan: ['mehmet okuyan'],
  saban_piris: ['saban piris', 'shaban'],
}

const SURAH_NAMES_TR: Array<[string, string, number, number]> = [
  ['Fatiha', 'الفاتحة', 7, 5],
  ['Bakara', 'البقرة', 286, 87],
  ['Al-i İmran', 'آل عمران', 200, 89],
  ['Nisa', 'النساء', 176, 92],
  ['Maide', 'المائدة', 120, 112],
  ['Enam', 'الأنعام', 165, 55],
  ['Araf', 'الأعراف', 206, 39],
  ['Enfal', 'الأنفال', 75, 88],
  ['Tevbe', 'التوبة', 129, 113],
  ['Yunus', 'يونس', 109, 51],
  ['Hud', 'هود', 123, 52],
  ['Yusuf', 'يوسف', 111, 53],
  ['Rad', 'الرعد', 43, 96],
  ['İbrahim', 'إبراهيم', 52, 72],
  ['Hicr', 'الحجر', 99, 54],
  ['Nahl', 'النحل', 128, 70],
  ['İsra', 'الإسراء', 111, 50],
  ['Kehf', 'الكهف', 110, 69],
  ['Meryem', 'مريم', 98, 44],
  ['Taha', 'طه', 135, 45],
  ['Enbiya', 'الأنبياء', 112, 73],
  ['Hac', 'الحج', 78, 103],
  ['Müminun', 'المؤمنون', 118, 74],
  ['Nur', 'النور', 64, 102],
  ['Furkan', 'الفرقان', 77, 42],
  ['Şuara', 'الشعراء', 227, 47],
  ['Neml', 'النمل', 93, 48],
  ['Kasas', 'القصص', 88, 49],
  ['Ankebut', 'العنكبوت', 69, 85],
  ['Rum', 'الروم', 60, 84],
  ['Lokman', 'لقمان', 34, 57],
  ['Secde', 'السجدة', 30, 75],
  ['Ahzab', 'الأحزاب', 73, 90],
  ['Sebe', 'سبأ', 54, 58],
  ['Fatır', 'فاطر', 45, 43],
  ['Yasin', 'يس', 83, 41],
  ['Saffat', 'الصافات', 182, 56],
  ['Sad', 'ص', 88, 38],
  ['Zümer', 'الزمر', 75, 59],
  ['Mümin', 'غافر', 85, 60],
  ['Fussilet', 'فصلت', 54, 61],
  ['Şura', 'الشورى', 53, 62],
  ['Zuhruf', 'الزخرف', 89, 63],
  ['Duhan', 'الدخان', 59, 64],
  ['Casiye', 'الجاثية', 37, 65],
  ['Ahkaf', 'الأحقاف', 35, 66],
  ['Muhammed', 'محمد', 38, 95],
  ['Fetih', 'الفتح', 29, 111],
  ['Hucurat', 'الحجرات', 18, 106],
  ['Kaf', 'ق', 45, 34],
  ['Zariyat', 'الذاريات', 60, 67],
  ['Tur', 'الطور', 49, 76],
  ['Necm', 'النجم', 62, 23],
  ['Kamer', 'القمر', 55, 37],
  ['Rahman', 'الرحمن', 78, 97],
  ['Vakıa', 'الواقعة', 96, 46],
  ['Hadid', 'الحديد', 29, 94],
  ['Mücadele', 'المجادلة', 22, 105],
  ['Haşr', 'الحشر', 24, 101],
  ['Mümtehine', 'الممتحنة', 13, 91],
  ['Saf', 'الصف', 14, 109],
  ['Cuma', 'الجمعة', 11, 110],
  ['Münafikun', 'المنافقون', 11, 104],
  ['Tegabün', 'التغابن', 18, 108],
  ['Talak', 'الطلاق', 12, 99],
  ['Tahrim', 'التحريم', 12, 107],
  ['Mülk', 'الملك', 30, 77],
  ['Kalem', 'القلم', 52, 2],
  ['Hakka', 'الحاقة', 52, 78],
  ['Mearic', 'المعارج', 44, 79],
  ['Nuh', 'نوح', 28, 71],
  ['Cin', 'الجن', 28, 40],
  ['Müzzemmil', 'المزمل', 20, 3],
  ['Müddessir', 'المدثر', 56, 4],
  ['Kıyamet', 'القيامة', 40, 31],
  ['İnsan', 'الإنسان', 31, 98],
  ['Mürselat', 'المرسلات', 50, 33],
  ['Nebe', 'النبأ', 40, 80],
  ['Naziat', 'النازعات', 46, 81],
  ['Abese', 'عبس', 42, 24],
  ['Tekvir', 'التكوير', 29, 7],
  ['İnfitar', 'الانفطار', 19, 82],
  ['Mutaffifin', 'المطففين', 36, 86],
  ['İnşikak', 'الانشقاق', 25, 83],
  ['Büruc', 'البروج', 22, 27],
  ['Tarık', 'الطارق', 17, 36],
  ['Ala', 'الأعلى', 19, 8],
  ['Gaşiye', 'الغاشية', 26, 68],
  ['Fecr', 'الفجر', 30, 10],
  ['Beled', 'البلد', 20, 35],
  ['Şems', 'الشمس', 15, 26],
  ['Leyl', 'الليل', 21, 9],
  ['Duha', 'الضحى', 11, 11],
  ['İnşirah', 'الشرح', 8, 12],
  ['Tin', 'التين', 8, 28],
  ['Alak', 'العلق', 19, 1],
  ['Kadir', 'القدر', 5, 25],
  ['Beyyine', 'البينة', 8, 100],
  ['Zilzal', 'الزلزلة', 8, 93],
  ['Adiyat', 'العاديات', 11, 14],
  ['Karia', 'القارعة', 11, 30],
  ['Tekasür', 'التكاثر', 8, 16],
  ['Asr', 'العصر', 3, 13],
  ['Hümeze', 'الهمزة', 9, 32],
  ['Fil', 'الفيل', 5, 19],
  ['Kureyş', 'قريش', 4, 29],
  ['Maun', 'الماعون', 7, 17],
  ['Kevser', 'الكوثر', 3, 15],
  ['Kafirun', 'الكافرون', 6, 18],
  ['Nasr', 'النصر', 3, 114],
  ['Tebbet', 'المسد', 5, 6],
  ['İhlas', 'الإخلاص', 4, 22],
  ['Felak', 'الفلق', 5, 20],
  ['Nas', 'الناس', 6, 21],
]

const SEED_MORPHOLOGY: Record<string, WordMorphology[]> = {
  '1:1': [
    { position: 1, arabic: 'بِسْمِ', transliteration: 'bismi', root: 'س-م-و', glossTr: 'adıyla' },
    { position: 2, arabic: 'اللَّهِ', transliteration: 'llāhi', root: 'أ-ل-ه', glossTr: 'Allah’ın' },
    { position: 3, arabic: 'الرَّحْمَٰنِ', transliteration: 'r-raḥmāni', root: 'ر-ح-م', glossTr: 'Rahmân' },
    { position: 4, arabic: 'الرَّحِيمِ', transliteration: 'r-raḥīmi', root: 'ر-ح-م', glossTr: 'Rahîm' },
  ],
  '2:219': [
    { position: 1, arabic: 'يَسْأَلُونَكَ', transliteration: 'yasʾalūnaka', root: 'س-أ-ل', glossTr: 'sana soruyorlar' },
    { position: 2, arabic: 'عَنِ', transliteration: 'ʿani', glossTr: 'hakkında' },
    { position: 3, arabic: 'الْخَمْرِ', transliteration: 'l-khamri', root: 'خ-م-ر', glossTr: 'içki/sarhoş edici' },
    { position: 4, arabic: 'وَالْمَيْسِرِ', transliteration: 'wa-l-maysiri', root: 'ي-س-ر', glossTr: 've kumar' },
  ],
  '2:255': [
    { position: 1, arabic: 'اللَّهُ', transliteration: 'allāhu', root: 'أ-ل-ه', glossTr: 'Allah' },
    { position: 2, arabic: 'لَا', transliteration: 'lā', glossTr: 'yoktur' },
    { position: 3, arabic: 'إِلَٰهَ', transliteration: 'ilāha', root: 'أ-ل-ه', glossTr: 'ilah' },
    { position: 4, arabic: 'إِلَّا', transliteration: 'illā', glossTr: 'ancak' },
    { position: 5, arabic: 'هُوَ', transliteration: 'huwa', glossTr: 'O' },
    { position: 6, arabic: 'الْحَيُّ', transliteration: 'l-ḥayyu', root: 'ح-ي-ي', glossTr: 'diri olan' },
    { position: 7, arabic: 'الْقَيُّومُ', transliteration: 'l-qayyūmu', root: 'ق-و-م', glossTr: 'her şeyi ayakta tutan' },
  ],
  '4:43': [
    { position: 1, arabic: 'يَا', transliteration: 'yā', glossTr: 'ey' },
    { position: 2, arabic: 'أَيُّهَا', transliteration: 'ayyuhā', glossTr: 'olanlar' },
    { position: 3, arabic: 'الَّذِينَ', transliteration: 'lladhīna', glossTr: 'kimseler' },
    { position: 4, arabic: 'آمَنُوا', transliteration: 'āmanū', root: 'أ-م-ن', glossTr: 'iman edenler' },
    { position: 5, arabic: 'لَا', transliteration: 'lā', glossTr: 'etmeyin' },
    { position: 6, arabic: 'تَقْرَبُوا', transliteration: 'taqrabū', root: 'ق-ر-ب', glossTr: 'yaklaşmayın' },
    { position: 7, arabic: 'الصَّلَاةَ', transliteration: 'ṣ-ṣalāta', root: 'ص-ل-و', glossTr: 'namaza' },
    { position: 8, arabic: 'وَأَنتُمْ', transliteration: 'wa-antum', glossTr: 'siz iken' },
    { position: 9, arabic: 'سُكَارَىٰ', transliteration: 'sukārā', root: 'س-ك-ر', glossTr: 'sarhoş' },
  ],
  '5:90': [
    { position: 1, arabic: 'يَا', transliteration: 'yā', glossTr: 'ey' },
    { position: 2, arabic: 'أَيُّهَا', transliteration: 'ayyuhā', glossTr: 'olanlar' },
    { position: 3, arabic: 'الَّذِينَ', transliteration: 'lladhīna', glossTr: 'kimseler' },
    { position: 4, arabic: 'آمَنُوا', transliteration: 'āmanū', root: 'أ-م-ن', glossTr: 'iman edenler' },
    { position: 5, arabic: 'إِنَّمَا', transliteration: 'innamā', glossTr: 'ancak' },
    { position: 6, arabic: 'الْخَمْرُ', transliteration: 'l-khamru', root: 'خ-م-ر', glossTr: 'içki' },
    { position: 7, arabic: 'وَالْمَيْسِرُ', transliteration: 'wa-l-maysiru', root: 'ي-س-ر', glossTr: 've kumar' },
    { position: 8, arabic: 'رِجْسٌ', transliteration: 'rijsun', root: 'ر-ج-س', glossTr: 'pisliktir' },
  ],
  '112:1': [
    { position: 1, arabic: 'قُلْ', transliteration: 'qul', root: 'ق-و-ل', glossTr: 'de ki' },
    { position: 2, arabic: 'هُوَ', transliteration: 'huwa', glossTr: 'O' },
    { position: 3, arabic: 'اللَّهُ', transliteration: 'allāhu', root: 'أ-ل-ه', glossTr: 'Allah' },
    { position: 4, arabic: 'أَحَدٌ', transliteration: 'aḥadun', root: 'أ-ح-د', glossTr: 'birdir' },
  ],
}

const SEED_VERSES: Array<{
  surahId: number
  ayahNumber: number
  arabicText: string
  translations: Record<TranslatorId, string>
}> = [
  {
    surahId: 1,
    ayahNumber: 1,
    arabicText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    translations: {
      edip_yuksel: "Rahman ve Rahim ALLAH'ın ismiyle",
      erhan_aktas: "Rahman, Rahim Allah'ın adıyla.",
      yasar_nuri_ozturk: "Rahman ve Rahîm Allah'ın adıyla",
      abdulaziz_bayindir: 'İyiliği sonsuz, ikramı bol Allah’ın adıyla,',
      hubeyb_ondes: "Rahman ve Rahim olan Allah'ın adıyla.",
      bayraktar_bayrakli: "Rahmân ve Rahîm olan Allah'ın adıyla.",
      mehmet_okuyan: "Rahmân ve Rahîm Allah'ın adıyla.",
      saban_piris: "Rahman ve Rahim Allah’ın adıyla...",
    },
  },
  {
    surahId: 4,
    ayahNumber: 43,
    arabicText: 'يَا أَيُّهَا الَّذِينَ آمَنُوا لَا تَقْرَبُوا الصَّلَاةَ وَأَنتُمْ سُكَارَىٰ حَتَّىٰ تَعْلَمُوا مَا تَقُولُونَ',
    translations: {
      edip_yuksel: 'Ey inananlar, ne dediğinizi bilinceye dek sarhoş iken namaza yaklaşmayın.',
      erhan_aktas: 'Ey iman edenler! Ne dediğinizi bilinceye kadar sarhoşken namaza yaklaşmayın.',
      yasar_nuri_ozturk: 'Ey iman sahipleri! Sarhoş iken, ne dediğinizi bilinceye kadar namaza yaklaşmayın.',
      abdulaziz_bayindir: 'Ey inanıp güvenenler (müminler)! Sarhoş olduğunuzda ne dediğinizi bilinceye kadar; cünüp iken de seyir halinde olmanız dışında, yıkanıncaya kadar namaza yaklaşmayın.',
      hubeyb_ondes: 'Ey iman edenler, sarhoş iken ne dediğinizi bilinceye kadar namaza yaklaşmayın.',
      bayraktar_bayrakli: 'Ey iman edenler! Sarhoş iken ne söylediğinizi bilinceye kadar namaza yaklaşmayın.',
      mehmet_okuyan: 'Ey iman edenler! Sarhoş iken ne dediğinizi bilinceye kadar namaza yaklaşmayın.',
      saban_piris: 'Ey iman edenler! Sarhoş iken ne dediğinizi bilinceye dek namaza yaklaşmayın.',
    },
  },
  {
    surahId: 112,
    ayahNumber: 1,
    arabicText: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    translations: {
      edip_yuksel: "De ki: 'O ALLAH'tır, Bir'dir.'",
      erhan_aktas: "De ki: O, Allah'tır; tektir.",
      yasar_nuri_ozturk: "De ki: O, Allah'tır; Ahad'dır, tektir.",
      abdulaziz_bayindir: 'De ki: "ilâh Allah’tır! O, bir tektir.',
      hubeyb_ondes: "De ki: O Allah tektir.",
      bayraktar_bayrakli: "De ki: O Allah birdir.",
      mehmet_okuyan: "De ki: O, Allah'tır, tektir.",
      saban_piris: "De ki: O Allah birdir.",
    },
  },
]

function normalizeAscii(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeTranslationText(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\[\d+\]/g, '')
    .replace(/\(\*\)/g, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchJsonWithRetry<T>(
  url: string,
  headers: Record<string, string> = {},
  attempts = 3,
): Promise<T> {
  let lastError: unknown
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { headers })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`)
      }
      return (await response.json()) as T
    } catch (error) {
      lastError = error
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt))
      }
    }
  }
  throw lastError
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let nextIndex = 0

  async function runNext(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      results[current] = await worker(items[current])
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => runNext())
  await Promise.all(runners)
  return results
}

async function loadOverrides(
  overridesDir: string,
): Promise<Partial<Record<TranslatorId, Record<string, string>>>> {
  const overrides: Partial<Record<TranslatorId, Record<string, string>>> = {}
  for (const translatorId of TRANSLATOR_IDS) {
    const filePath = path.join(overridesDir, `${translatorId}.json`)
    if (existsSync(filePath)) {
      const raw = await readFile(filePath, 'utf8')
      const parsed = JSON.parse(raw) as Record<string, string>
      const cleaned: Record<string, string> = {}
      for (const [key, value] of Object.entries(parsed)) {
        cleaned[key] = normalizeTranslationText(String(value))
      }
      overrides[translatorId] = cleaned
    }
  }
  return overrides
}

function buildSurahsMeta(): SurahMeta[] {
  return SURAH_NAMES_TR.map(([nameTr, nameAr, ayahCount, revelationOrder], index) => ({
    id: index + 1,
    nameTr,
    nameAr,
    ayahCount,
    revelationOrder,
  }))
}

function extractRootTags(words: WordMorphology[] | undefined): string[] {
  if (!words || words.length === 0) {
    return []
  }
  const seen = new Set<string>()
  for (const word of words) {
    if (word.root) {
      seen.add(word.root)
    }
  }
  return Array.from(seen)
}

interface AcikKuranAuthor {
  id: number
  name: string
}

interface AcikKuranVerseTranslation {
  author?: { id: number; name?: string }
  text?: string
}

interface AcikKuranVerse {
  verse_number: number
  verse: string
  translations?: AcikKuranVerseTranslation[]
  translation?: { text?: string }
}

interface AcikKuranWord {
  sort_number?: number
  arabic?: string
  transcription?: string
  turkish?: string
  root?: { latin?: string; arabic?: string } | null
}

async function tryBuildFromAcikKuran(
  apiKey: string,
  surahs: SurahMeta[],
  overrides: Partial<Record<TranslatorId, Record<string, string>>>,
): Promise<{
  verses: VerseRecord[]
  morphology: Record<string, WordMorphology[]>
} | null> {
  const headers = { Authorization: `Bearer ${apiKey}` }
  try {
    const authorsRes = await fetchJsonWithRetry<{ data?: AcikKuranAuthor[] }>(
      'https://api.acikkuran.com/v1/authors',
      headers,
    )
    const authors = authorsRes.data ?? []
    const authorIdMap = new Map<TranslatorId, number>()

    for (const translatorId of TRANSLATOR_IDS) {
      const matchers = AUTHOR_NAME_MATCHERS[translatorId]
      const found = authors.find((author) => {
        const normalized = normalizeAscii(author.name)
        return matchers.some((matcher) => normalized.includes(matcher))
      })
      if (found) {
        authorIdMap.set(translatorId, found.id)
      }
    }

    const verses: VerseRecord[] = []
    const morphology: Record<string, WordMorphology[]> = {}

    const surahResults = await mapWithConcurrency(surahs, 4, async (surah) => {
      const res = await fetchJsonWithRetry<{ data?: { verses?: AcikKuranVerse[] } }>(
        `https://api.acikkuran.com/v1/surahs/${surah.id}`,
        headers,
      )
      return { surahId: surah.id, rawVerses: res.data?.verses ?? [] }
    })

    for (const { surahId, rawVerses } of surahResults) {
      for (const item of rawVerses) {
        const key = `${surahId}:${item.verse_number}`
        const translations = {} as Record<TranslatorId, string>

        for (const translatorId of TRANSLATOR_IDS) {
          const overrideText = overrides[translatorId]?.[key]
          if (overrideText) {
            translations[translatorId] = overrideText
            continue
          }
          const authorId = authorIdMap.get(translatorId)
          const matched = item.translations?.find((t) => t.author?.id === authorId)
          translations[translatorId] = matched?.text
            ? normalizeTranslationText(matched.text)
            : ''
        }

        const words = SEED_MORPHOLOGY[key]
        if (words) {
          morphology[key] = words
        }

        verses.push({
          key,
          surahId,
          ayahNumber: item.verse_number,
          arabicText: item.verse,
          translations,
          rootTags: extractRootTags(words),
        })
      }
    }

    const wordTargets = Object.keys(SEED_MORPHOLOGY)
    await mapWithConcurrency(wordTargets, 4, async (key) => {
      const [sId, vNum] = key.split(':')
      try {
        const wordsRes = await fetchJsonWithRetry<{ data?: AcikKuranWord[] }>(
          `https://api.acikkuran.com/v1/surahs/${sId}/verses/${vNum}/words`,
          headers,
        )
        const mapped: WordMorphology[] = (wordsRes.data ?? []).map((w, idx) => ({
          position: w.sort_number ?? idx + 1,
          arabic: w.arabic ?? '',
          transliteration: w.transcription ?? '',
          root: w.root?.arabic ?? w.root?.latin ?? undefined,
          glossTr: w.turkish ?? '',
        }))
        if (mapped.length > 0) {
          morphology[key] = mapped
        }
      } catch {
        return
      }
    })

    return { verses, morphology }
  } catch {
    return null
  }
}

interface AlQuranCloudResponse {
  data?: {
    surahs?: Array<{
      number: number
      ayahs: Array<{
        numberInSurah: number
        text: string
      }>
    }>
  }
}

interface FawazEditionResponse {
  quran?: Array<{
    chapter: number
    verse: number
    text: string
  }>
}

interface QuranEncResponse {
  result?: Array<{
    sura?: string | number
    aya?: string | number
    translation?: string
  }>
}

async function fetchQuranEncSabanPiris(): Promise<Map<string, string>> {
  const surahIds = Array.from({ length: 114 }, (_, i) => i + 1)
  const map = new Map<string, string>()
  try {
    const pages = await mapWithConcurrency(surahIds, 4, (surahId) =>
      fetchJsonWithRetry<QuranEncResponse>(
        `https://quranenc.com/api/v1/translation/sura/turkish_shaban/${surahId}`,
      ),
    )
    for (const page of pages) {
      for (const row of page.result ?? []) {
        if (row.sura !== undefined && row.aya !== undefined && row.translation) {
          map.set(
            `${Number(row.sura)}:${Number(row.aya)}`,
            normalizeTranslationText(row.translation),
          )
        }
      }
    }
  } catch {
    return map
  }
  return map
}

async function tryBuildFromOpenFeeds(
  overrides: Partial<Record<TranslatorId, Record<string, string>>>,
): Promise<{
  verses: VerseRecord[]
  morphology: Record<string, WordMorphology[]>
} | null> {
  try {
    const hasSabanOverride =
      overrides.saban_piris && Object.keys(overrides.saban_piris).length > 0
    const [arabicRes, edipRes, ozturkRes, sabanMap] = await Promise.all([
      fetchJsonWithRetry<AlQuranCloudResponse>(
        'https://api.alquran.cloud/v1/quran/quran-uthmani',
      ),
      fetchJsonWithRetry<FawazEditionResponse>(
        'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/tur-edipyuksel.json',
      ),
      fetchJsonWithRetry<FawazEditionResponse>(
        'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/tur-yasarnuriozturk.json',
      ),
      hasSabanOverride ? Promise.resolve(new Map<string, string>()) : fetchQuranEncSabanPiris(),
    ])

    const edipMap = new Map<string, string>()
    for (const row of edipRes.quran ?? []) {
      edipMap.set(`${row.chapter}:${row.verse}`, normalizeTranslationText(row.text))
    }

    const ozturkMap = new Map<string, string>()
    for (const row of ozturkRes.quran ?? []) {
      ozturkMap.set(`${row.chapter}:${row.verse}`, normalizeTranslationText(row.text))
    }

    const verses: VerseRecord[] = []
    const morphology: Record<string, WordMorphology[]> = { ...SEED_MORPHOLOGY }

    for (const surah of arabicRes.data?.surahs ?? []) {
      for (const ayah of surah.ayahs) {
        const key = `${surah.number}:${ayah.numberInSurah}`
        const translations: Record<TranslatorId, string> = {
          edip_yuksel: overrides.edip_yuksel?.[key] ?? edipMap.get(key) ?? '',
          erhan_aktas: overrides.erhan_aktas?.[key] ?? '',
          yasar_nuri_ozturk: overrides.yasar_nuri_ozturk?.[key] ?? ozturkMap.get(key) ?? '',
          abdulaziz_bayindir: overrides.abdulaziz_bayindir?.[key] ?? '',
          hubeyb_ondes: overrides.hubeyb_ondes?.[key] ?? '',
          bayraktar_bayrakli: overrides.bayraktar_bayrakli?.[key] ?? '',
          mehmet_okuyan: overrides.mehmet_okuyan?.[key] ?? '',
          saban_piris: overrides.saban_piris?.[key] ?? sabanMap.get(key) ?? '',
        }

        verses.push({
          key,
          surahId: surah.number,
          ayahNumber: ayah.numberInSurah,
          arabicText: ayah.text,
          translations,
          rootTags: extractRootTags(morphology[key]),
        })
      }
    }

    return verses.length > 0 ? { verses, morphology } : null
  } catch {
    return null
  }
}

function buildOfflineSeed(
  overrides: Partial<Record<TranslatorId, Record<string, string>>>,
): {
  verses: VerseRecord[]
  morphology: Record<string, WordMorphology[]>
} {
  const verses: VerseRecord[] = SEED_VERSES.map((entry) => {
    const key = `${entry.surahId}:${entry.ayahNumber}`
    const translations = {} as Record<TranslatorId, string>
    for (const translatorId of TRANSLATOR_IDS) {
      translations[translatorId] = overrides[translatorId]?.[key] ?? entry.translations[translatorId]
    }
    return {
      key,
      surahId: entry.surahId,
      ayahNumber: entry.ayahNumber,
      arabicText: entry.arabicText,
      translations,
      rootTags: extractRootTags(SEED_MORPHOLOGY[key]),
    }
  })

  return {
    verses,
    morphology: { ...SEED_MORPHOLOGY },
  }
}

async function main(): Promise<void> {
  const rootDir = process.cwd()
  const outDir = path.join(rootDir, 'public', 'data')
  const overridesDir = path.join(rootDir, 'scripts', 'raw-overrides')
  await mkdir(outDir, { recursive: true })

  const surahs = buildSurahsMeta()
  const overrides = await loadOverrides(overridesDir)
  const apiKey = process.env.ACIKKURAN_API_KEY?.trim()

  let result = apiKey ? await tryBuildFromAcikKuran(apiKey, surahs, overrides) : null
  let sourceLabel = 'acikkuran'

  if (!result) {
    result = await tryBuildFromOpenFeeds(overrides)
    sourceLabel = 'open-feeds'
  }

  if (!result) {
    result = buildOfflineSeed(overrides)
    sourceLabel = 'offline-seed'
  }

  await Promise.all([
    writeFile(path.join(outDir, 'surahs-meta.json'), JSON.stringify(surahs), 'utf8'),
    writeFile(path.join(outDir, 'quran-corpus.json'), JSON.stringify(result.verses), 'utf8'),
    writeFile(path.join(outDir, 'quran-morphology.json'), JSON.stringify(result.morphology), 'utf8'),
  ])

  const coverage: Record<string, string> = {}
  const totalVerses = result.verses.length || 1
  for (const translatorId of TRANSLATOR_IDS) {
    const filled = result.verses.filter(
      (v) => (v.translations[translatorId] ?? '').trim().length > 0,
    ).length
    coverage[translatorId] = `${filled}/${result.verses.length} (${((filled / totalVerses) * 100).toFixed(2)}%)`
  }

  console.log(
    JSON.stringify(
      {
        source: sourceLabel,
        surahs: surahs.length,
        verses: result.verses.length,
        morphologyEntries: Object.keys(result.morphology).length,
        coverage,
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
