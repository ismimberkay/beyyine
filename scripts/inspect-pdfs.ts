import { readdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import type { TranslatorId } from '../src/types/quran'

interface PdfCandidate {
  filePath: string
  fileName: string
  translatorId: TranslatorId | 'unknown'
  pageCount: number
  orderHint: 'mushaf' | 'nuzul' | 'unknown'
}

const EXCLUDED_PATTERNS = [
  /uzerinde.?19/i,
  /ateistlere.?19/i,
  /19.?soru/i,
  /fatura/i,
  /cv/i,
]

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
    .replace(/\s+/g, ' ')
    .trim()
}

export function discoverPdfPaths(): Promise<string[]> {
  return (async () => {
    const rootDir = process.cwd()
    const dirsToScan = [
      path.join(rootDir, 'scripts', 'raw-pdfs'),
      path.join(rootDir, 'raw-pdfs'),
      rootDir,
      path.resolve(rootDir, '..'),
      ...(process.env.PDF_SOURCE_DIR ? [process.env.PDF_SOURCE_DIR] : []),
    ]

    const found: string[] = []
    const seen = new Set<string>()

    for (const dir of dirsToScan) {
      if (!existsSync(dir)) {
        continue
      }
      let entries: string[] = []
      try {
        entries = await readdir(dir)
      } catch {
        continue
      }
      for (const entry of entries) {
        if (!entry.toLowerCase().endsWith('.pdf')) {
          continue
        }
        if (EXCLUDED_PATTERNS.some((re) => re.test(entry))) {
          continue
        }
        const fullPath = path.join(dir, entry)
        const key = fullPath.toLowerCase()
        if (!seen.has(key)) {
          seen.add(key)
          found.push(fullPath)
        }
      }
    }

    return found
  })()
}

export async function extractPageLines(
  pdfDoc: Awaited<ReturnType<typeof getDocument>['promise']>,
  pageNum: number,
): Promise<string[]> {
  const page = await pdfDoc.getPage(pageNum)
  const content = await page.getTextContent()
  const rows = new Map<number, Array<{ x: number; str: string }>>()

  for (const item of content.items) {
    if (!('str' in item)) {
      continue
    }
    const str = item.str
    if (!str) {
      continue
    }
    const transform = item.transform as number[]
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
    bucket.push({ x, str })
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

function classifyPdf(fileName: string, headerText: string): TranslatorId | 'unknown' {
  const combined = normalizeAscii(`${fileName} ${headerText}`)
  if (combined.includes('edip yuksel') || combined.includes('mesaj kuran')) {
    return 'edip_yuksel'
  }
  if (combined.includes('erhan aktas') || combined.includes('kerim kuran')) {
    return 'erhan_aktas'
  }
  if (combined.includes('hubeyb ondes') || combined.includes('hubeyb')) {
    return 'hubeyb_ondes'
  }
  if (combined.includes('bayraktar bayrakli') || combined.includes('yeni bir anlayisin')) {
    return 'bayraktar_bayrakli'
  }
  if (combined.includes('yasar nuri ozturk')) {
    return 'yasar_nuri_ozturk'
  }
  if (combined.includes('mehmet okuyan')) {
    return 'mehmet_okuyan'
  }
  if (combined.includes('abdulaziz bayindir') || combined.includes('suleymaniye')) {
    return 'abdulaziz_bayindir'
  }
  return 'unknown'
}

async function inspectPdf(filePath: string): Promise<PdfCandidate> {
  const data = new Uint8Array(await readFile(filePath))
  const loadingTask = getDocument({
    data,
    verbosity: 0,
    useSystemFonts: true,
    isEvalSupported: false,
  })
  const pdfDoc = await loadingTask.promise
  const pageCount = pdfDoc.numPages
  const firstPagesText: string[] = []
  const maxHeaderPages = Math.min(15, pageCount)

  for (let p = 1; p <= maxHeaderPages; p += 1) {
    const lines = await extractPageLines(pdfDoc, p)
    if (lines.length > 0) {
      firstPagesText.push(`--- PAGE ${p} ---\n${lines.slice(0, 12).join('\n')}`)
    }
  }

  const combinedHeader = firstPagesText.join('\n')
  const fileName = path.basename(filePath)
  const translatorId = classifyPdf(fileName, combinedHeader)
  const normHeader = normalizeAscii(`${fileName} ${combinedHeader}`)
  const orderHint =
    normHeader.includes('inis sirasi') || normHeader.includes('nuzul sirasi')
      ? 'nuzul'
      : 'mushaf'

  console.log(`\n========================================`)
  console.log(`FILE: ${fileName}`)
  console.log(`TRANSLATOR: ${translatorId} | PAGES: ${pageCount} | ORDER: ${orderHint}`)

  let foundFatiha = false
  let foundSarhos = false
  let foundIhlas = false

  for (let p = 1; p <= pageCount; p += 1) {
    if (foundFatiha && foundSarhos && foundIhlas) {
      break
    }
    const lines = await extractPageLines(pdfDoc, p)
    const joined = lines.join('\n')
    const norm = normalizeAscii(joined)

    if (!foundFatiha && p <= 80 && (norm.includes('fatiha') || norm.includes('alak')) && norm.includes('rahman')) {
      foundFatiha = true
      console.log(`\n[SAMPLE START PAGE ${p}]`)
      console.log(lines.slice(0, 22).join('\n'))
    }
    if (!foundSarhos && p > 10 && norm.includes('sarhos') && (norm.includes('namaz') || norm.includes('salat'))) {
      foundSarhos = true
      console.log(`\n[SAMPLE 4:43 PAGE ${p}]`)
      console.log(lines.slice(0, 28).join('\n'))
    }
    if (!foundIhlas && p > 20 && norm.includes('ihlas') && (norm.includes('dogur') || norm.includes('tektir') || norm.includes('birdir'))) {
      foundIhlas = true
      console.log(`\n[SAMPLE IHLAS PAGE ${p}]`)
      console.log(lines.slice(0, 22).join('\n'))
    }
  }

  await loadingTask.destroy()
  return { filePath, fileName, translatorId, pageCount, orderHint }
}

async function main(): Promise<void> {
  const pdfPaths = await discoverPdfPaths()
  console.log(`Discovered ${pdfPaths.length} candidate PDFs:`)
  for (const p of pdfPaths) {
    console.log(` - ${p}`)
  }

  const results: PdfCandidate[] = []
  for (const pdfPath of pdfPaths) {
    results.push(await inspectPdf(pdfPath))
  }

  console.log('\n=== SUMMARY ===')
  for (const r of results) {
    console.log(`${r.translatorId.padEnd(20)} | ${String(r.pageCount).padStart(4)}p | ${r.orderHint.padEnd(6)} | ${r.fileName}`)
  }
}

const isDirectRun = Boolean(
  process.argv[1] && path.basename(process.argv[1]).toLowerCase() === 'inspect-pdfs.ts',
)
if (isDirectRun) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
