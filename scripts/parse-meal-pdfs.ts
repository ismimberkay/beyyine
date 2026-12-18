import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { discoverPdfPaths, extractPageLines } from './inspect-pdfs'
import type { SurahMeta, TranslatorId } from '../src/types/quran'

type VerseMap = Record<string, string>

interface ParseReportRow {
  translatorId: TranslatorId
  source: string
  count: number
  coveragePct: string
  spotChecks: Record<string, string>
}

const ALL_TRANSLATORS: TranslatorId[] = [
  'edip_yuksel',
  'erhan_aktas',
  'yasar_nuri_ozturk',
  'abdulaziz_bayindir',
  'hubeyb_ondes',
  'bayraktar_bayrakli',
  'mehmet_okuyan',
]

const SPOT_KEYS = ['1:1', '2:255', '4:43', '5:6', '112:1']

function normalizeAscii(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('ğ', 'g')
    .replaceAll('ü', 'u')
    .replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('İ', 'i')
    .replaceAll('ö', 'o')
    .replaceAll('ç', 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeTurkishText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/\u00ad/g, '')
    .replace(/¸s/g, 'ş')
    .replace(/¸S/g, 'Ş')
    .replace(/¸c/g, 'ç')
    .replace(/¸C/g, 'Ç')
    .replace(/˘g/g, 'ğ')
    .replace(/˘G/g, 'Ğ')
    .replace(/˙I/g, 'İ')
    .replace(/[\uF000-\uF0FF\uFFFD]/g, '')
    .replace(/[\u00b9\u00b2\u00b3\u2070\u2074-\u2079]/g, '')
    .replace(/\{\d+\}/g, '')
    .replace(/\[\*\]/g, '')
    .replace(/\[\d+\]/g, '')
    .replace(/\(\*\)/g, '')
    .replace(/\*/g, '')
    .replace(/\s+([’'])/g, '$1')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+/g, ' ')
    .trim()
}

function joinWrappedLines(lines: string[]): string {
  let out = ''
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      continue
    }
    if (!out) {
      out = line
      continue
    }
    if (/[a-zçğıöşüA-ZÇĞİÖŞÜâîûÂÎÛ]\s*-\s*$/.test(out) && /^[a-zçğıöşüâîû]/.test(line)) {
      out = out.replace(/\s*-\s*$/, '') + line
    } else {
      out = `${out} ${line}`
    }
  }
  return normalizeTurkishText(out)
}

async function extractPageLinesFiltered(
  pdfDoc: Awaited<ReturnType<typeof getDocument>['promise']>,
  pageNum: number,
  shouldInclude: (str: string, fontSize: number) => boolean,
): Promise<string[]> {
  const page = await pdfDoc.getPage(pageNum)
  const content = await page.getTextContent()
  const rows = new Map<number, Array<{ x: number; str: string }>>()

  for (const item of content.items) {
    if (!('str' in item) || !item.str) {
      continue
    }
    const transform = item.transform as number[]
    const fontSize = Math.hypot(transform[0], transform[1])
    if (!shouldInclude(item.str, fontSize)) {
      continue
    }
    const x = transform[4]
    const y = Math.round(transform[5] / 2) * 2
    let bucketKey = y
    for (const existingY of rows.keys()) {
      if (Math.abs(existingY - y) <= 3) {
        bucketKey = existingY
        break
      }
    }
    const bucket = rows.get(bucketKey) ?? []
    bucket.push({ x, str: item.str })
    rows.set(bucketKey, bucket)
  }

  const sortedY = Array.from(rows.keys()).sort((a, b) => b - a)
  const lines: string[] = []
  for (const y of sortedY) {
    const items = rows.get(y)!.sort((a, b) => a.x - b.x)
    let line = ''
    for (let i = 0; i < items.length; i += 1) {
      const part = items[i].str
      if (i > 0 && !line.endsWith(' ') && !part.startsWith(' ')) {
        line += ' '
      }
      line += part
    }
    const trimmed = line.replace(/\s+/g, ' ').trim()
    if (trimmed) {
      lines.push(trimmed)
    }
  }
  return lines
}

async function extractAllPages(
  filePath: string,
  shouldInclude?: (str: string, fontSize: number) => boolean,
): Promise<string[][]> {
  const data = new Uint8Array(await readFile(filePath))
  const loadingTask = getDocument({
    data,
    verbosity: 0,
    useSystemFonts: true,
    isEvalSupported: false,
  })
  const pdfDoc = await loadingTask.promise
  const pages: string[][] = []
  for (let p = 1; p <= pdfDoc.numPages; p += 1) {
    pages.push(
      shouldInclude
        ? await extractPageLinesFiltered(pdfDoc, p, shouldInclude)
        : await extractPageLines(pdfDoc, p),
    )
  }
  await loadingTask.destroy()
  return pages
}

function isBismillahLine(line: string): boolean {
  const n = normalizeAscii(line)
  if (n.length > 90) {
    return false
  }
  return (
    n === 'bismillahirrahmanirrahim' ||
    n.startsWith('rahman ve rahim allah') ||
    n.startsWith('rahman rahim allah') ||
    n.startsWith('rahmeti bol ve kesintisiz olan allah') ||
    n.startsWith('rahman olan rahim olan allah')
  )
}

function parseYasarNuriMushaf(pages: string[][], surahMetaMap: Map<number, SurahMeta>): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyah = 0
  let buffer: string[] = []

  const flush = () => {
    if (currentSurah > 0 && currentAyah > 0 && buffer.length > 0) {
      const meta = surahMetaMap.get(currentSurah)
      if (meta && currentAyah <= meta.ayahCount) {
        const text = joinWrappedLines(buffer)
        if (text) {
          verses[`${currentSurah}:${currentAyah}`] = text
        }
      }
    }
    buffer = []
  }

  for (const lines of pages) {
    for (const line of lines) {
      if (/^\d{1,4}$/.test(line)) {
        continue
      }
      const surahMatch = line.match(/SURESİ\s*\((\d{1,3})\s*\/\s*\d{1,3}\)/i)
      if (surahMatch) {
        flush()
        currentSurah = Number(surahMatch[1])
        currentAyah = 0
        continue
      }
      if (currentSurah === 0) {
        continue
      }
      if (currentSurah !== 1 && currentAyah === 0 && isBismillahLine(line)) {
        continue
      }
      const ayahMatch = line.match(/^(\d{1,3})\.\s+(.+)$/)
      if (ayahMatch) {
        const num = Number(ayahMatch[1])
        const meta = surahMetaMap.get(currentSurah)
        if (meta && num >= 1 && num <= meta.ayahCount && num >= currentAyah) {
          flush()
          currentAyah = num
          buffer.push(ayahMatch[2])
          continue
        }
      }
      if (currentAyah > 0) {
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

function buildSurahNameLookup(surahs: SurahMeta[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const s of surahs) {
    map.set(normalizeAscii(s.nameTr), s.id)
  }
  const aliases: Array<[string, number]> = [
    ['ali imran', 3],
    ['al i imran', 3],
    ['en am', 6],
    ['a raf', 7],
    ['tovbe', 9],
    ['ra d', 13],
    ['ta ha', 20],
    ['mu minun', 23],
    ['su ara', 26],
    ['sa fat', 37],
    ['saffat', 37],
    ['mu min', 40],
    ['gafir', 40],
    ['qaf', 50],
    ['vakia', 56],
    ['mucadele', 58],
    ['mumtehine', 60],
    ['saff', 61],
    ['cum a', 62],
    ['tegabun', 64],
    ['muzzemmil', 73],
    ['muddessir', 74],
    ['kiyamet', 75],
    ['dehr', 76],
    ['insan', 76],
    ['nazi at', 79],
    ['insikak', 84],
    ['buruc', 85],
    ['a la', 87],
    ['gasiye', 88],
    ['insirah', 94],
    ['serh', 94],
    ['beyyine', 98],
    ['zilzal', 99],
    ['zelzele', 99],
    ['kari a', 101],
    ['karia', 101],
    ['tekasur', 102],
    ['humeze', 104],
    ['kureys', 106],
    ['ma un', 107],
    ['tebbet', 111],
    ['mesed', 111],
    ['leheb', 111],
    ['ihlas', 112],
  ]
  for (const [alias, id] of aliases) {
    map.set(alias, id)
  }
  return map
}

function parseYasarNuriNuzul(
  pages: string[][],
  surahMetaMap: Map<number, SurahMeta>,
  nameLookup: Map<string, number>,
): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyah = 0
  let buffer: string[] = []

  const flush = () => {
    if (currentSurah > 0 && currentAyah > 0 && buffer.length > 0) {
      const meta = surahMetaMap.get(currentSurah)
      if (meta && currentAyah <= meta.ayahCount) {
        const text = joinWrappedLines(buffer)
        if (text) {
          verses[`${currentSurah}:${currentAyah}`] = text
        }
      }
    }
    buffer = []
  }

  for (let p = 5; p < pages.length; p += 1) {
    for (const line of pages[p]) {
      if (/^\d{1,4}$/.test(line) || /\.{4,}/.test(line)) {
        continue
      }
      const surahMatch = line.match(/^\d{1,3}\.\s+(.+?)\s+SURESİ\s*-/i)
      if (surahMatch) {
        const normName = normalizeAscii(surahMatch[1])
        const id = nameLookup.get(normName)
        if (id) {
          flush()
          currentSurah = id
          currentAyah = 0
          continue
        }
      }
      if (currentSurah === 0) {
        continue
      }
      const ayahOnly = line.match(/^(\d{1,3}):\s*(.*)$/)
      if (ayahOnly) {
        const num = Number(ayahOnly[1])
        const meta = surahMetaMap.get(currentSurah)
        if (meta && num >= 1 && num <= meta.ayahCount && num >= currentAyah) {
          flush()
          currentAyah = num
          if (ayahOnly[2].trim()) {
            buffer.push(ayahOnly[2].trim())
          }
          continue
        }
      }
      if (currentAyah > 0) {
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

function parseEdipYuksel(pages: string[][], surahMetaMap: Map<number, SurahMeta>): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyah = 0
  let buffer: string[] = []

  const flush = () => {
    if (currentSurah > 0 && currentAyah > 0 && buffer.length > 0) {
      const meta = surahMetaMap.get(currentSurah)
      if (meta && currentAyah <= meta.ayahCount) {
        const text = joinWrappedLines(buffer)
        if (text) {
          verses[`${currentSurah}:${currentAyah}`] = text
        }
      }
    }
    buffer = []
  }

  for (let p = 10; p < pages.length; p += 1) {
    const lines = pages[p]
    let inFootnote = false
    const alreadyFinishedNas = Boolean(verses['114:6']) || (currentSurah === 114 && currentAyah === 6)

    if (alreadyFinishedNas) {
      const firstHeader = lines.slice(0, 3).join(' ')
      if (!firstHeader.includes('114') && !/Halk\s*\/\s*Nas/i.test(firstHeader)) {
        flush()
        break
      }
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      if (
        /[\uF000-\uF0FF\uFFFD]/.test(line) ||
        (i <= 2 &&
          (/^[\u03c9\u03b1\u03b2]/.test(line) ||
            /^Mesaj\s*\/\s*Kuran/i.test(line) ||
            /^Edip\s+Yüksel/i.test(line) ||
            /^\d{1,4}$/.test(line)))
      ) {
        continue
      }
      if (/^\*\s*\d{1,3}:\d{1,3}/.test(line) || /^\*\s+[A-ZÇĞİÖŞÜ]/.test(line)) {
        inFootnote = true
        continue
      }
      if (inFootnote) {
        continue
      }
      if (line === '*') {
        continue
      }
      if (/^\d{1,3}:0\s+/.test(line)) {
        flush()
        continue
      }
      if (/^[A-ZÇĞİÖŞÜ\s\/\-]+$/.test(line) && line.length >= 4 && line.length <= 50 && !line.includes(':')) {
        flush()
        continue
      }

      const verseMatch = line.match(/^(\d{1,3}):(\d{1,3})\s+(.+)$/)
      if (verseMatch) {
        const sId = Number(verseMatch[1])
        const aNum = Number(verseMatch[2])
        const meta = surahMetaMap.get(sId)
        if (meta && aNum >= 1 && aNum <= meta.ayahCount) {
          flush()
          currentSurah = sId
          currentAyah = aNum
          buffer.push(verseMatch[3])
          continue
        }
      }

      if (currentAyah > 0) {
        const nextLine = lines[i + 1] ?? ''
        const looksLikeSubheading =
          /^\d{1,3}:\d{1,3}\s+/.test(nextLine) &&
          line.length <= 75 &&
          !/[.!?;:…“”"]$/.test(line) &&
          /^[A-ZÇĞİÖŞÜ]/.test(line)
        if (looksLikeSubheading) {
          continue
        }
        const looksLikeSurahNumWord =
          /^[A-ZÇĞİÖŞÜ]\s+[a-zçğıöşü]+$/.test(line) &&
          line.length <= 25
        if (looksLikeSurahNumWord) {
          flush()
          continue
        }
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

function expandAyahNumbers(spec: string, maxAyah: number): number[] {
  const nums: number[] = []
  const cleaned = spec.replace(/\s+/g, '')
  if (/^\d+-\d+$/.test(cleaned)) {
    const [start, end] = cleaned.split('-').map(Number)
    if (start >= 1 && end >= start && end - start <= 15 && end <= maxAyah) {
      for (let n = start; n <= end; n += 1) {
        nums.push(n)
      }
    }
    return nums
  }
  const parts = cleaned.split(',').filter(Boolean)
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const n = Number(part)
      if (n >= 1 && n <= maxAyah) {
        nums.push(n)
      }
    }
  }
  return nums
}

function parseBayraktarBayrakli(pages: string[][], surahMetaMap: Map<number, SurahMeta>): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyahs: number[] = []
  let maxSeenAyah = 0
  let buffer: string[] = []
  let inEndnotes = false

  const flush = () => {
    if (currentSurah > 0 && currentAyahs.length > 0 && buffer.length > 0) {
      const text = joinWrappedLines(buffer)
      if (text) {
        for (const aNum of currentAyahs) {
          verses[`${currentSurah}:${aNum}`] = text
        }
      }
    }
    buffer = []
  }

  for (const lines of pages) {
    if (inEndnotes) {
      break
    }
    for (const line of lines) {
      if (/^\d{1,4}$/.test(line)) {
        continue
      }
      if (
        currentSurah === 110 &&
        (/^\{\d+\}\s+[A-ZÇĞİÖŞÜ"“]/.test(line) ||
          /^Mekki\s+S[uûü]reler/i.test(line) ||
          /^Medeni\s+S[uûü]reler/i.test(line) ||
          /^Alfabetik\s+Arama\s+Dizini/i.test(line))
      ) {
        flush()
        inEndnotes = true
        break
      }
      if (/^\{\d+\}$/.test(line)) {
        continue
      }
      const bannerMatch = line.match(/\[\s*-\s*\d{1,3}\s*-\s*\]\s*\*\s*\[\s*-\s*(\d{1,3})\s*-\s*\]/)
      if (bannerMatch) {
        flush()
        currentSurah = Number(bannerMatch[1])
        currentAyahs = []
        maxSeenAyah = 0
        continue
      }
      if (currentSurah === 0) {
        continue
      }
      if (/Sûresi\s*$/i.test(line) && currentAyahs.length === 0) {
        continue
      }
      if (currentSurah !== 1 && currentAyahs.length === 0 && isBismillahLine(line)) {
        continue
      }
      const ayahMatch = line.match(/^(\d{1,3}(?:\s*,\s*\d{1,3}|\s*-\s*\d{1,3})*)\.\s+(.+)$/)
      if (ayahMatch) {
        const meta = surahMetaMap.get(currentSurah)
        if (meta) {
          const nums = expandAyahNumbers(ayahMatch[1], meta.ayahCount)
          if (nums.length > 0 && nums[0] > maxSeenAyah && nums[0] <= maxSeenAyah + 5) {
            flush()
            currentAyahs = nums
            maxSeenAyah = nums[nums.length - 1]
            buffer.push(ayahMatch[2])
            continue
          }
        }
      }
      if (currentAyahs.length > 0) {
        if (/^\{\d+\}\s+.{15,}/.test(line)) {
          flush()
          inEndnotes = true
          break
        }
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

function parseHubeybOndes(pages: string[][], surahMetaMap: Map<number, SurahMeta>): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyahs: number[] = []
  let expectedNext = 1
  let buffer: string[] = []
  let inFootnote = false

  const flush = () => {
    if (currentSurah > 0 && currentAyahs.length > 0 && buffer.length > 0) {
      const text = joinWrappedLines(buffer)
      if (text) {
        for (const aNum of currentAyahs) {
          verses[`${currentSurah}:${aNum}`] = text
        }
      }
    }
    buffer = []
  }

  for (const lines of pages) {
    for (const line of lines) {
      if (/^\d{1,4}$/.test(line)) {
        continue
      }
      const surahMatch = line.match(/^([A-ZÇĞİÖŞÜÂÎÛ'’\- ]{2,40})\s*\((\d{1,3})\)\s*$/)
      if (surahMatch) {
        const sId = Number(surahMatch[2])
        if (sId >= 1 && sId <= 114 && sId >= currentSurah && sId <= currentSurah + 2) {
          flush()
          currentSurah = sId
          currentAyahs = []
          expectedNext = 1
          inFootnote = false
          continue
        }
      }
      if (currentSurah === 0) {
        continue
      }
      if (/^\d{1,2}:\s+/.test(line)) {
        flush()
        inFootnote = true
        continue
      }
      const ayahMatch = line.match(/^(\d{1,3}(?:-\d{1,3})?)\)\s+(.+)$/)
      if (ayahMatch) {
        const meta = surahMetaMap.get(currentSurah)
        if (meta) {
          const nums = expandAyahNumbers(ayahMatch[1], meta.ayahCount)
          if (
            nums.length > 0 &&
            nums[0] >= expectedNext &&
            nums[0] <= expectedNext + 4
          ) {
            flush()
            inFootnote = false
            currentAyahs = nums
            expectedNext = nums[nums.length - 1] + 1
            buffer.push(ayahMatch[2])
            continue
          }
        }
      }
      if (currentSurah !== 1 && expectedNext === 1 && isBismillahLine(line)) {
        continue
      }
      if (!inFootnote && currentAyahs.length > 0) {
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

function parseErhanAktas(pages: string[][], surahMetaMap: Map<number, SurahMeta>): VerseMap {
  const verses: VerseMap = {}
  let currentSurah = 0
  let currentAyahs: number[] = []
  let expectedNext = 1
  let buffer: string[] = []
  let inFootnote = false

  const flush = () => {
    if (currentSurah > 0 && currentAyahs.length > 0 && buffer.length > 0) {
      const cleanedLines = buffer.map((l) =>
        l
          .replace(/(?<=[a-zçğıöşüA-ZÇĞİÖŞÜ”"'’.,!?\)])(?:\s+\d{1,2})+(?=\s|$|[.,!?;:])/g, '')
          .replace(/^(?:\d{1,2}\s+)+(?=[a-zçğıöşü])/, '')
          .trim(),
      )
      let text = joinWrappedLines(cleanedLines)
        .replace(/(?<=[a-zçğıöşüA-ZÇĞİÖŞÜ”"'’.,!?\)])(?:\s+\d{1,2})+(?=\s|$|[.,!?;:])/g, '')
        .replace(/(?:\s+\d{1,2})+$/, '')
        .trim()
      if (/^[a-zçğıöşü]\s+[a-zçğıöşü]{2,}/.test(text)) {
        text = text.replace(/^([a-zçğıöşü])\s+([a-zçğıöşü]+)/, (_m, a: string, b: string) => `${a.toLocaleUpperCase('tr-TR')}${b}`)
      }
      if (text) {
        for (const aNum of currentAyahs) {
          verses[`${currentSurah}:${aNum}`] = text
        }
      }
    }
    buffer = []
  }

  for (let p = 26; p < pages.length; p += 1) {
    const lines = pages[p]
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      if (i <= 2) {
        const headerMatch = line.match(/(\d(?:\s*\d){0,2})\s*\/\s*.+?S\s*û\s*r\s*e\s*s\s*i/i)
        if (headerMatch) {
          const headerSurah = Number(headerMatch[1].replace(/\s+/g, ''))
          if (headerSurah >= 1 && headerSurah <= 114 && headerSurah > currentSurah && headerSurah <= currentSurah + 2) {
            if (currentSurah === 0 || expectedNext > (surahMetaMap.get(currentSurah)?.ayahCount ?? 0)) {
              flush()
              currentSurah = headerSurah
              currentAyahs = []
              expectedNext = 1
              inFootnote = false
            }
          }
          continue
        }
      }
      if (/^\[İniş sırası:/i.test(line) || /Adını\s+\d+\.\s+ayetteki/i.test(line)) {
        continue
      }
      if (/S\s*Û\s*R\s*E\s*S\s*İ\s*$/i.test(line) && line.length <= 45) {
        const nextSurah = currentSurah + 1
        if (nextSurah <= 114 && (currentSurah === 0 || expectedNext > (surahMetaMap.get(currentSurah)?.ayahCount ?? 0) - 2)) {
          flush()
          currentSurah = nextSurah
          currentAyahs = []
          expectedNext = 1
          inFootnote = false
        }
        continue
      }
      if (currentSurah === 0) {
        continue
      }
      if (/^\d{1,2}$/.test(line)) {
        continue
      }
      if (/^\d{1,2}-\s+/.test(line)) {
        flush()
        inFootnote = true
        continue
      }
      if (currentSurah !== 1 && expectedNext === 1 && isBismillahLine(line)) {
        continue
      }
      const ayahMatch = line.match(/^(\d{1,3}(?:\s*-\s*\d{1,3})?)\.\s+(.+)$/)
      if (ayahMatch) {
        const meta = surahMetaMap.get(currentSurah)
        if (meta) {
          const nums = expandAyahNumbers(ayahMatch[1], meta.ayahCount)
          if (nums.length > 0 && nums[0] >= expectedNext && nums[0] <= expectedNext + 4) {
            flush()
            inFootnote = false
            currentAyahs = nums
            expectedNext = nums[nums.length - 1] + 1
            buffer.push(ayahMatch[2])
            continue
          }
        }
      }
      if (!inFootnote && currentAyahs.length > 0) {
        buffer.push(line)
      }
    }
  }
  flush()
  return verses
}

async function fetchJsonWithRetry<T>(url: string, attempts = 3): Promise<T> {
  let lastError: unknown
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url)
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

async function fetchFawazYasarNuri(): Promise<VerseMap> {
  const res = await fetchJsonWithRetry<{
    quran?: Array<{ chapter: number; verse: number; text: string }>
  }>('https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/tur-yasarnuriozturk.json')
  const map: VerseMap = {}
  for (const row of res.quran ?? []) {
    const cleaned = normalizeTurkishText(row.text)
    if (cleaned) {
      map[`${row.chapter}:${row.verse}`] = cleaned
    }
  }
  return map
}

async function fetchMehmetOkuyanFromOpenApi(): Promise<VerseMap> {
  const map: VerseMap = {}
  const surahIds = Array.from({ length: 114 }, (_, idx) => idx + 1)
  let nextIdx = 0

  async function worker(): Promise<void> {
    while (nextIdx < surahIds.length) {
      const surahId = surahIds[nextIdx]
      nextIdx += 1
      const res = await fetchJsonWithRetry<{
        data?: {
          verses?: Array<{
            verse_number: number
            translations?: Array<{ slug: string; text: string }>
          }>
        }
      }>(`https://www.kuran-meali.com.tr/api/v1/surahs/${surahId}?translations=mehmetokuyan&per_page=300`)
      for (const verse of res.data?.verses ?? []) {
        const tr = verse.translations?.find((t) => t.slug === 'mehmetokuyan')
        if (tr?.text) {
          const cleaned = normalizeTurkishText(tr.text)
          if (cleaned) {
            map[`${surahId}:${verse.verse_number}`] = cleaned
          }
        }
      }
    }
  }

  await Promise.all(Array.from({ length: 6 }, () => worker()))
  return map
}

function scoreVerseMap(map: VerseMap): number {
  const count = Object.keys(map).length
  let penalty = 0
  for (const key of SPOT_KEYS) {
    if (!map[key]) {
      penalty += 500
    }
  }
  const v443 = normalizeAscii(map['4:43'] ?? '')
  if (!v443.includes('sarhos')) {
    penalty += 2000
  }
  return count - penalty
}

async function main(): Promise<void> {
  const rootDir = process.cwd()
  const surahsRaw = await readFile(path.join(rootDir, 'public', 'data', 'surahs-meta.json'), 'utf8')
  const surahs = JSON.parse(surahsRaw) as SurahMeta[]
  const surahMetaMap = new Map(surahs.map((s) => [s.id, s]))
  const nameLookup = buildSurahNameLookup(surahs)

  const overridesDir = path.join(rootDir, 'scripts', 'raw-overrides')
  await mkdir(overridesDir, { recursive: true })

  const pdfPaths = await discoverPdfPaths()
  const results = new Map<TranslatorId, { source: string; verses: VerseMap }>()
  const ynoCandidates: Array<{ source: string; verses: VerseMap }> = []

  for (const pdfPath of pdfPaths) {
    const fileName = path.basename(pdfPath)
    const norm = normalizeAscii(fileName)
    console.log(`Parsing PDF: ${fileName}`)
    if (norm.includes('mesaj') || norm.includes('edip yuksel')) {
      const pages = await extractAllPages(pdfPath, (_str, fontSize) => fontSize >= 9)
      results.set('edip_yuksel', {
        source: `pdf:${fileName}`,
        verses: parseEdipYuksel(pages, surahMetaMap),
      })
    } else if (norm.includes('erhan aktas') || norm.includes('kerim kuran')) {
      const pages = await extractAllPages(
        pdfPath,
        (str, fontSize) => !(fontSize < 8.5 && /^\d{1,2}$/.test(str.trim())),
      )
      results.set('erhan_aktas', {
        source: `pdf:${fileName}`,
        verses: parseErhanAktas(pages, surahMetaMap),
      })
    } else if (norm.includes('hubeyb')) {
      const pages = await extractAllPages(pdfPath)
      results.set('hubeyb_ondes', {
        source: `pdf:${fileName}`,
        verses: parseHubeybOndes(pages, surahMetaMap),
      })
    } else if (norm.includes('bayraktar')) {
      const pages = await extractAllPages(pdfPath)
      results.set('bayraktar_bayrakli', {
        source: `pdf:${fileName}`,
        verses: parseBayraktarBayrakli(pages, surahMetaMap),
      })
    } else if (norm.includes('yasar nuri') && norm.includes('inis')) {
      const pages = await extractAllPages(pdfPath)
      ynoCandidates.push({
        source: `pdf-nuzul:${fileName}`,
        verses: parseYasarNuriNuzul(pages, surahMetaMap, nameLookup),
      })
    } else if (norm.includes('yasar nuri')) {
      const pages = await extractAllPages(pdfPath)
      ynoCandidates.push({
        source: `pdf-mushaf:${fileName}`,
        verses: parseYasarNuriMushaf(pages, surahMetaMap),
      })
    }
  }

  try {
    console.log('Fetching open-feed for yasar_nuri_ozturk comparison...')
    const openYno = await fetchFawazYasarNuri()
    ynoCandidates.push({ source: 'open-feed:fawaz-tur-yasarnuriozturk', verses: openYno })
  } catch (err) {
    console.warn('Could not fetch fawaz yasar_nuri_ozturk:', err)
  }

  if (ynoCandidates.length > 0) {
    console.log('\nYaşar Nuri Öztürk source comparison:')
    for (const cand of ynoCandidates) {
      console.log(`  - ${cand.source}: ${Object.keys(cand.verses).length}/6236 (score=${scoreVerseMap(cand.verses)})`)
    }
    ynoCandidates.sort((a, b) => scoreVerseMap(b.verses) - scoreVerseMap(a.verses))
    results.set('yasar_nuri_ozturk', ynoCandidates[0])
  }

  if (!results.has('mehmet_okuyan')) {
    try {
      console.log('Fetching mehmet_okuyan from kuran-meali.com.tr open API...')
      const okuyanVerses = await fetchMehmetOkuyanFromOpenApi()
      if (Object.keys(okuyanVerses).length > 0) {
        results.set('mehmet_okuyan', {
          source: 'open-feed:kuran-meali.com.tr',
          verses: okuyanVerses,
        })
      }
    } catch (err) {
      console.warn('Could not fetch mehmet_okuyan:', err)
    }
  }

  const report: ParseReportRow[] = []

  for (const translatorId of ALL_TRANSLATORS) {
    const entry = results.get(translatorId)
    if (entry && Object.keys(entry.verses).length > 0) {
      const outPath = path.join(overridesDir, `${translatorId}.json`)
      await writeFile(outPath, JSON.stringify(entry.verses, null, 2), 'utf8')
      const count = Object.keys(entry.verses).length
      const spotChecks: Record<string, string> = {}
      for (const k of SPOT_KEYS) {
        spotChecks[k] = (entry.verses[k] ?? '').slice(0, 110)
      }
      report.push({
        translatorId,
        source: entry.source,
        count,
        coveragePct: `${((count / 6236) * 100).toFixed(2)}%`,
        spotChecks,
      })
    } else {
      report.push({
        translatorId,
        source: 'none (authentic source unavailable)',
        count: 0,
        coveragePct: '0.00%',
        spotChecks: {},
      })
    }
  }

  console.log('\n=== VALIDATION REPORT ===')
  for (const row of report) {
    console.log(
      `${row.translatorId.padEnd(20)} | ${String(row.count).padStart(4)}/6236 (${row.coveragePct.padStart(7)}) | ${row.source}`,
    )
  }

  console.log('\n=== SPOT CHECKS ===')
  for (const row of report) {
    if (row.count === 0) {
      continue
    }
    console.log(`\n[${row.translatorId}]`)
    for (const k of SPOT_KEYS) {
      console.log(`  ${k.padEnd(6)} => ${row.spotChecks[k] || '(MISSING)'}`)
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
