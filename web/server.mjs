// 프로덕션 노드 서버: dist/client 정적 파일 + SSR fetch 핸들러(dist/server)
//
// 프리렌더(SSG)된 HTML은 쿼리 스트링이 없는 요청에만 사용한다.
// /analyzer?q=... 처럼 검색 파라미터가 붙은 요청은 정적 파일을 건너뛰고
// SSR 핸들러가 서버에서 필터링한 결과를 렌더하도록 한다.
import { serve } from 'srvx/node'
import { serveStatic } from 'srvx/static'
import handler from './dist/server/server.js'

const port = Number(process.env.PORT || 3000)
const staticFiles = serveStatic({ dir: './dist/client' })

serve({
  port,
  middleware: [
    (req, next) => {
      const url = new URL(req.url)
      const isAsset = url.pathname.includes('.')
      if (url.search && !isAsset) return next() // 쿼리 있는 페이지 요청 → SSR
      return staticFiles(req, next)
    },
  ],
  fetch: (req) => handler.fetch(req),
})

console.log(`FM2026 세이브 분석기 실행 중: http://localhost:${port}`)
