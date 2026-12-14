import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { checkIn, checkOut, getMyAttendance } from '../api/attendanceApi'
import { getMyProfile } from '../api/employeeApi'
import { getMyShift } from '../api/shiftApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { AttendanceHistory } from '../components/attendance/AttendanceHistory'
import { AttendanceStatus } from '../components/attendance/AttendanceTable'
import { deadlineExpired, pendingAttendance, shiftAttendanceDate } from '../utils/attendance'
import { shiftTiming } from '../utils/shift'
import { formatDateTime } from '../utils/format'
import { getErrorMessage } from '../utils/errors'

export function MyAttendancePage() {
  const { user, can } = useAuth()
  const canMark = can(Permissions.ATTENDANCE_MARK)
  const canRead = can(Permissions.ATTENDANCE_VIEW_SELF)
  const canProfile = can(Permissions.PROFILE_VIEW_SELF)
  const queryClient = useQueryClient()
  const [message, setMessage] = useState(null)
  const [lastResult, setLastResult] = useState(null)
  const profile = useQuery({ queryKey: ['my-profile', user.userId], queryFn: getMyProfile, enabled: canProfile })
  const profileUnavailable = canProfile && (profile.error?.status === 403 || profile.error?.status === 404 || (profile.isSuccess && profile.data?.status !== 'ACTIVE'))
  const shift = useQuery({ queryKey: ['my-shift', user.userId, profile.data?.shiftId], queryFn: getMyShift, enabled: canProfile && profile.isSuccess && !profileUnavailable })
  const records = useQuery({
    queryKey: ['attendance', 'self', user.userId, 'me', {}],
    queryFn: ({ signal }) => getMyAttendance({}, signal),
    enabled: canRead && !profileUnavailable,
    refetchInterval: 30000,
  })
  const mutation = useMutation({
    mutationFn: action => action === 'in' ? checkIn() : checkOut(),
    retry: false,
    onSuccess: async (record, action) => {
      setLastResult(record)
      setMessage({ variant: 'success', text: action === 'in' ? 'Check-in recorded.' : 'Check-out recorded.' })
      await queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: async error => {
      setMessage({ variant: 'error', text: getErrorMessage(error) })
      await queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
  })
  // Never infer ABSENT from missing data. Use the server's returned status.
  const knownRecords = canRead && records.isSuccess
  const pending = knownRecords ? pendingAttendance(records.data) : pendingAttendance(lastResult ? [lastResult] : [])
  const currentDate = shift.isSuccess && shift.data ? shiftAttendanceDate(shift.data) : null
  const current = knownRecords && currentDate ? records.data.find(record => record.attendanceDate === currentDate) : null
  const openRecord = pending.length === 1 ? pending[0] : null
  const displayed = openRecord ?? current ?? (!knownRecords ? lastResult : null)
  const expired = openRecord && deadlineExpired(openRecord)
  const missingShift = shift.isSuccess && shift.data == null
  const busy = mutation.isPending
  const refresh = () => {
    if (canProfile) void profile.refetch()
    if (shift.isSuccess || shift.isError) void shift.refetch()
    if (canRead && !profileUnavailable) void records.refetch()
  }
  const mark = action => { if (canMark && !busy && !profileUnavailable) { setMessage(null); mutation.mutate(action) } }
  return <div>
    <PageHeader title="My Attendance" subtitle="Record attendance and view your working dates. Times are displayed in IST." actions={<Button variant="secondary" type="button" onClick={refresh} disabled={busy}>Refresh</Button>} />
    {profileUnavailable ? <Alert variant="info">An active employee profile is required for personal attendance. Use Employee Attendance to view other employees if authorized.</Alert> : <>
      {message && <Alert variant={message.variant}>{message.text}</Alert>}
      <section className="panel">
        <div className="panel-section stack">
          <h2 className="section-title">Assigned shift and current attendance</h2>
          {canProfile && profile.isError && <Alert variant="error">{getErrorMessage(profile.error)}</Alert>}
          {shift.isLoading ? <LoadingBlock label="Loading assigned shift…" /> : shift.isError ? <Alert variant="error">{getErrorMessage(shift.error)}</Alert> : shift.data ? <dl className="meta-list"><dt>Shift</dt><dd>{shift.data.shiftName}</dd><dt>Timings (IST)</dt><dd>{shiftTiming(shift.data)}</dd><dt>Grace</dt><dd>{shift.data.graceMinutes} min</dd><dt>Current working date</dt><dd>{currentDate}</dd></dl> : <p className="hint">{missingShift ? 'No shift assigned. Contact HR before checking in.' : 'Shift details are unavailable.'}</p>}
          {canRead && records.isLoading && <LoadingBlock label="Loading attendance status…" />}
          {canRead && records.isError && <ErrorState title="Unable to load attendance status" description={getErrorMessage(records.error)} onRetry={() => records.refetch()} />}
          {displayed ? <dl className="meta-list"><dt>Recorded working date</dt><dd>{displayed.attendanceDate}</dd><dt>Status</dt><dd><AttendanceStatus status={displayed.status} /></dd><dt>Recorded shift</dt><dd>{displayed.shiftName}</dd><dt>Check-in (IST)</dt><dd>{formatDateTime(displayed.checkIn)}</dd><dt>Check-out (IST)</dt><dd>{formatDateTime(displayed.checkOut)}</dd><dt>Check-out deadline (IST)</dt><dd>{formatDateTime(displayed.checkOutDeadline)}</dd></dl> : <p className="hint">{knownRecords && currentDate ? 'No record for this working date.' : 'Current attendance status is unavailable.'}</p>}
          {expired && <Alert variant="info">The displayed check-out deadline has passed. The backend will reject late check-out; the record may remain pending until the scheduler runs.</Alert>}
          {pending.length > 1 && <Alert variant="error">Multiple pending attendance records exist. Contact HR.</Alert>}
          {canMark && <div className="inline-actions">
            <Button type="button" loading={busy && mutation.variables === 'in'} disabled={busy || missingShift || pending.length > 1} onClick={() => mark('in')}>Check in</Button>
            <Button type="button" variant="secondary" loading={busy && mutation.variables === 'out'} disabled={busy || (knownRecords && pending.length !== 1)} onClick={() => mark('out')}>Check out</Button>
          </div>}
          {canMark && <p className="hint">The server validates attendance and uses server time, including the deadline and duplicate check-in rules. Refresh if your status changes. Weekend and holiday check-in is allowed.</p>}
          {!canRead && <p className="hint">Attendance history requires ATTENDANCE_VIEW_SELF permission.</p>}
        </div>
      </section>
      {canRead && <AttendanceHistory self />}
    </>}
  </div>
}
