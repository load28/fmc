import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [
    tsconfigPaths({ projects: ['./tsconfig.json'] }),
    tanstackStart({
      // 정적 페이지는 빌드 타임에 프리렌더(SSG).
      // /analyzer 는 데모 데이터 SSR 결과까지 통째로 구워 첫 페인트를 정적으로 제공하고,
      // 검색 파라미터가 붙으면 런타임 SSR로 서버에서 필터링해 내려준다.
      // /players/$id 는 동적 SSR 전용.
      prerender: {
        enabled: true,
        crawlLinks: false,
        failOnError: true,
      },
      pages: [
        { path: '/' },
        { path: '/guide' },
        { path: '/analyzer' },
      ],
    }),
    viteReact(),
  ],
})
