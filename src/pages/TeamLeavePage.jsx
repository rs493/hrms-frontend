import { teamLeaveRequestsPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { approveLeave, rejectLeave } from '../api/leaveApi'
import { getMyTeam } from '../api/employeeApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { LeaveRequestsTable } from '../components/leave/LeaveTables'
import { fullName } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { reviewError } from '../utils/leave'

export function TeamLeavePage() {
  const { user, can } = useAuth()
  const canReview = can(Permissions.LEAVE_REVIEW_TEAM)
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState(null)
  const [remarks, setRemarks] = useState('')
  const [message, setMessage] = useState(null)
  const pending = usePaginatedQuery({ queryKey: ['leave-requests', 'team', user.userId], queryFn: ({ page, size, signal }) => teamLeaveRequestsPage({ page, size }, signal), enabled: canReview })
  const team = useQuery({ queryKey: ['leave-team-directory', user.userId], queryFn: getMyTeam, enabled: canReview && can(Permissions.TEAM_VIEW) })
  const employeeLabel = id => { const employee = (team.data ?? []).find(item => item.employeeId === id); return employee ? `${fullName(employee.firstName, employee.lastName)} (#${id})` : `Employee #${id}` }
  const selected = pending.isSuccess ? pending.data.find(item => item.leaveRequestId === selectedId) : null
  const refresh = async () => { await Promise.all(['leave-requests', 'leave-balances', 'attendance'].map(key => queryClient.invalidateQueries({ queryKey: [key] }))) }
  const mutation = useMutation({ mutationFn: ({ id, decision, reviewRemarks }) => decision === 'approve' ? approveLeave(id, reviewRemarks) : rejectLeave(id, reviewRemarks), retry: false,
    onSuccess: async result => { setMessage({ variant: 'success', text: `Leave #${result.leaveRequestId}: ${result.status}.` }); setSelectedId(null); setRemarks(''); await refresh() },
    onError: async error => { setMessage({ variant: 'error', text: getErrorMessage(error) }); await refresh() },
  })
  const busy = mutation.isPending
  function decide(decision) {
    if (!canReview || !selected || selected.status !== 'PENDING' || busy) return
    const error = reviewError(decision, remarks)
    if (error) { setMessage({ variant: 'error', text: error }); return }
    setMessage(null); mutation.mutate({ id: selected.leaveRequestId, decision, reviewRemarks: remarks.trim() || null })
  }
  return <div><PageHeader title="Team Leave" subtitle="Review pending applications from direct reporting employees." actions={<Button type="button" variant="secondary" disabled={busy || pending.isFetching} onClick={() => pending.refetch()}>Refresh</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {selected && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">Review leave #{selected.leaveRequestId}</h2><dl className="meta-list"><dt>Employee</dt><dd>{employeeLabel(selected.employeeId)}</dd><dt>Leave type</dt><dd>{selected.leaveName} ({selected.paid ? 'Paid' : 'Unpaid'})</dd><dt>Dates</dt><dd>{selected.startDate} to {selected.endDate}</dd><dt>Working days</dt><dd>{selected.totalDays}</dd><dt>Reason</dt><dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{selected.reason}</dd></dl>
      <FormField label="Review remarks" htmlFor="leave-review" hint="Optional for approval; required for rejection. Maximum 500 characters."><textarea className="textarea" id="leave-review" maxLength={500} rows={3} value={remarks} disabled={busy} onChange={e => setRemarks(e.target.value)} /></FormField><div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="button" loading={busy && mutation.variables?.decision === 'approve'} disabled={busy || pending.isFetching} onClick={() => decide('approve')}>Approve</Button><Button type="button" variant="danger" loading={busy && mutation.variables?.decision === 'reject'} disabled={busy || pending.isFetching} onClick={() => decide('reject')}>Reject</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => { setSelectedId(null); setRemarks('') }}>Close</Button></div><p className="hint">Approval revalidates the leave balance and conflicting attendance on the server.</p>
    </div></section>}
    <section className="panel"><div className="panel-section"><h2 className="section-title">Pending team applications</h2>{pending.isLoading && <LoadingBlock label="Loading pending leave…" />}{pending.isError && <ErrorState title="Unable to load team leave" description={getErrorMessage(pending.error)} onRetry={() => pending.refetch()} />}{pending.isSuccess && <LeaveRequestsTable records={pending.data} employeeLabel={employeeLabel} actionLabel="Review" busy={busy} onAction={canReview ? item => { setSelectedId(item.leaveRequestId); setRemarks(''); setMessage(null) } : undefined} />}
      <PaginationControls query={pending} disabled={busy || !!selected} /></div></section>
  </div>
}
