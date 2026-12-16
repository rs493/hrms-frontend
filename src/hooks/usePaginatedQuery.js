import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

// Preserve existing query-key prefixes so mutation invalidation refreshes both
// the paginated table and the legacy dashboard/lookup queries.
export function usePaginatedQuery({ queryKey, queryFn, ...options }) {
  const scope = JSON.stringify(queryKey)
  const [position, setPosition] = useState({ scope, page: 0, size: 10 })
  const page = position.scope === scope ? position.page : 0
  const size = position.size
  const result = useQuery({
    ...options,
    queryKey: [...queryKey, 'paginated', { page, size }],
    queryFn: ({ signal }) => queryFn({ page, size, signal }),
  })
  const metadata = result.data
  const totalPages = metadata?.totalPages
  useEffect(() => {
    if (position.scope !== scope) setPosition({ scope, page: 0, size })
  }, [position.scope, scope, size])
  // A mutation may remove the final row on the last page.
  useEffect(() => {
    if (totalPages != null && page > Math.max(0, totalPages - 1)) {
      setPosition({ scope, page: Math.max(0, totalPages - 1), size })
    }
  }, [scope, page, size, totalPages])
  return {
    ...result,
    data: metadata?.content,
    pagination: metadata,
    page,
    size,
    setPage: next => setPosition({ scope, page: Math.max(0, next), size }),
    setSize: next => setPosition({ scope, page: 0, size: next }),
  }
}
