// 업로드된 세이브의 파싱 결과를 보관하는 클라이언트 전용 스토어.
// 라우트 이동에도 유지되도록 모듈 스코프에 두고 useSyncExternalStore로 구독한다.
import { useSyncExternalStore } from 'react'
import type { ParseResult } from './types'

let current: ParseResult | null = null
const listeners = new Set<() => void>()

export function setSaveResult(result: ParseResult | null) {
  current = result
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSaveResult(): ParseResult | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null, // SSR에서는 항상 비어 있음 (세이브는 브라우저에서만 파싱)
  )
}
