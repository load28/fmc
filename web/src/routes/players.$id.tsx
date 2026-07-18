// 데모 선수 프로필 — 서버에서 데이터를 찾아 완전한 HTML로 렌더(SSR)하는 공유 가능한 페이지.
import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { PlayerProfile } from '~/components/PlayerProfile'
import { getDemoPlayer } from '~/lib/demo-api'

export const Route = createFileRoute('/players/$id')({
  loader: async ({ params }) => {
    const player = await getDemoPlayer({ data: Number(params.id) })
    if (!player) throw notFound()
    return player
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.name} — FM2026 세이브 분석기` : 'FM2026 세이브 분석기' }],
  }),
  notFoundComponent: () => (
    <div className="panel">
      해당 선수를 찾을 수 없습니다. <Link to="/analyzer">분석기로 돌아가기</Link>
    </div>
  ),
  component: PlayerPage,
})

function PlayerPage() {
  const player = Route.useLoaderData()
  return (
    <div>
      <p style={{ marginBottom: 12 }}>
        <Link to="/analyzer" className="btn">
          ← 선수 목록으로
        </Link>
      </p>
      <PlayerProfile player={player} />
    </div>
  )
}
