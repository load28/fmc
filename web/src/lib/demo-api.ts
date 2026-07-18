// 데모 모드 서버 함수 — 검색·정렬·페이지네이션을 전부 서버에서 수행하고
// 결과 페이지만 직렬화해서 내려보낸다 (SSR 최대 활용 + 페이로드 최소화).
import { createServerFn } from '@tanstack/react-start'
import { runSearch } from './search'
import type { Player, SearchRequest, SearchResponse } from './types'

let cache: Player[] | null = null

async function loadDemo(): Promise<Player[]> {
  if (!cache) {
    const mod = await import('../data/demo.json')
    cache = mod.default as Player[]
  }
  return cache
}

const SORT_KEYS = new Set(['name', 'age', 'club', 'nation', 'ca', 'pa', 'value'])

function sanitize(input: Partial<SearchRequest>): SearchRequest {
  return {
    q: typeof input.q === 'string' ? input.q.slice(0, 200) : '',
    sort: SORT_KEYS.has(input.sort as string) ? (input.sort as SearchRequest['sort']) : 'ca',
    dir: input.dir === 'asc' ? 'asc' : 'desc',
    offset: Math.max(0, Math.min(Number(input.offset) || 0, 1_000_000)),
    limit: Math.max(1, Math.min(Number(input.limit) || 50, 200)),
  }
}

export const searchDemo = createServerFn({ method: 'GET' })
  .validator((input: Partial<SearchRequest>) => sanitize(input))
  .handler(async ({ data }): Promise<SearchResponse> => runSearch(await loadDemo(), data))

export const getDemoPlayer = createServerFn({ method: 'GET' })
  .validator((id: unknown) => {
    const n = Number(id)
    if (!Number.isInteger(n) || n < 0) throw new Error('잘못된 선수 ID')
    return n
  })
  .handler(async ({ data }): Promise<Player | null> => {
    const players = await loadDemo()
    return players.find((p) => p.id === data) ?? null
  })
