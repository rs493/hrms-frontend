import { Button } from '../ui/Button'
import { EmptyState } from '../ui/StateBlock'

const statusClass = { APPROVED: 'badge-success', PENDING: 'badge-warning', REJECTED: 'badge-danger', CANCELED: 'badge-neutral' }
export function LeaveRequestsTable({ records = [], employeeLabel, onAction, actionLabel, busy }) {
  if (!records.length) return <EmptyState title="No leave applications found" />
  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th>ID</th>{employeeLabel && <th>Employee</th>}<th>Leave type</th><th>Start / end date</th><th>Days</th><th>Reason</th><th>Status</th><th>Reviewer / remarks</th>{onAction && <th>Action</th>}</tr></thead>
    <tbody>{records.map(item => <tr key={item.leaveRequestId}>
      <td>#{item.leaveRequestId}</td>{employeeLabel && <td>{employeeLabel(item.employeeId)}</td>}
      <td>{item.leaveName}<div className="hint">{item.paid ? 'Paid' : 'Unpaid'}</div></td>
      <td>{item.startDate}<div>{item.endDate}</div></td><td>{item.totalDays}</td>
      <td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '20rem' }}>{item.reason}</td>
      <td><span className={`badge ${statusClass[item.status] || 'badge-neutral'}`}>{item.status}</span></td>
      <td style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxWidth: '20rem' }}>{item.reviewedBy != null && <div className="hint">Employee #{item.reviewedBy}</div>}{item.reviewRemarks || '—'}</td>
      {onAction && <td>{item.status === 'PENDING' && <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => onAction(item)}>{actionLabel}</Button>}</td>}
    </tr>)}</tbody>
  </table></div>
}
export function LeaveBalancesTable({ records = [], onEdit, busy }) {
  if (!records.length) return <EmptyState title="No allocated leave balances found" />
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>Leave type</th><th>Year</th><th>Allocated days</th><th>Used days</th><th>Remaining days</th>{onEdit && <th>Action</th>}</tr></thead>
    <tbody>{records.map(item => <tr key={item.balanceId}><td>{item.leaveName}</td><td>{item.balanceYear}</td><td>{item.allocatedDays}</td><td>{item.usedDays}</td><td>{item.remainingDays}</td>{onEdit && <td><Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => onEdit(item)}>Edit allocation</Button></td>}</tr>)}</tbody>
  </table></div>
}
