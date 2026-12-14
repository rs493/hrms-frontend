import { EmptyState } from '../ui/StateBlock'
import { formatDateTime } from '../../utils/format'
import { formatMinutes } from '../../utils/attendance'

const statusClasses = {
  PRESENT: 'success', LATE: 'warning', HALF_DAY: 'warning', ABSENT: 'danger',
  PENDING: 'warning', ON_LEAVE: 'neutral',
}

export function AttendanceStatus({ status }) {
  return <span className={`badge badge-${statusClasses[status] ?? 'neutral'}`}>{status?.replaceAll('_', ' ') ?? 'Not recorded'}</span>
}

export function AttendanceTable({ records }) {
  if (!records?.length) return <EmptyState title="No attendance records" description="A missing record is not an ABSENT status. Holidays and weekly offs may have no record." />
  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th>Working date</th><th>Shift snapshot (IST)</th><th>Status</th><th>Check-in (IST)</th><th>Check-out (IST)</th><th>Worked</th><th>Late</th><th>Early departure</th><th>Overtime</th><th>Check-out deadline (IST)</th></tr></thead>
    <tbody>{records.map(record => <tr key={record.attendanceId}>
      <td>{record.attendanceDate}</td>
      <td><strong>{record.shiftName}</strong><div>{formatDateTime(record.shiftStartAt)} – {formatDateTime(record.shiftEndAt)}</div><small>Grace: {record.graceMinutes ?? '—'} min</small></td>
      <td><AttendanceStatus status={record.status} /></td>
      <td>{formatDateTime(record.checkIn)}</td><td>{formatDateTime(record.checkOut)}</td>
      <td>{formatMinutes(record.workedMinutes)}</td><td>{formatMinutes(record.lateMinutes)}</td>
      <td>{formatMinutes(record.earlyDepartureMinutes)}</td><td>{formatMinutes(record.overtimeMinutes)}</td>
      <td>{formatDateTime(record.checkOutDeadline)}</td>
    </tr>)}</tbody>
  </table></div>
}
