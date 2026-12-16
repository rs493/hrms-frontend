import { usePaginatedQuery } from '../../hooks/usePaginatedQuery'
import { PaginationControls } from '../../components/ui/PaginationControls'
import { useState } from 'react'
import { employeeAttendancePage, myAttendancePage } from '../../api/paginationApi'
import { useAuth } from '../../auth/AuthContext'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { FormField } from '../ui/FormField'
import { ErrorState, LoadingBlock } from '../ui/StateBlock'
import { AttendanceTable } from './AttendanceTable'
import { getErrorMessage } from '../../utils/errors'
import { validateRange } from '../../utils/attendance'

export function AttendanceHistory({ employeeId, self = false }) {
  const { user } = useAuth()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [range, setRange] = useState({})
  const [error, setError] = useState('')
  const query = usePaginatedQuery({
    queryKey: ['attendance', self ? 'self' : 'employee', user.userId, self ? 'me' : employeeId, range],
    queryFn: ({ page, size, signal }) => self ? myAttendancePage({ ...range, page, size }, signal) : employeeAttendancePage(employeeId, { ...range, page, size }, signal),
  })
  function submit(event) {
    event.preventDefault()
    const validation = validateRange(from, to)
    setError(validation)
    if (validation) return
    setRange(from && to ? { from, to } : {})
  }
  function clear() { setFrom(''); setTo(''); setRange({}); setError('') }
  return <section className="panel" style={{ marginTop: '1rem' }}>
    <div className="panel-section">
      <h2 className="section-title">Attendance history</h2>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormField label="From date" htmlFor="attendance-from"><input id="attendance-from" className="input" type="date" value={from} onChange={event => setFrom(event.target.value)} /></FormField>
          <FormField label="To date" htmlFor="attendance-to"><input id="attendance-to" className="input" type="date" value={to} onChange={event => setTo(event.target.value)} /></FormField>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="inline-actions" style={{ marginTop: '1rem' }}>
          <Button type="submit">Apply dates</Button><Button type="button" variant="secondary" onClick={clear}>Clear dates</Button>
          <Button type="button" variant="secondary" disabled={query.isFetching} onClick={() => query.refetch()}>Refresh</Button>
        </div>
      </form>
      <p className="hint">{range.from ? `Showing ${range.from} to ${range.to}, inclusive.` : 'Showing all recorded dates.'} Overtime is recorded time, not approved or payable overtime.</p>
    </div>
    {query.isLoading ? <LoadingBlock label="Loading attendance…" /> : query.isError ? <ErrorState title="Unable to load attendance" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} /> : <AttendanceTable records={query.data} />}
      <PaginationControls query={query} />
  </section>
}
