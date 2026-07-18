import { formatValue } from '~/lib/attributes'
import type { Player, SortKey } from '~/lib/types'

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'name', label: '이름' },
  { key: 'age', label: '나이', numeric: true },
  { key: 'club', label: '클럽' },
  { key: 'nation', label: '국적' },
  { key: 'ca', label: '현재 능력', numeric: true },
  { key: 'pa', label: '잠재 능력', numeric: true },
  { key: 'value', label: '가치', numeric: true },
]

export function PlayerTable({
  players,
  sort,
  dir,
  onSort,
  onSelect,
}: {
  players: Player[]
  sort: SortKey
  dir: 'asc' | 'desc'
  onSort: (key: SortKey) => void
  onSelect: (player: Player) => void
}) {
  return (
    <div className="table-wrap">
      <table className="players">
        <thead>
          <tr>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                className={sort === col.key ? 'sorted' : undefined}
                onClick={() => onSort(col.key)}
              >
                {col.label}
                {sort === col.key ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
              </th>
            ))}
            <th>포지션</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id} onClick={() => onSelect(p)}>
              <td className="name">{p.name}</td>
              <td className="num">{p.age || '-'}</td>
              <td>{p.club}</td>
              <td>{p.nation}</td>
              <td className="num">{p.ca}</td>
              <td className="num">{p.pa}</td>
              <td className="num">{formatValue(p.value)}</td>
              <td>{p.positions.join(', ')}</td>
            </tr>
          ))}
          {players.length === 0 && (
            <tr>
              <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-dim)' }}>
                조건에 맞는 선수가 없습니다.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
