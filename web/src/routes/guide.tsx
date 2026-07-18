import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/guide')({
  head: () => ({
    meta: [{ title: '사용 가이드 — FM2026 세이브 분석기' }],
  }),
  component: Guide,
})

function Guide() {
  return (
    <article className="prose">
      <h1>사용 가이드</h1>

      <h2>동작 방식</h2>
      <p>
        분석기 페이지에서 FM2026 세이브 파일을 선택하면 Rust로 작성되어 WebAssembly로 컴파일된
        파서가 <strong>브라우저 안에서</strong> 파일을 처리합니다. 압축 해제(zlib·gzip·zstd 자동
        감지) → 선수 레코드 스캔 → 능력치 추출 순서로 진행되며, 파일은 어떤 서버로도 전송되지
        않습니다.
      </p>

      <h2>검색 문법</h2>
      <p>검색창에 공백으로 구분해 여러 조건을 조합할 수 있습니다. 모든 조건은 AND로 결합됩니다.</p>
      <table>
        <thead>
          <tr>
            <th>형태</th>
            <th>예시</th>
            <th>설명</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>텍스트</td>
            <td><code>손흥민</code>, <code>seoul</code></td>
            <td>이름·클럽·국적 부분 일치</td>
          </tr>
          <tr>
            <td>스칼라 비교</td>
            <td><code>pa&gt;=170</code>, <code>나이&lt;21</code>, <code>키&gt;185</code></td>
            <td>ca/pa(능력/잠재/포텐), age(나이), height(키), weight(몸무게), value(가치)</td>
          </tr>
          <tr>
            <td>능력치 비교</td>
            <td><code>주력&gt;=16</code>, <code>침착성&gt;14</code>, <code>pace&gt;=15</code></td>
            <td>모든 기술·정신·신체·골키핑·히든 능력치 (한글/영문 키)</td>
          </tr>
          <tr>
            <td>접두 필터</td>
            <td><code>pos:st</code>, <code>nation:대한민국</code>, <code>club:seoul</code></td>
            <td>포지션·국적·클럽·이름 지정 검색</td>
          </tr>
        </tbody>
      </table>

      <h2>히든 능력치</h2>
      <p>
        프로필 화면의 보라색 패널에서 게임이 숨기는 수치를 보여줍니다: 경기력 일관성, 중요 경기,
        부상 성향, 다재다능, 더티 플레이, 적응력, 야망, 논란 성향, 충성심, 압박 대처, 프로 정신,
        스포츠맨십, 차분한 기질. 부상 성향처럼 <em>높을수록 나쁜</em> 항목은 색상이 반전되어
        표시됩니다. 현재/잠재 능력(CA/PA)은 0-200 수치와 5성 별점으로 함께 표기됩니다.
      </p>

      <h2>세이브 포맷에 대한 정직한 안내</h2>
      <p>
        FM2026의 세이브 포맷은 <strong>공식적으로 문서화되어 있지 않습니다</strong>. 이 도구의
        파서는 컨테이너/압축을 자동 감지한 뒤 휴리스틱(1~20 또는 1~100 범위의 연속 바이트 블록,
        인접한 이름 문자열)으로 선수 레코드를 찾습니다. 게임 패치에 따라 레이아웃이 바뀔 수 있어
        추출이 불완전할 수 있으며, 이 경우 파싱 진단 패널의 정보(컨테이너 종류, 블록 수, 후보
        레코드 수)를 참고해 스캔 프로파일을 보정할 수 있습니다.
      </p>
      <p>스캔 프로파일은 JSON으로 조정 가능하며 기본값은 다음과 같습니다:</p>
      <pre>{`{
  "min_run": 36,        // 능력치 블록으로 인정할 최소 연속 바이트 수
  "max_run": 96,
  "value_min": 1,       // 1..20 = 표시 스케일, 1..100 = 내부 스케일
  "value_max": 20,
  "name_window": 512,   // 이름 문자열 탐색 범위(바이트)
  "min_name_len": 5,
  "max_players": 50000
}`}</pre>

      <h2>기술 구성</h2>
      <ul>
        <li>파서: Rust → WebAssembly (wasm-bindgen), zlib/gzip/zstd 해제 지원</li>
        <li>프론트엔드: TanStack Start (React) — 홈·가이드·분석기 첫 화면은 빌드 타임 프리렌더(SSG)</li>
        <li>데모 모드 검색: URL 쿼리 기반 서버 사이드 필터링(SSR), 선수 프로필 페이지도 SSR</li>
        <li>세이브 모드 검색: 파싱 결과를 클라이언트 메모리에 두고 동일한 검색 엔진으로 즉시 필터링</li>
      </ul>
    </article>
  )
}
