export type TranslatorId =
  | 'edip_yuksel'
  | 'erhan_aktas'
  | 'yasar_nuri_ozturk'
  | 'abdulaziz_bayindir'
  | 'hubeyb_ondes'
  | 'bayraktar_bayrakli'
  | 'mehmet_okuyan'
  | 'saban_piris'

export interface TranslatorMeta {
  id: TranslatorId
  name: string
  shortName: string
  source?: string
}

export interface SurahMeta {
  id: number
  nameTr: string
  nameAr: string
  ayahCount: number
  revelationOrder: number
}

export interface VerseRecord {
  key: string
  surahId: number
  ayahNumber: number
  arabicText: string
  translations: Record<TranslatorId, string>
  rootTags: string[]
}

export interface WordMorphology {
  position: number
  arabic: string
  transliteration: string
  root?: string
  glossTr: string
}
