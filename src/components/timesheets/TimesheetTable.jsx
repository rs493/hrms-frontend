import { Button } from '../ui/Button'
import { formatMinutes } from '../../utils/attendance'
import { formatDateTime } from '../../utils/format'

const statusStyles = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' }

export function TimesheetTable({ records, employeeLabel, actionLabel, canAct, onAction, busy }) {
  if (!records.length) return <p className="hint">No timesheets found.</p>
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr>
          <th>Work date</th>
          {employeeLabel && <th>Employee</th>}
          <th>Work description</th><th>Worked (recorded / reported)</th>
          <th>Overtime (recorded / requested)</th><th>Status</th><th>Review</th>
          {onAction && <th>Actions</th>}
        </tr></thead>
        <tbody>{records.map(record => <tr key={record.timesheetId}>
          <td>{record.workDate}</td>
          {employeeLabel && <td>{employeeLabel(record.employeeId)}</td>}
          <td style={{ minWidth: '12rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{record.workDescription}</td>
          <td>{formatMinutes(record.attendanceWorkedMinutes)} / {formatMinutes(record.workedMinutes)}</td>
          <td>{formatMinutes(record.attendanceOvertimeMinutes)} / {formatMinutes(record.overtimeMinutes)}</td>
          <td><span className={`badge badge-${statusStyles[record.status] ?? 'neutral'}`}>{record.status}</span></td>
          <td style={{ minWidth: '10rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {record.reviewedBy != null && <div>Reviewer #{record.reviewedBy}</div>}
            {record.reviewedAt && <div className="hint">{formatDateTime(record.reviewedAt)}</div>}
            {record.reviewRemarks || '—'}
          </td>
          {onAction && <td>{canAct(record) && <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => onAction(record)}>{actionLabel}</Button>}</td>}
        </tr>)}</tbody>
      </table>
    </div>
  )
}
