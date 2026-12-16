import { myTimesheetsPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyTimesheets, submitTimesheet } from '../api/timesheetApi'
import { getMyAttendance } from '../api/attendanceApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { TimesheetTable } from '../components/timesheets/TimesheetTable'
import { formatMinutes, localClock, validCalendarDate } from '../utils/attendance'
import { completedAttendance, submissionError } from '../utils/timesheet'
import { getErrorMessage } from '../utils/errors'

const emptyForm = () => ({ workDate: localClock().date, workDescription: '', workedMinutes: '', overtimeMinutes: '0' })

export function MyTimesheetsPage() {
  const { user, can } = useAuth()
  const canSubmit = can(Permissions.TIMESHEET_SUBMIT)
  const canRead = can(Permissions.TIMESHEET_VIEW_SELF)
  const canReadAttendance = can(Permissions.ATTENDANCE_VIEW_SELF)
  const queryClient = useQueryClient()
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState(null)
  const today = localClock().date
  const validDate = validCalendarDate(form.workDate) && form.workDate <= today
  const history = usePaginatedQuery({
    queryKey: ['timesheets', 'self', user.userId],
    queryFn: ({ page, size, signal }) => myTimesheetsPage({ page, size }, signal), enabled: canRead,
  })
  const submissionHistory = useQuery({ queryKey: ['timesheets', 'self', user.userId], queryFn: ({ signal }) => getMyTimesheets(signal), enabled: canRead && canSubmit })
  const attendance = useQuery({
    queryKey: ['attendance', 'self', user.userId, 'me', { from: form.workDate, to: form.workDate }],
    queryFn: ({ signal }) => getMyAttendance({ from: form.workDate, to: form.workDate }, signal),
    enabled: canSubmit && canReadAttendance && validDate,
  })
  const record = canReadAttendance && attendance.isSuccess && validDate
    ? attendance.data.find(item => item.attendanceDate === form.workDate) ?? null : undefined
  const existing = canRead && submissionHistory.isSuccess ? submissionHistory.data.find(item => item.workDate === form.workDate) : undefined
  const mutation = useMutation({
    mutationFn: submitTimesheet, retry: false,
    onSuccess: async result => {
      setMessage({ variant: 'success', text: `Timesheet #${result.timesheetId} submitted for review.` })
      setForm(emptyForm())
      await queryClient.invalidateQueries({ queryKey: ['timesheets'] })
    },
    onError: async error => {
      setMessage({ variant: 'error', text: getErrorMessage(error) })
      await queryClient.invalidateQueries({ queryKey: ['timesheets'] })
    },
  })
  const busy = mutation.isPending
  function change(key, value) {
    setMessage(null)
    setForm(previous => ({ ...previous, [key]: value }))
  }
  function selectRejected(item) {
    setMessage(null)
    setForm({ workDate: item.workDate, workDescription: item.workDescription,
      workedMinutes: String(item.workedMinutes), overtimeMinutes: String(item.overtimeMinutes) })
  }
  function submit(event) {
    event.preventDefault()
    if (!canSubmit || busy) return
    const error = submissionError(form, today, record, existing)
    if (error) { setMessage({ variant: 'error', text: error }); return }
    setMessage(null)
    mutation.mutate({ workDate: form.workDate, workDescription: form.workDescription.trim(),
      workedMinutes: Number(form.workedMinutes), overtimeMinutes: Number(form.overtimeMinutes) })
  }
  return <div>
    <PageHeader title="My Timesheets" subtitle="Submit daily work details after check-out and track your manager's decision." />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {canSubmit && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section">
      <h2 className="section-title">{existing?.status === 'REJECTED' ? 'Resubmit rejected timesheet' : 'Submit daily timesheet'}</h2>
      <p className="hint">One timesheet per attendance date. Enter total worked minutes including overtime; overtime is not added a second time. Use the original working date for an overnight shift.</p>
      {existing?.status === 'REJECTED' && <Alert variant="info">Previous rejection: {existing.reviewRemarks || '—'} <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => selectRejected(existing)}>Load previous details</Button></Alert>}
      {existing && existing.status !== 'REJECTED' && <Alert variant="info">A {existing.status.toLowerCase()} timesheet already exists for this date.</Alert>}
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormField label="Work date (IST)" htmlFor="ts-date" required><input className="input" id="ts-date" type="date" max={today} value={form.workDate} disabled={busy} onChange={event => { setMessage(null); setForm({ ...form, workDate: event.target.value, workedMinutes: '', overtimeMinutes: '0' }) }} /></FormField>
          <div className="full">
            {canReadAttendance && validDate && attendance.isLoading && <p className="hint">Loading attendance for this date…</p>}
            {canReadAttendance && validDate && attendance.isError && <Alert variant="info">Unable to load attendance. You may retry or enter minutes manually; the backend validates them. <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => attendance.refetch()}>Retry</Button></Alert>}
            {record === null && <Alert variant="info">No attendance found for this work date.</Alert>}
            {record && <div><p className="hint">Attendance: {record.status} · Worked {formatMinutes(record.workedMinutes)} · Overtime {formatMinutes(record.overtimeMinutes)}</p>
              {completedAttendance(record) ? <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setForm(previous => ({ ...previous, workedMinutes: String(record.workedMinutes), overtimeMinutes: String(record.overtimeMinutes ?? 0) }))}>Use recorded minutes</Button> : <Alert variant="info">Completed attendance with positive worked minutes is required.</Alert>}
            </div>}
            {!canReadAttendance && <p className="hint">Attendance viewing permission is not assigned. Enter minutes manually; the backend checks the recorded duration.</p>}
          </div>
          <FormField label="Worked minutes (total)" htmlFor="ts-worked" required hint="For example, 8 hours = 480 minutes."><input className="input" id="ts-worked" type="number" min="1" step="1" value={form.workedMinutes} disabled={busy} onChange={event => change('workedMinutes', event.target.value)} /></FormField>
          <FormField label="Requested overtime minutes" htmlFor="ts-overtime" required><input className="input" id="ts-overtime" type="number" min="0" step="1" value={form.overtimeMinutes} disabled={busy} onChange={event => change('overtimeMinutes', event.target.value)} /></FormField>
          <FormField label="Work description" htmlFor="ts-description" className="full" required hint="Summarize the work completed that day (maximum 500 characters)."><textarea className="textarea" id="ts-description" rows={4} maxLength={500} value={form.workDescription} disabled={busy} onChange={event => change('workDescription', event.target.value)} /></FormField>
        </div>
        <div className="inline-actions" style={{ marginTop: '1rem' }}>
          <Button type="submit" loading={busy} disabled={!validDate || (canReadAttendance && attendance.isLoading) || (record !== undefined && !completedAttendance(record)) || Boolean(existing && existing.status !== 'REJECTED')}>{existing?.status === 'REJECTED' ? 'Resubmit' : 'Submit timesheet'}</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => { setForm(emptyForm()); setMessage(null) }}>Clear</Button>
        </div>
      </form>
    </div></section>}
    {canRead && <section className="panel"><div className="panel-section">
      <div className="inline-actions" style={{ justifyContent: 'space-between' }}><h2 className="section-title">My timesheet history</h2><Button type="button" variant="secondary" disabled={busy || history.isFetching} onClick={() => history.refetch()}>Refresh</Button></div>
      {history.isLoading && <LoadingBlock label="Loading timesheets…" />}
      {history.isError && <ErrorState title="Unable to load timesheets" description={getErrorMessage(history.error)} onRetry={() => history.refetch()} />}
      {history.isSuccess && <TimesheetTable records={history.data} actionLabel="Correct and resubmit" canAct={item => item.status === 'REJECTED'} onAction={canSubmit ? selectRejected : undefined} busy={busy} />}
      <PaginationControls query={history} disabled={busy} />
    </div></section>}
  </div>
}
