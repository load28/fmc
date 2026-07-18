// FM 능력치 라벨 — Rust 파서의 고정 배열 순서와 반드시 일치해야 한다.
import type { Player } from './types'

export type AttrPair = readonly [key: string, ko: string]

export const TECHNICAL: readonly AttrPair[] = [
  ['corners', '코너킥'],
  ['crossing', '크로스'],
  ['dribbling', '드리블'],
  ['finishing', '골 결정력'],
  ['firsttouch', '퍼스트 터치'],
  ['freekick', '프리킥'],
  ['heading', '헤딩'],
  ['longshots', '중거리 슛'],
  ['longthrows', '롱 스로인'],
  ['marking', '대인 방어'],
  ['passing', '패스'],
  ['penalty', '페널티킥'],
  ['tackling', '태클'],
  ['technique', '개인기'],
]

export const MENTAL: readonly AttrPair[] = [
  ['aggression', '적극성'],
  ['anticipation', '예측력'],
  ['bravery', '대담성'],
  ['composure', '침착성'],
  ['concentration', '집중력'],
  ['decisions', '판단력'],
  ['determination', '승부욕'],
  ['flair', '천재성'],
  ['leadership', '리더십'],
  ['offtheball', '오프 더 볼'],
  ['positioning', '위치 선정'],
  ['teamwork', '팀워크'],
  ['vision', '시야'],
  ['workrate', '활동량'],
]

export const PHYSICAL: readonly AttrPair[] = [
  ['acceleration', '가속력'],
  ['agility', '민첩성'],
  ['balance', '균형 감각'],
  ['jumping', '점프 도달력'],
  ['naturalfitness', '타고난 체력'],
  ['pace', '주력'],
  ['stamina', '지구력'],
  ['strength', '몸싸움'],
]

export const GOALKEEPING: readonly AttrPair[] = [
  ['aerialreach', '공중 장악력'],
  ['commandofarea', '수비 조율'],
  ['communication', '의사소통'],
  ['eccentricity', '괴짜 기질'],
  ['gkfirsttouch', '퍼스트 터치'],
  ['handling', '핸들링'],
  ['kicking', '킥'],
  ['oneonones', '일대일 방어'],
  ['gkpassing', '패스'],
  ['punching', '펀칭 성향'],
  ['reflexes', '반사 신경'],
  ['rushingout', '적극적 수비 성향'],
  ['throwing', '스로잉'],
]

export const HIDDEN: readonly AttrPair[] = [
  ['consistency', '경기력 일관성'],
  ['important_matches', '중요 경기'],
  ['injury_proneness', '부상 성향'],
  ['versatility', '다재다능'],
  ['dirtiness', '더티 플레이'],
  ['adaptability', '적응력'],
  ['ambition', '야망'],
  ['controversy', '논란 성향'],
  ['loyalty', '충성심'],
  ['pressure', '압박 대처'],
  ['professionalism', '프로 정신'],
  ['sportsmanship', '스포츠맨십'],
  ['temperament', '차분한 기질'],
]

// 숨겨진 능력치 중 "높을수록 나쁜" 항목 (색상 반전용)
export const HIDDEN_NEGATIVE = new Set(['injury_proneness', 'dirtiness', 'controversy'])

const GROUPS: ReadonlyArray<readonly [readonly AttrPair[], (p: Player) => number[] | undefined]> = [
  [TECHNICAL, (p) => p.technical],
  [MENTAL, (p) => p.mental],
  [PHYSICAL, (p) => p.physical],
  [GOALKEEPING, (p) => p.goalkeeping],
]

/** 개별 능력치 키로 값 조회 (검색 필터용) */
export function attrLookup(player: Player, key: string): number | undefined {
  for (const [labels, pick] of GROUPS) {
    const values = pick(player)
    if (!values) continue
    const idx = labels.findIndex(([k]) => k === key)
    if (idx >= 0 && values[idx] !== undefined) return values[idx]
  }
  const hidden = player.hidden as unknown as Record<string, number>
  if (key in hidden) return hidden[key]
  return undefined
}

/** 능력치 한글명/영문키 → 정규 키 ("주력>=15" 같은 쿼리 지원) */
export const ATTR_ALIASES: Record<string, string> = (() => {
  const map: Record<string, string> = {}
  for (const group of [TECHNICAL, MENTAL, PHYSICAL, GOALKEEPING, HIDDEN]) {
    for (const [key, ko] of group) {
      map[ko.replaceAll(' ', '')] = key
      map[key] = key
    }
  }
  // 자주 쓰는 영어 명칭 별칭
  Object.assign(map, {
    pace: 'pace',
    acc: 'acceleration',
    fin: 'finishing',
    pas: 'passing',
    tck: 'tackling',
    dri: 'dribbling',
    tec: 'technique',
    sta: 'stamina',
    str: 'strength',
  })
  return map
})()

/** 스칼라 필드 별칭 (ca/pa/나이 등) */
export const FIELD_ALIASES: Record<string, keyof Player> = {
  ca: 'ca', 능력: 'ca', 현재: 'ca',
  pa: 'pa', 잠재: 'pa', 포텐: 'pa',
  age: 'age', 나이: 'age',
  height: 'height_cm', 키: 'height_cm',
  weight: 'weight_kg', 몸무게: 'weight_kg',
  value: 'value', 가치: 'value',
}

export function attrValueClass(v: number): string {
  if (v >= 16) return 'av av-elite'
  if (v >= 11) return 'av av-good'
  if (v >= 6) return 'av av-mid'
  return 'av av-low'
}

/** 0-200 → 0.5 단위 5성 (반개 별은 CSS로 처리) */
export function starHalves(v: number): number {
  return Math.round((v / 200) * 10) // 0..10 (half-star 단위)
}

export function formatValue(v: number): string {
  if (!v) return '-'
  if (v >= 1_000_000) return `€${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `€${Math.round(v / 1_000)}K`
  return `€${v}`
}

export function footLabel(v: number): string {
  if (v >= 17) return '매우 좋음'
  if (v >= 13) return '좋음'
  if (v >= 9) return '보통'
  if (v >= 5) return '약함'
  return '매우 약함'
}
