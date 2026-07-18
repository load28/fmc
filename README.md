# FMC — FM2026 세이브 분석기

FM2026 세이브 파일을 **브라우저 안에서** 열어 선수들의 능력치·히든 능력치·잠재력(CA/PA)을
게임과 같은 화면으로 확인하고 검색하는 웹 애플리케이션입니다.

- **파서**: Rust → WebAssembly (`crates/fm-parser`). 세이브 파일은 서버로 전송되지 않고
  전부 클라이언트에서 파싱됩니다.
- **프론트엔드**: TanStack Start (React) — SSR/SSG를 최대한 활용합니다 (`web/`).

## 아키텍처

```
┌─ crates/fm-parser ─────────────────────────────┐
│ decompress.rs  zlib/gzip/zstd 컨테이너 자동 감지 │
│ scanner.rs     휴리스틱 선수 레코드 스캐너        │
│ demo.rs        결정적 데모 데이터 생성기          │
│ lib.rs         wasm-bindgen API                 │
│ bin/gen_demo   SSR용 데모 JSON 생성              │
└────────────────────────────────────────────────┘
        │ wasm-bindgen --target web        │ gen_demo
        ▼                                  ▼
┌─ web (TanStack Start) ─────────────────────────┐
│ /            랜딩            — SSG (프리렌더)    │
│ /guide       사용 가이드      — SSG (프리렌더)   │
│ /analyzer    분석기          — SSG + 런타임 SSR │
│   · 데모 모드: 검색을 URL 파라미터로 받아        │
│     서버 함수가 필터링/정렬 → SSR 렌더           │
│   · 세이브 모드: 업로드 파일을 WASM으로 파싱,     │
│     같은 검색 엔진을 클라이언트에서 실행          │
│ /players/$id 데모 선수 프로필  — 런타임 SSR      │
└────────────────────────────────────────────────┘
```

## 주요 기능

- FM 인게임과 같은 프로필 뷰: 기술/정신/신체(골키퍼는 골키핑) + FM 색상 규칙 값 칩
- 히든 능력치: 경기력 일관성, 중요 경기, 부상 성향, 다재다능, 더티 플레이, 적응력, 야망,
  논란 성향, 충성심, 압박 대처, 프로 정신, 스포츠맨십 등 (부정 항목은 색상 반전)
- CA/PA 0–200 수치 + 5성 별점 + 게이지
- 검색 문법: `pa>=170 나이<21 pos:st 주력>=15 nation:대한민국` (텍스트/스칼라/능력치/접두 필터 AND 조합)
- 정렬·페이지네이션, 프로필 드로어

## 빌드 & 실행

요구 사항: Rust(+`wasm32-unknown-unknown` 타겟, `wasm-bindgen-cli`), Node 22+

```bash
# 1) WASM 파서 빌드 → web/public/wasm
cd web && npm install
npm run build:wasm

# 2) (선택) 데모 데이터 재생성 → src/data/demo.json
npm run gen:demo

# 3) 웹 빌드 (SSG 프리렌더 포함) & 실행
npm run build
npm run start   # http://localhost:3000
```

개발 모드: `npm run dev`

테스트:

```bash
cargo test --manifest-path crates/fm-parser/Cargo.toml   # 파서 단위 테스트
node e2e/smoke.mjs                                       # 브라우저 스모크 (서버 :3000 필요)
```

## 세이브 포맷에 대한 정직한 안내

FM2026의 세이브 포맷은 **공식 문서화되어 있지 않습니다**. 파서는 다음 전략을 사용합니다:

1. 컨테이너/압축 자동 감지: zlib·gzip·zstd 스트림을 파일 전체에서 스캔해 모두 해제
2. 휴리스틱 레코드 스캔: 능력치 스케일 범위(기본 1..20, 내부 스케일 1..100 지원)의 연속
   바이트 블록 + 인접한 UTF-8/UTF-16LE 이름 문자열을 선수 레코드 후보로 추출
3. 진단 리포트: 컨테이너 종류, 블록 수, 해제 바이트, 후보 레코드 수를 UI에 표시

레이아웃이 확정되면 `ScanProfile`(JSON)만 보정하면 되도록 파이프라인과 분리되어 있습니다.
실제 세이브에서 추출이 불완전할 경우 `/guide`의 프로파일 보정 방법을 참고하세요.
데모 데이터(2,000명)로 전체 UI를 미리 사용해 볼 수 있습니다.
