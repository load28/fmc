import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import appCss from '~/styles/app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'FM2026 세이브 분석기' },
      {
        name: 'description',
        content:
          'FM2026 세이브 파일을 브라우저에서 WebAssembly(Rust)로 파싱해 선수 능력치·히든 능력치·잠재력을 검색하고 확인하는 도구',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-badge">FM</span>
          <span>2026 세이브 분석기</span>
        </Link>
        <nav className="topnav">
          <Link to="/" activeOptions={{ exact: true }} activeProps={{ className: 'active' }}>
            홈
          </Link>
          <Link to="/analyzer" activeProps={{ className: 'active' }}>
            분석기
          </Link>
          <Link to="/guide" activeProps={{ className: 'active' }}>
            가이드
          </Link>
        </nav>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <footer className="footer">
        세이브 파일은 서버로 전송되지 않으며 브라우저 안에서만(WebAssembly) 파싱됩니다.
      </footer>
    </div>
  )
}
