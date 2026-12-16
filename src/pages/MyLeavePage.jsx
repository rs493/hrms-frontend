import { myLeaveRequestsPage, myLeaveBalancesPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applyLeave, cancelLeave, listActiveLeaveTypes } from '../api/leaveApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { LeaveBalancesTable, LeaveRequestsTable } from '../components/leave/LeaveTables'
import { localClock } from '../utils/attendance'
import { currentYear, leaveApplicationError, validId, validYear } from '../utils/leave'
import { getErrorMessage } from '../utils/errors'

const emptyForm = () => ({ leaveTypeId: '', startDate: localClock().date, endDate: localClock().date, reason: '' })
export function MyLeavePage() {
  const { user, can } = useAuth()
  const canApply = can(Permissions.LEAVE_APPLY), canRead = can(Permissions.LEAVE_VIEW_SELF)
  const canCancel = can(Permissions.LEAVE_CANCEL_SELF), canBalance = can(Permissions.LEAVE_BALANCE_VIEW_SELF)
  const canTypes = can(Permissions.LEAVE_TYPE_VIEW)
  const queryClient = useQueryClient()
  const [form, setForm] = useState(emptyForm)
  const [yearInput, setYearInput] = useState(currentYear)
  const [year, setYear] = useState(currentYear)
  const [cancelId, setCancelId] = useState('')
  const [message, setMessage] = useState(null)
  const types = useQuery({ queryKey: ['leave-types', 'active', user.userId], queryFn: ({ signal }) => listActiveLeaveTypes(signal), enabled: canApply && canTypes })
  const history = usePaginatedQuery({ queryKey: ['leave-requests', 'self', user.userId], queryFn: ({ page, size, signal }) => myLeaveRequestsPage({ page, size }, signal), enabled: canRead })
  const balances = usePaginatedQuery({ queryKey: ['leave-balances', 'self', user.userId, year], queryFn: ({ page, size, signal }) => myLeaveBalancesPage({ balanceYear: Number(year), page, size }, signal), enabled: canBalance })
  const refresh = async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['leave-requests'] }), queryClient.invalidateQueries({ queryKey: ['leave-balances'] })]) }
  const mutation = useMutation({ mutationFn: ({ action, request, id }) => action === 'apply' ? applyLeave(request) : cancelLeave(id), retry: false,
    onSuccess: async result => { setMessage({ variant: 'success', text: `Leave #${result.leaveRequestId}: ${result.status}.` }); setCancelId(''); if (result.status === 'PENDING') setForm(emptyForm()); await refresh() },
    onError: async error => { setMessage({ variant: 'error', text: getErrorMessage(error) }); await refresh() },
  })
  const busy = mutation.isPending
  function change(key, value) { setForm(previous => ({ ...previous, [key]: value })) }
  function submit(event) {
    event.preventDefault(); if (!canApply || busy) return
    const error = leaveApplicationError(form)
    if (error) { setMessage({ variant: 'error', text: error }); return }
    setMessage(null); mutation.mutate({ action: 'apply', request: { ...form, leaveTypeId: Number(form.leaveTypeId), reason: form.reason.trim() } })
  }
  function cancel(event) {
    event.preventDefault(); if (!canCancel || busy) return
    if (!validId(cancelId)) { setMessage({ variant: 'error', text: 'Enter a valid leave request ID.' }); return }
    setMessage(null); mutation.mutate({ action: 'cancel', id: Number(cancelId) })
  }
  function loadYear(event) { event.preventDefault(); if (!validYear(yearInput)) { setMessage({ variant: 'error', text: 'Enter a year from 1900 to 9999.' }); return }; setMessage(null); setYear(yearInput) }
  return <div>
    <PageHeader title="My Leave" subtitle="Apply for full-day leave, check your annual balances and track applications." />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {canApply && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">Apply for leave</h2>
      <p className="hint">Only company working days count. Weekends and registered holidays are excluded by the backend. Paid balance is deducted on approval, not submission. Approved leave blocks check-in on its working days.</p>
      {canTypes && types.isLoading && <LoadingBlock label="Loading active leave types…" />}
      {canTypes && types.isError && <ErrorState title="Unable to load leave types" description={getErrorMessage(types.error)} onRetry={() => types.refetch()} />}
      <form onSubmit={submit} noValidate><div className="form-grid">
        <FormField label="Leave type" htmlFor="leave-type" required>{canTypes && types.isSuccess ? <select className="input" id="leave-type" value={form.leaveTypeId} disabled={busy} onChange={e => change('leaveTypeId', e.target.value)}><option value="">Select active leave type</option>{types.data.map(item => <option key={item.leaveTypeId} value={item.leaveTypeId}>{item.leaveName} ({item.paid ? 'Paid' : 'Unpaid'})</option>)}</select> : <input className="input" id="leave-type" inputMode="numeric" value={form.leaveTypeId} disabled={busy} onChange={e => change('leaveTypeId', e.target.value)} placeholder="Leave type ID" />}</FormField>
        <FormField label="Start date" htmlFor="leave-start" required><input className="input" id="leave-start" type="date" min={localClock().date} value={form.startDate} disabled={busy} onChange={e => change('startDate', e.target.value)} /></FormField>
        <FormField label="End date" htmlFor="leave-end" required><input className="input" id="leave-end" type="date" min={form.startDate} value={form.endDate} disabled={busy} onChange={e => change('endDate', e.target.value)} /></FormField>
        <FormField label="Reason" htmlFor="leave-reason" className="full" required><textarea className="textarea" id="leave-reason" maxLength={500} rows={3} value={form.reason} disabled={busy} onChange={e => change('reason', e.target.value)} /></FormField>
      </div><div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit" loading={busy && mutation.variables?.action === 'apply'} disabled={busy}>Apply</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setForm(emptyForm())}>Clear</Button></div></form>
    </div></section>}
    {canBalance && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">My leave balances</h2>
      <form onSubmit={loadYear} noValidate><FormField label="Balance year" htmlFor="my-balance-year"><input className="input" id="my-balance-year" inputMode="numeric" maxLength={4} value={yearInput} onChange={e => setYearInput(e.target.value)} /></FormField><div className="inline-actions" style={{ margin: '0.75rem 0' }}><Button type="submit">Load year</Button><Button type="button" variant="secondary" disabled={balances.isFetching} onClick={() => balances.refetch()}>Refresh</Button></div></form>
      <p className="hint">Showing {year}. Unpaid leave does not require a balance.</p>{balances.isLoading && <LoadingBlock label="Loading balances…" />}{balances.isError && <ErrorState title="Unable to load balances" description={getErrorMessage(balances.error)} onRetry={() => balances.refetch()} />}{balances.isSuccess && <LeaveBalancesTable records={balances.data} />}
      <PaginationControls query={balances} disabled={busy} />
    </div></section>}
    {canCancel && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">Cancel pending leave</h2><form onSubmit={cancel} noValidate><FormField label="Leave request ID" htmlFor="cancel-leave-id" hint="Only your own pending application can be canceled."><input className="input" id="cancel-leave-id" inputMode="numeric" value={cancelId} disabled={busy} onChange={e => setCancelId(e.target.value)} /></FormField><div className="inline-actions" style={{ marginTop: '0.75rem' }}><Button type="submit" variant="danger" loading={busy && mutation.variables?.action === 'cancel'} disabled={busy}>Confirm cancellation</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => setCancelId('')}>Clear</Button></div></form></div></section>}
    {canRead && <section className="panel"><div className="panel-section"><div className="inline-actions" style={{ justifyContent: 'space-between' }}><h2 className="section-title">My applications</h2><Button type="button" variant="secondary" disabled={history.isFetching || busy} onClick={() => history.refetch()}>Refresh</Button></div>
      {history.isLoading && <LoadingBlock label="Loading leave applications…" />}{history.isError && <ErrorState title="Unable to load applications" description={getErrorMessage(history.error)} onRetry={() => history.refetch()} />}{history.isSuccess && <LeaveRequestsTable records={history.data} busy={busy} actionLabel="Select to cancel" onAction={canCancel ? item => setCancelId(String(item.leaveRequestId)) : undefined} />}
      <PaginationControls query={history} disabled={busy} />
    </div></section>}
  </div>
}
