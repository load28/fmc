// FM 인게임 프로필 화면을 본뜬 선수 상세 뷰.
// 기술/정신/신체(또는 골키핑) 3단 + 히든 능력치 + CA/PA 별점을 모두 표시한다.
import {
  GOALKEEPING,
  HIDDEN,
  HIDDEN_NEGATIVE,
  MENTAL,
  PHYSICAL,
  TECHNICAL,
  attrValueClass,
  footLabel,
  formatValue,
  starHalves,
  type AttrPair,
} from '~/lib/attributes'
import type { Player } from '~/lib/types'

function Stars({ value }: { value: number }) {
  const halves = starHalves(value)
  const full = Math.floor(halves / 2)
  const half = halves % 2 === 1
  return (
    <span className="stars" aria-label={`${halves / 2}성`}>
      {'★'.repeat(full)}
      {half ? '⯨' : ''}
      <span className="dim">{'★'.repeat(Math.max(0, 5 - full - (half ? 1 : 0)))}</span>
    </span>
  )
}

function AttrList({
  title,
  labels,
  values,
  negativeKeys,
  className,
}: {
  title: string
  labels: readonly AttrPair[]
  values: number[]
  negativeKeys?: Set<string>
  className?: string
}) {
  return (
    <div className={`panel ${className ?? ''}`}>
      <h3>{title}</h3>
      <div className="attr-list">
        {labels.map(([key, ko], i) => {
          const v = values[i] ?? 0
          // 부정적 능력치(부상 성향 등)는 색상 스케일을 반전해서 표시
          const display = negativeKeys?.has(key) ? 21 - v : v
          return (
            <div className="attr-item" key={key}>
              <span className="k">{ko}</span>
              <span className={attrValueClass(display)}>{v}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function PlayerProfile({ player }: { player: Player }) {
  const isGk = player.positions[0] === 'GK' && player.goalkeeping
  const hiddenValues = HIDDEN.map(([key]) => (player.hidden as unknown as Record<string, number>)[key] ?? 0)

  return (
    <div>
      <div className="profile-header">
        <div className="who">
          <h2>{player.name}</h2>
          <div className="sub">
            {player.club} · {player.nation}
            {player.age > 0 && <> · {player.age}세{player.dob ? ` (${player.dob})` : ''}</>}
          </div>
          <div className="pos-badges">
            {player.positions.map((pos) => (
              <span className="pos-badge" key={pos}>{pos}</span>
            ))}
          </div>
        </div>

        <dl className="bio">
          <dt>신장 / 체중</dt>
          <dd>{player.height_cm ? `${player.height_cm}cm / ${player.weight_kg}kg` : '-'}</dd>
          <dt>왼발 / 오른발</dt>
          <dd>{footLabel(player.foot_left)} / {footLabel(player.foot_right)}</dd>
          <dt>성격</dt>
          <dd>{player.personality}</dd>
          <dt>추정 가치</dt>
          <dd>{formatValue(player.value)}</dd>
        </dl>

        <div className="ability-box">
          <div className="ability-row">
            <span className="label">현재 능력</span>
            <Stars value={player.ca} />
            <span className="ability-num">{player.ca}</span>
          </div>
          <div className="ability-row">
            <span className="label">잠재 능력</span>
            <Stars value={player.pa} />
            <span className="ability-num">{player.pa}</span>
          </div>
          <div className="ability-row">
            <span className="label">CA</span>
            <div className="ability-bar"><div className="ca-fill" style={{ width: `${(player.ca / 200) * 100}%` }} /></div>
          </div>
          <div className="ability-row">
            <span className="label">PA</span>
            <div className="ability-bar"><div className="pa-fill" style={{ width: `${(player.pa / 200) * 100}%` }} /></div>
          </div>
        </div>
      </div>

      <div className="attr-grid">
        {isGk ? (
          <AttrList title="골키핑" labels={GOALKEEPING} values={player.goalkeeping!} />
        ) : (
          <AttrList title="기술 (Technical)" labels={TECHNICAL} values={player.technical} />
        )}
        <AttrList title="정신 (Mental)" labels={MENTAL} values={player.mental} />
        <AttrList title="신체 (Physical)" labels={PHYSICAL} values={player.physical} />
        <AttrList
          title="숨겨진 능력치 (Hidden)"
          labels={HIDDEN}
          values={hiddenValues}
          negativeKeys={HIDDEN_NEGATIVE}
          className="hidden-panel"
        />
      </div>
    </div>
  )
}
