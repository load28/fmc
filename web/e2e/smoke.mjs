// 브라우저 스모크 테스트.
// 사전 조건: `npm run build && npm run start` 로 서버가 :3000 에 떠 있어야 한다.
// 실행: node e2e/smoke.mjs
import { chromium } from 'playwright'
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.env.BASE_URL ?? 'http://localhost:3000'

// 합성 세이브 파일: zlib 블록 안에 이름 + 능력치 런(1..20)을 심어 파서 전체 경로를 검증
function makeFixture() {
  const payload = [Buffer.alloc(300)]
  for (const name of ['Son Heungmin', 'Kim Minjae', 'Lee Kangin']) {
    payload.push(Buffer.from(`\0\0${name}\0\0`, 'latin1'))
    payload.push(Buffer.from(Array.from({ length: 45 }, (_, i) => (i % 16) + 5)))
    payload.push(Buffer.alloc(100))
  }
  const blob = Buffer.concat([
    Buffer.alloc(32, 0xaa),
    deflateSync(Buffer.concat(payload)),
    Buffer.alloc(32, 0xbb),
  ])
  const path = join(tmpdir(), 'fmc-e2e-test.fm')
  writeFileSync(path, blob)
  return path
}

const fixturePath = makeFixture()
const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`)
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium',
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

// 1. 분석기 SSR 로드 + 하이드레이션
await page.goto(`${BASE}/analyzer`, { waitUntil: 'networkidle' })
check('analyzer loads 50 rows', (await page.locator('table.players tbody tr').count()) === 50)

// 2. 검색 → 서버 RPC 필터링
await page.fill('input[aria-label="선수 검색"]', 'pa>=190 나이<24')
await page.waitForTimeout(900)
const total = await page.locator('.pager .info').textContent()
check('query filters via RPC', /총 \d+명/.test(total) && !total.includes('2,000'), total.trim())

// 3. 프로필 드로어 (히든 능력치 포함)
await page.locator('table.players tbody tr').first().click()
await page.waitForSelector('.drawer')
const drawer = await page.locator('.drawer').textContent()
check(
  'profile drawer shows hidden attrs',
  drawer.includes('숨겨진 능력치') && drawer.includes('경기력 일관성') && drawer.includes('잠재 능력'),
)
await page.locator('.drawer-close').click()

// 4. 정렬
await page.locator('table.players thead th', { hasText: '잠재 능력' }).click()
await page.waitForTimeout(700)
const firstPa = await page.locator('table.players tbody tr').first().locator('td').nth(5).textContent()
check('sort by PA desc', Number(firstPa) === 200, `first PA=${firstPa}`)

// 5. 세이브 업로드 → WASM 파싱
await page.setInputFiles('input[type="file"]', fixturePath)
await page.waitForSelector('.mode-tag.save', { timeout: 20000 })
const body = await page.locator('table.players').textContent()
check('wasm parses synthetic save', body.includes('Son Heungmin') || body.includes('Kim Minjae'))

// 6. 세이브 모드 로컬 검색
await page.fill('input[aria-label="선수 검색"]', 'Son')
await page.waitForTimeout(600)
check('local search in save mode', (await page.locator('table.players tbody').textContent()).includes('Son Heungmin'))

// 7. 데모 복귀
await page.locator('button', { hasText: '데모로 돌아가기' }).click()
await page.waitForSelector('.mode-tag.demo')
check('return to demo mode', true)

check('no page errors', errors.length === 0, errors.join(' + '))

await browser.close()
process.exit(results.every((r) => r.ok) ? 0 : 1)
