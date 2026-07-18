// 검색 쿼리 파서/필터 — 서버(SSR 데모 검색)와 클라이언트(세이브 검색)가 공유하는 순수 함수.
//
// 지원 문법 (공백으로 구분, 모두 AND):
//   손흥민            → 이름/클럽/국적 부분 일치
//   pa>=170 age<21    → 스칼라 필드 비교 (ca/pa/age/키/가치/잠재/나이 …)
//   주력>=15 침착성>14 → 개별 능력치 비교 (한글/영문 키)
//   pos:st nation:한국 club:seoul → 접두 필터 (부분 일치)

import { ATTR_ALIASES, FIELD_ALIASES, attrLookup } from './attributes'
import type { Player, SearchRequest, SearchResponse, SortKey } from './types'

type Cond =
  | { kind: 'text'; needle: string }
  | { kind: 'cmp'; key: string; field: boolean; op: string; value: number }
  | { kind: 'prefix'; field: 'pos' | 'nation' | 'club' | 'name'; needle: string }

const CMP_RE = /^([\p{L}_]+)(>=|<=|=|>|<)(\d+(?:\.\d+)?)$/u
const PREFIX_RE = /^(pos|position|포지션|nation|국적|club|클럽|소속|name|이름):(.+)$/iu

const PREFIX_MAP: Record<string, 'pos' | 'nation' | 'club' | 'name'> = {
  pos: 'pos', position: 'pos', 포지션: 'pos',
  nation: 'nation', 국적: 'nation',
  club: 'club', 클럽: 'club', 소속: 'club',
  name: 'name', 이름: 'name',
}

export function parseQuery(q: string): Cond[] {
  const conds: Cond[] = []
  for (const raw of q.trim().split(/\s+/)) {
    if (!raw) continue
    const cmp = raw.match(CMP_RE)
    if (cmp) {
      const alias = cmp[1].toLowerCase()
      if (alias in FIELD_ALIASES) {
        conds.push({ kind: 'cmp', key: FIELD_ALIASES[alias], field: true, op: cmp[2], value: Number(cmp[3]) })
        continue
      }
      if (alias in ATTR_ALIASES) {
        conds.push({ kind: 'cmp', key: ATTR_ALIASES[alias], field: false, op: cmp[2], value: Number(cmp[3]) })
        continue
      }
    }
    const pre = raw.match(PREFIX_RE)
    if (pre) {
      conds.push({ kind: 'prefix', field: PREFIX_MAP[pre[1].toLowerCase()], needle: pre[2].toLowerCase() })
      continue
    }
    conds.push({ kind: 'text', needle: raw.toLowerCase() })
  }
  return conds
}

function cmp(op: string, a: number, b: number): boolean {
  switch (op) {
    case '>': return a > b
    case '<': return a < b
    case '>=': return a >= b
    case '<=': return a <= b
    default: return a === b
  }
}

export function matches(p: Player, conds: Cond[]): boolean {
  for (const c of conds) {
    if (c.kind === 'text') {
      const hay = `${p.name} ${p.club} ${p.nation}`.toLowerCase()
      if (!hay.includes(c.needle)) return false
    } else if (c.kind === 'prefix') {
      const hay =
        c.field === 'pos' ? p.positions.join(' ').toLowerCase()
        : c.field === 'nation' ? p.nation.toLowerCase()
        : c.field === 'club' ? p.club.toLowerCase()
        : p.name.toLowerCase()
      if (!hay.includes(c.needle)) return false
    } else {
      const v = c.field
        ? (p[c.key as keyof Player] as number)
        : attrLookup(p, c.key)
      if (v === undefined || !cmp(c.op, v, c.value)) return false
    }
  }
  return true
}

export function sortPlayers(players: Player[], sort: SortKey, dir: 'asc' | 'desc'): Player[] {
  const mul = dir === 'asc' ? 1 : -1
  return [...players].sort((a, b) => {
    const av = a[sort]
    const bv = b[sort]
    const c = typeof av === 'string'
      ? av.localeCompare(bv as string, 'ko')
      : (av as number) - (bv as number)
    return c === 0 ? a.id - b.id : c * mul
  })
}

export function runSearch(players: Player[], req: SearchRequest): SearchResponse {
  const conds = parseQuery(req.q)
  const filtered = conds.length ? players.filter((p) => matches(p, conds)) : players
  const sorted = sortPlayers(filtered, req.sort, req.dir)
  return {
    total: sorted.length,
    players: sorted.slice(req.offset, req.offset + req.limit),
  }
}
