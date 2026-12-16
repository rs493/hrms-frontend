import { Button } from './Button'
import './pagination.css'

export function PaginationControls({ query, disabled = false }) {
  if (!query.isSuccess || !query.pagination) return null
  const { totalElements, totalPages, content } = query.pagination
  const { page, size } = query
  const busy = disabled || query.isFetching
  const start = content.length ? page * size + 1 : 0
  const end = content.length ? page * size + content.length : 0
  const first = Math.max(0, Math.min(page - 2, totalPages - 5))
  const numbers = Array.from({ length: Math.min(5, totalPages) }, (_, i) => first + i)
  return <nav className="pagination-controls" aria-label="Table pagination">
    <label className="pagination-size">Rows per page
      <select className="select" value={size} disabled={busy} onChange={e => query.setSize(Number(e.target.value))}>
        {[10, 20, 50, 100].map(value => <option key={value} value={value}>{value}</option>)}
      </select>
    </label>
    <span className="pagination-summary" aria-live="polite">{start}–{end} of {totalElements} records · Page {totalPages ? page + 1 : 0} of {totalPages}</span>
    <div className="pagination-buttons">
      <Button type="button" size="sm" variant="secondary" disabled={busy || page === 0} onClick={() => query.setPage(0)}>First</Button>
      <Button type="button" size="sm" variant="secondary" disabled={busy || page === 0} onClick={() => query.setPage(page - 1)}>Previous</Button>
      {numbers.map(number => <Button key={number} type="button" size="sm" variant={number === page ? 'primary' : 'secondary'} aria-current={number === page ? 'page' : undefined} disabled={busy || number === page} onClick={() => query.setPage(number)}>{number + 1}</Button>)}
      <Button type="button" size="sm" variant="secondary" disabled={busy || page + 1 >= totalPages} onClick={() => query.setPage(page + 1)}>Next</Button>
      <Button type="button" size="sm" variant="secondary" disabled={busy || page + 1 >= totalPages} onClick={() => query.setPage(totalPages - 1)}>Last</Button>
    </div>
  </nav>
}
