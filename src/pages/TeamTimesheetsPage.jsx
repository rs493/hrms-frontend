import { teamTimesheetsPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { reviewTimesheet } from '../api/timesheetApi'
import { getMyTeam } from '../api/employeeApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { TimesheetTable } from '../components/timesheets/TimesheetTable'
import { reviewError } from '../utils/timesheet'
import { formatMinutes } from '../utils/attendance'
import { fullName } from '../utils/format'
import { getErrorMessage } from '../utils/errors'

export function TeamTimesheetsPage() {
  const { user, can } = useAuth()
  const canReview = can(Permissions.TIMESHEET_REVIEW_TEAM)
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState(null)
  const [remarks, setRemarks] = useState('')
  const [message, setMessage] = useState(null)
  const pending = usePaginatedQuery({ queryKey: ['timesheets', 'team', user.userId],
    queryFn: ({ page, size, signal }) => teamTimesheetsPage({ page, size }, signal), enabled: canReview })
  const team = useQuery({ queryKey: ['timesheets-directory', user.userId], queryFn: getMyTeam,
    enabled: canReview && can(Permissions.TEAM_VIEW) })
  const employeeLabel = employeeId => {
    const employee = (team.data ?? []).find(item => item.employeeId === employeeId)
    return employee ? `${fullName(employee.firstName, employee.lastName)} (#${employeeId})` : `Employee #${employeeId}`
  }
  const selected = pending.isSuccess ? pending.data.find(item => item.timesheetId === selectedId) : null
  const mutation = useMutation({
    mutationFn: ({ id, decision, reviewRemarks }) => reviewTimesheet(id, decision, reviewRemarks), retry: false,
    onSuccess: async result => {
      setMessage({ variant: 'success', text: `Timesheet #${result.timesheetId}: ${result.status}.` })
      setSelectedId(null); setRemarks('')
      await queryClient.invalidateQueries({ queryKey: ['timesheets'] })
    },
    onError: async error => {
      setMessage({ variant: 'error', text: getErrorMessage(error) })
      await queryClient.invalidateQueries({ queryKey: ['timesheets'] })
    },
  })
  const busy = mutation.isPending
  function select(item) { setSelectedId(item.timesheetId); setRemarks(''); setMessage(null) }
  function decide(decision) {
    if (!canReview || !selected || selected.status !== 'PENDING' || busy) return
    const error = reviewError(decision, remarks)
    if (error) { setMessage({ variant: 'error', text: error }); return }
    setMessage(null)
    mutation.mutate({ id: selected.timesheetId, decision, reviewRemarks: remarks.trim() || null })
  }
  return <div>
    <PageHeader title="Team Timesheets" subtitle="Review pending timesheets from employees who report directly to you." actions={<Button type="button" variant="secondary" disabled={busy || pending.isFetching} onClick={() => pending.refetch()}>Refresh</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {selected && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section">
      <h2 className="section-title">Review timesheet #{selected.timesheetId}</h2>
      <dl className="meta-list"><dt>Employee</dt><dd>{employeeLabel(selected.employeeId)}</dd><dt>Work date</dt><dd>{selected.workDate}</dd><dt>Work description</dt><dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{selected.workDescription}</dd><dt>Recorded / reported work</dt><dd>{formatMinutes(selected.attendanceWorkedMinutes)} / {formatMinutes(selected.workedMinutes)}</dd><dt>Recorded / requested overtime</dt><dd>{formatMinutes(selected.attendanceOvertimeMinutes)} / {formatMinutes(selected.overtimeMinutes)}</dd></dl>
      <FormField label="Review remarks" htmlFor="ts-review-remarks" hint="Optional for approval; required for rejection (maximum 500 characters)."><textarea className="textarea" id="ts-review-remarks" rows={3} maxLength={500} value={remarks} disabled={busy} onChange={event => setRemarks(event.target.value)} /></FormField>
      <div className="inline-actions" style={{ marginTop: '1rem' }}>
        <Button type="button" loading={busy && mutation.variables?.decision === 'approve'} disabled={busy || pending.isFetching} onClick={() => decide('approve')}>Approve</Button>
        <Button type="button" variant="danger" loading={busy && mutation.variables?.decision === 'reject'} disabled={busy || pending.isFetching} onClick={() => decide('reject')}>Reject</Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => { setSelectedId(null); setRemarks(''); setMessage(null) }}>Cancel</Button>
      </div>
      <p className="hint">Approval includes the requested overtime but does not change attendance or calculate pay.</p>
    </div></section>}
    <section className="panel"><div className="panel-section">
      <h2 className="section-title">Pending team timesheets</h2>
      {pending.isLoading && <LoadingBlock label="Loading team timesheets…" />}
      {pending.isError && <ErrorState title="Unable to load team timesheets" description={getErrorMessage(pending.error)} onRetry={() => pending.refetch()} />}
      {pending.isSuccess && <TimesheetTable records={pending.data} employeeLabel={employeeLabel} actionLabel="Review" canAct={item => item.status === 'PENDING'} onAction={canReview ? select : undefined} busy={busy} />}
      <PaginationControls query={pending} disabled={busy || !!selected} />
    </div></section>
  </div>
}
