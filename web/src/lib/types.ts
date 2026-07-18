// Rust `fm-parser` crate의 serde 출력과 1:1로 맞는 타입 정의.

export interface HiddenAttributes {
  consistency: number
  important_matches: number
  injury_proneness: number
  versatility: number
  dirtiness: number
  adaptability: number
  ambition: number
  controversy: number
  loyalty: number
  pressure: number
  professionalism: number
  sportsmanship: number
  temperament: number
}

export interface Player {
  id: number
  name: string
  club: string
  nation: string
  positions: string[]
  age: number
  dob: string
  ca: number
  pa: number
  technical: number[]
  mental: number[]
  physical: number[]
  goalkeeping?: number[]
  hidden: HiddenAttributes
  foot_left: number
  foot_right: number
  height_cm: number
  weight_kg: number
  value: number
  personality: string
}

export interface ParseMeta {
  source: string
  file_size: number
  container: string
  blocks_found: number
  bytes_decompressed: number
  candidate_records: number
  strings_found: number
  warnings: string[]
}

export interface ParseResult {
  meta: ParseMeta
  players: Player[]
}

export type SortKey = 'name' | 'age' | 'club' | 'nation' | 'ca' | 'pa' | 'value'

export interface SearchRequest {
  q: string
  sort: SortKey
  dir: 'asc' | 'desc'
  offset: number
  limit: number
}

export interface SearchResponse {
  players: Player[]
  total: number
}
