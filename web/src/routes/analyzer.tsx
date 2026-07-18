// 분석기 화면.
// - 데모 모드: 검색 조건이 URL 파라미터 → 서버 로더에서 필터링/정렬 (SSR, 프리렌더 포함)
// - 세이브 모드: 업로드한 파일을 WASM으로 파싱해 클라이언트에서 동일한 검색 실행
import { createFileRoute, useNavigate, type SearchSchemaInput } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayerProfile } from '~/components/PlayerProfile'
import { PlayerTable } from '~/components/PlayerTable'
import { searchDemo } from '~/lib/demo-api'
import { runSearch } from '~/lib/search'
import { setSaveResult, useSaveResult } from '~/lib/saveStore'
import { parseSaveFile } from '~/lib/wasm'
import type { Player, SearchResponse, SortKey } from '~/lib/types'

const PAGE_SIZE = 50
const SORT_KEYS = ['name', 'age', 'club', 'nation', 'ca', 'pa', 'value'] as const

interface AnalyzerSearch {
  q: string
  sort: SortKey
  dir: 'asc' | 'desc'
  page: number
}

export const Route = createFileRoute('/analyzer')({
  validateSearch: (search: Record<string, unknown> & SearchSchemaInput): AnalyzerSearch => ({
    q: typeof search.q === 'string' ? search.q : '',
    sort: SORT_KEYS.includes(search.sort as SortKey) ? (search.sort as SortKey) : 'ca',
    dir: search.dir === 'asc' ? 'asc' : 'desc',
    page: Math.max(1, Number(search.page) || 1),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) =>
    searchDemo({
      data: {
        q: deps.q,
        sort: deps.sort,
        dir: deps.dir,
        offset: (deps.page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
      },
    }),
  component: Analyzer,
})

const EXAMPLE_QUERIES = ['pa>=170 나이<21', 'pos:st 주력>=16', 'nation:대한민국', '침착성>15 시야>15']

function Analyzer() {
  const demoResult = Route.useLoaderData()
  const urlSearch = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const saveData = useSaveResult()

  // 세이브 모드에서는 검색 상태를 로컬로 관리해 서버 왕복 없이 즉시 필터링한다.
  const [localSearch, setLocalSearch] = useState<AnalyzerSearch>({ q: '', sort: 'ca', dir: 'desc', page: 1 })
  const isSaveMode = saveData !== null && saveData.players.length > 0
  const search = isSaveMode ? localSearch : urlSearch

  const [inputValue, setInputValue] = useState(search.q)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [selected, setSelected] = useState<Player | null>(null)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const applySearch = useCallback(
    (patch: Partial<AnalyzerSearch>) => {
      if (isSaveMode) {
        setLocalSearch((prev) => ({ ...prev, page: 1, ...patch }))
      } else {
        navigate({ search: (prev) => ({ ...prev, page: 1, ...patch }), replace: true })
      }
    },
    [isSaveMode, navigate],
  )

  const onInput = (value: string) => {
    setInputValue(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => applySearch({ q: value }), 250)
  }

  useEffect(() => () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
  }, [])

  const onSort = (key: SortKey) => {
    const dir = search.sort === key && search.dir === 'desc' ? 'asc' : 'desc'
    applySearch({ sort: key, dir })
  }

  const onPage = (page: number) => {
    if (isSaveMode) setLocalSearch((prev) => ({ ...prev, page }))
    else navigate({ search: (prev) => ({ ...prev, page }), replace: true })
  }

  const handleFile = async (file: File) => {
    setParsing(true)
    setParseError(null)
    try {
      const result = await parseSaveFile(file)
      setSaveResult(result)
      setInputValue('')
      setLocalSearch({ q: '', sort: 'ca', dir: 'desc', page: 1 })
    } catch (e) {
      setParseError(e instanceof Error ? e.message : String(e))
    } finally {
      setParsing(false)
    }
  }

  // 현재 모드에 맞는 결과 계산 (세이브 모드는 클라이언트에서 동일 검색 로직 실행)
  const result: SearchResponse = isSaveMode
    ? runSearch(saveData.players, {
        q: search.q,
        sort: search.sort,
        dir: search.dir,
        offset: (search.page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
      })
    : demoResult

  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE))

  return (
    <div>
      <div className="analyzer-head">
        <span className={`mode-tag ${isSaveMode ? 'save' : 'demo'}`}>
          {isSaveMode ? '세이브 파일' : '데모 데이터'}
        </span>
        <div className="searchbar">
          <input
            value={inputValue}
            onChange={(e) => onInput(e.target.value)}
            placeholder="이름·클럽·국적 또는 조건식: pa>=170 나이<21 pos:st 주력>=15"
            aria-label="선수 검색"
          />
        </div>
        <span className="spacer" />
        {isSaveMode && (
          <button
            className="btn"
            onClick={() => {
              setSaveResult(null)
              setInputValue(urlSearch.q)
            }}
          >
            데모로 돌아가기
          </button>
        )}
      </div>

      <p className="search-hint">
        예시:{' '}
        {EXAMPLE_QUERIES.map((ex) => (
          <code key={ex} onClick={() => onInput(ex)}>
            {ex}
          </code>
        ))}
      </p>

      <UploadZone
        parsing={parsing}
        dragging={dragging}
        setDragging={setDragging}
        onFile={handleFile}
      />
      {parseError && <p className="warn">파싱 실패: {parseError}</p>}
      {isSaveMode && <SaveMeta />}

      <div style={{ marginTop: 14 }}>
        <PlayerTable
          players={result.players}
          sort={search.sort}
          dir={search.dir}
          onSort={onSort}
          onSelect={setSelected}
        />
        <div className="pager">
          <button className="btn" disabled={search.page <= 1} onClick={() => onPage(search.page - 1)}>
            이전
          </button>
          <span className="info">
            총 {result.total.toLocaleString()}명 · {search.page} / {totalPages} 페이지
          </span>
          <button
            className="btn"
            disabled={search.page >= totalPages}
            onClick={() => onPage(search.page + 1)}
          >
            다음
          </button>
        </div>
      </div>

      {selected && (
        <div className="overlay" onClick={() => setSelected(null)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <button className="drawer-close" onClick={() => setSelected(null)} aria-label="닫기">
              ×
            </button>
            <PlayerProfile player={selected} />
          </div>
        </div>
      )}
    </div>
  )
}

function UploadZone({
  parsing,
  dragging,
  setDragging,
  onFile,
}: {
  parsing: boolean
  dragging: boolean
  setDragging: (v: boolean) => void
  onFile: (f: File) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <label
      className={`dropzone ${dragging ? 'drag' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files?.[0]
        if (file) onFile(file)
      }}
    >
      <input
        ref={inputRef}
        type="file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
      {parsing
        ? '세이브 파일을 분석하는 중… (WASM 파서 실행)'
        : 'FM2026 세이브 파일(.fm)을 여기에 끌어다 놓거나 클릭해서 선택하세요 — 파일은 서버로 전송되지 않습니다'}
    </label>
  )
}

function SaveMeta() {
  const saveData = useSaveResult()
  if (!saveData) return null
  const m = saveData.meta
  return (
    <div className="panel" style={{ marginTop: 12 }}>
      <h3>파싱 진단</h3>
      <p className="meta-diag">
        컨테이너 <code>{m.container}</code> · 압축 블록 <code>{m.blocks_found}</code>개 · 해제{' '}
        <code>{(m.bytes_decompressed / 1024 / 1024).toFixed(1)}MB</code> · 후보 레코드{' '}
        <code>{m.candidate_records.toLocaleString()}</code> · 추출 선수{' '}
        <code>{saveData.players.length.toLocaleString()}</code>명
      </p>
      {m.warnings.map((w) => (
        <p className="warn" key={w}>
          {w}
        </p>
      ))}
    </div>
  )
}
