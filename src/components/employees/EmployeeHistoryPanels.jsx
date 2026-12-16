import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { Permissions } from '../../types/permission'
import { managerTeamPage, employeePayrollPage } from '../../api/paginationApi'
import { usePaginatedQuery } from '../../hooks/usePaginatedQuery'
import { PaginationControls } from '../ui/PaginationControls'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingBlock } from '../ui/StateBlock'
import { EmployeeStatusBadge } from '../ui/StatusBadge'
import { PayrollDetails } from '../payroll/PayrollFields'
import { fullName } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'
import { monthLabel, money } from '../../utils/payroll'

function DirectReports({ employeeId }) {
  const { user } = useAuth()
  const query = usePaginatedQuery({
    queryKey: ['employees', employeeId, 'direct-reports', user.userId],
    queryFn: ({ page, size, signal }) => managerTeamPage(employeeId, { page, size }, signal),
  })
  return <>
    {query.isLoading && <LoadingBlock />}
    {query.isError && <ErrorState title="Unable to load direct reports" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />}
    {query.isSuccess && (query.data.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Code</th><th>Name</th><th>Status</th><th>Action</th></tr></thead><tbody>{query.data.map(item => <tr key={item.employeeId}><td>{item.employeeCode}</td><td>{fullName(item.firstName, item.lastName)}</td><td><EmployeeStatusBadge status={item.status} /></td><td><Link className="btn btn-ghost btn-sm" to={`/employees/${item.employeeId}`}>View</Link></td></tr>)}</tbody></table></div> : <EmptyState title="No direct reports" />)}
    <PaginationControls query={query} />
  </>
}

function PayrollHistory({ employeeId }) {
  const { user } = useAuth()
  const [selected, setSelected] = useState(null)
  const query = usePaginatedQuery({
    queryKey: ['payroll', 'employee-history', user.userId, employeeId],
    queryFn: ({ page, size, signal }) => employeePayrollPage(employeeId, { page, size }, signal),
  })
  const detail = query.data?.find(item => item.payrollId === selected)
  return <>
    {query.isLoading && <LoadingBlock />}
    {query.isError && <ErrorState title="Unable to load payroll history" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} />}
    {query.isSuccess && (query.data.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Month</th><th>Gross</th><th>Net</th><th>Status</th><th>Action</th></tr></thead><tbody>{query.data.map(item => <tr key={item.payrollId}><td>{monthLabel(item.payrollMonth)}</td><td>{money(item.grossSalary)}</td><td>{money(item.netSalary)}</td><td>{item.status}</td><td><Button type="button" size="sm" variant="secondary" onClick={() => setSelected(item.payrollId)}>View</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No payroll records" />)}
    <PaginationControls query={query} disabled={!!detail} />
    {detail && <><PayrollDetails payroll={detail} /><Button type="button" variant="secondary" onClick={() => setSelected(null)}>Close details</Button></>}
  </>
}

// Explicitly opened panels avoid additional requests on every employee-detail visit.
export function EmployeeHistoryPanels({ employeeId }) {
  const { can } = useAuth()
  const [showTeam, setShowTeam] = useState(false)
  const [showPayroll, setShowPayroll] = useState(false)
  return <>
    {can(Permissions.EMPLOYEE_VIEW) && <section className="panel" style={{ marginTop: '1rem' }}><div className="panel-section stack">
      <div className="inline-actions"><h2 className="section-title">Direct reports</h2><Button type="button" variant="secondary" aria-expanded={showTeam} onClick={() => setShowTeam(value => !value)}>{showTeam ? 'Hide' : 'Show direct reports'}</Button></div>
      {showTeam && <DirectReports employeeId={employeeId} />}
    </div></section>}
    {can(Permissions.PAYROLL_VIEW_ALL) && <section className="panel" style={{ marginTop: '1rem' }}><div className="panel-section stack">
      <div className="inline-actions"><h2 className="section-title">Employee payroll history</h2><Button type="button" variant="secondary" aria-expanded={showPayroll} onClick={() => setShowPayroll(value => !value)}>{showPayroll ? 'Hide' : 'Show payroll history'}</Button></div>
      {showPayroll && <PayrollHistory employeeId={employeeId} />}
    </div></section>}
  </>
}
