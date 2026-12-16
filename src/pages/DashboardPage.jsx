import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { listEmployees, getMyProfile, getMyTeam } from '../api/employeeApi'
import { listDepartments } from '../api/organizationApi'
import { getMyAttendance } from '../api/attendanceApi'
import { getMyLeaveRequests, getMyLeaveBalances, getPendingTeamLeaveRequests } from '../api/leaveApi'
import { getMyTimesheets, getPendingTeamTimesheets } from '../api/timesheetApi'
import { listPayroll, getMyPayroll } from '../api/payrollApi'
import { useAuth } from '../auth/AuthContext'
import { canOnboardAnyRole } from '../auth/permissions'
import { PageHeader } from '../components/ui/PageHeader'
import { LoadingBlock, ErrorState } from '../components/ui/StateBlock'
import { EmployeeStatusBadge } from '../components/ui/StatusBadge'
import { Permissions as P } from '../types/permission'
import { formatEmploymentType, formatEmployeeStatus, fullName } from '../utils/format'
import { getErrorMessage } from '../utils/errors'
import { localClock } from '../utils/attendance'
import { previousMonth, validMonth, monthLabel, money } from '../utils/payroll'

const statuses = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE', 'PENDING']
const statusColors = { ACTIVE: '#24816b', INVITED: '#d99738', INACTIVE: '#8293a5', RESIGNED: '#8b6cba', TERMINATED: '#ba5960', PRESENT: '#24816b', LATE: '#d99738', HALF_DAY: '#8b6cba', ABSENT: '#ba5960', ON_LEAVE: '#518bb4', PENDING: '#b86b31', APPROVED: '#24816b', REJECTED: '#ba5960', CANCELED: '#8293a5', DRAFT: '#d99738', PROCESSED: '#518bb4', PAID: '#24816b' }
const categoryColors = ['#518bb4', '#24816b', '#d99738', '#8b6cba', '#ba5960', '#177e89', '#866343', '#6575b5']
const employeeStatuses = ['ACTIVE', 'INVITED', 'INACTIVE', 'RESIGNED', 'TERMINATED']
const pretty = value => String(value).replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
const count = (records, key, value) => records.filter(record => record[key] === value).length
const series = (records, key, values) => values.map(value => ({ label: pretty(value), value: count(records, key, value), color: statusColors[value] || '#518bb4' }))
const rangeFor = month => { const [y,m] = month.split('-').map(Number); return { from: `${month}-01`, to: `${month}-${String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0')}` } }

function Metric({ label, value, note }) {
  return <div className="metric-card"><span className="metric-label">{label}</span><strong>{value}</strong>{note && <span className="hint">{note}</span>}</div>
}
function Section({ title, subtitle, query, to, linkLabel = 'View details', children }) {
  return <section className="panel analytics-panel"><div className="panel-section">
    <div className="analytics-heading"><div><h2>{title}</h2>{subtitle && <p className="hint">{subtitle}</p>}</div>{to && <Link to={to}>{linkLabel}</Link>}</div>
    {query.isError ? <ErrorState title="Data unavailable" description={getErrorMessage(query.error)} onRetry={() => query.refetch()} /> : !query.isSuccess ? <LoadingBlock /> : children(query.data)}
  </div></section>
}
function Donut({ items, label = 'Records' }) {
  const total = items.reduce((sum, item) => sum + item.value, 0)
  let offset = 0
  const segments = items.filter(item => item.value > 0).map(item => {
    const length = item.value / total * 100
    const segment = { ...item, length, offset }
    offset += length
    return segment
  })
  const format = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)
  const percent = value => total ? `${format(value / total * 100)}%` : '0%'
  return <div className="analytics-donut">
    <div className="analytics-ring" aria-hidden="true">
      <svg viewBox="0 0 160 160" focusable="false">
        <circle cx="80" cy="80" r="64" fill="none" stroke="#e8edf2" strokeWidth="24" />
        {segments.map(segment => <circle key={segment.label} cx="80" cy="80" r="64" fill="none" stroke={segment.color} strokeWidth="24" pathLength="100" strokeDasharray={`${segment.length} ${100 - segment.length}`} strokeDashoffset={-segment.offset} transform="rotate(-90 80 80)" />)}
      </svg>
      <div className="analytics-ring-center"><strong>{format(total)}</strong><span>{label}</span></div>
    </div>
    <div className="analytics-donut-details">
      <p className="analytics-donut-total">Total {label.toLowerCase()}: <strong>{format(total)}</strong></p>
      <ul className="analytics-legend" aria-label={`${label} breakdown`}>
        {items.map(item => <li key={item.label}>
          <span className="analytics-swatch" style={{ backgroundColor: item.color }} aria-hidden="true" />
          <span className="analytics-legend-label">{item.label}</span>
          <strong>{format(item.value)}</strong><span className="analytics-percent">{percent(item.value)}</span>
        </li>)}
      </ul>
      {!total && <p className="analytics-empty hint">No records for this breakdown.</p>}
    </div>
  </div>
}

function LeaveBalanceChart({ row }) {
  const used = Number(row.usedDays)
  const remaining = Number(row.remainingDays)
  const valid = row.usedDays != null && row.remainingDays != null && Number.isFinite(used) && Number.isFinite(remaining) && used >= 0 && remaining >= 0
  return <div className="analytics-balance-card"><h3>{row.leaveName}</h3>
    <Metric label="Remaining days" value={row.remainingDays}/>
    {valid && <Donut label="Days" items={[{ label: 'Used', value: used, color: '#d99738' }, { label: 'Remaining', value: remaining, color: '#24816b' }]}/>}
  </div>
}

export function DashboardPage() {
  const { user, can } = useAuth()
  const self = !user?.roles.includes('SUPER_ADMIN')
  const uid = user?.userId
  const [month, setMonth] = useState(previousMonth)
  const today = localClock().date
  const selectedMonth = validMonth(month) && month <= today.slice(0,7) ? month : previousMonth()
  const range = rangeFor(selectedMonth)
  const period = monthLabel(`${selectedMonth}-01`)
  const profile = useQuery({ queryKey: ['my-profile', uid], queryFn: getMyProfile, enabled: self && can(P.PROFILE_VIEW_SELF) })
  const selfEligible = self && (!can(P.PROFILE_VIEW_SELF) || (profile.isSuccess && profile.data?.status === 'ACTIVE'))
  const employees = useQuery({ queryKey: ['employees', 'dashboard'], queryFn: listEmployees, enabled: can(P.EMPLOYEE_VIEW) })
  const departments = useQuery({ queryKey: ['departments'], queryFn: listDepartments, enabled: can(P.EMPLOYEE_VIEW) && can(P.DEPARTMENT_VIEW) })
  const team = useQuery({ queryKey: ['my-team', uid], queryFn: getMyTeam, enabled: selfEligible && can(P.TEAM_VIEW) })
  const attendance = useQuery({ queryKey: ['attendance', 'self', uid, 'me', range], queryFn: ({signal}) => getMyAttendance(range, signal), enabled: selfEligible && can(P.ATTENDANCE_VIEW_SELF) })
  const leave = useQuery({ queryKey: ['leave-requests','self',uid], queryFn: ({signal}) => getMyLeaveRequests(signal), enabled: selfEligible && can(P.LEAVE_VIEW_SELF) })
  const balances = useQuery({ queryKey: ['leave-balances','self',uid,selectedMonth.slice(0,4)], queryFn: ({signal}) => getMyLeaveBalances(Number(selectedMonth.slice(0,4)),signal), enabled: selfEligible && can(P.LEAVE_BALANCE_VIEW_SELF) })
  const timesheets = useQuery({ queryKey: ['timesheets','self',uid], queryFn: ({signal}) => getMyTimesheets(signal), enabled: selfEligible && can(P.TIMESHEET_VIEW_SELF) })
  const teamLeave = useQuery({ queryKey: ['leave-requests','team',uid], queryFn: ({signal}) => getPendingTeamLeaveRequests(signal), enabled: selfEligible && can(P.LEAVE_REVIEW_TEAM) })
  const teamTimesheets = useQuery({ queryKey: ['timesheets','team',uid], queryFn: ({signal}) => getPendingTeamTimesheets(signal), enabled: selfEligible && can(P.TIMESHEET_REVIEW_TEAM) })
  const payroll = useQuery({ queryKey: ['payroll',uid,selectedMonth,''], queryFn: () => listPayroll(`${selectedMonth}-01`,''), enabled: can(P.PAYROLL_VIEW_ALL) && selectedMonth < today.slice(0,7) })
  const myPayroll = useQuery({ queryKey: ['my-payroll',uid], queryFn: getMyPayroll, enabled: selfEligible && can(P.PAYROLL_VIEW_SELF) })
  const personalAvailable = self && (can(P.ATTENDANCE_VIEW_SELF) || can(P.LEAVE_VIEW_SELF) || can(P.LEAVE_BALANCE_VIEW_SELF) || can(P.TIMESHEET_VIEW_SELF) || can(P.PAYROLL_VIEW_SELF))
  const name = profile.isSuccess && profile.data ? fullName(profile.data.firstName,profile.data.lastName) : ''
  const recent = rows => [...rows].sort((a,b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')) || b.employeeId-a.employeeId).slice(0,5)
  const monthRows = (rows, key) => rows.filter(row => String(row[key] ?? '').slice(0,7) === selectedMonth)
  const totalNet = rows => { const cents = rows.reduce((sum, row) => sum + Math.round(Number(row.netSalary) * 100), 0); return Number.isSafeInteger(cents) ? money(cents / 100) : 'See payroll records' }
  const actions = [
    [canOnboardAnyRole(user?.permissions), '/onboarding', 'Onboard employee'],
    [can(P.EMPLOYEE_VIEW), '/employees', 'Employee directory'],
    [can(P.PAYROLL_VIEW_ALL) || can(P.PAYROLL_GENERATE), '/payroll', 'Monthly payroll'],
    [can(P.ROLE_MANAGE), '/roles', 'Manage access'],
    [self && can(P.ATTENDANCE_MARK), '/my-attendance', 'Mark attendance'],
    [self && can(P.LEAVE_APPLY), '/my-leave', 'Apply for leave'],
    [self && can(P.TIMESHEET_SUBMIT), '/my-timesheets', 'Submit timesheet'],
    [self && can(P.PAYROLL_VIEW_SELF), '/my-payroll', 'My payslips'],
  ].filter(action => action[0])
  return <div className="dashboard">
    <PageHeader title="Dashboard" subtitle="Your workforce overview and daily activities." actions={<label className="dashboard-period">Reporting month<input className="input" type="month" value={selectedMonth} max={today.slice(0,7)} min="1900-01" onChange={event => { if(validMonth(event.target.value)) setMonth(event.target.value) }}/></label>}/>
    <section className="dashboard-welcome"><div><span className="dashboard-eyebrow">WORKFORCE OVERVIEW</span><h2>{name ? `Welcome, ${name}` : 'Welcome to HRMS'}</h2><p>Review your latest records and take action from one place.</p></div><div className="dashboard-month">{period}<small>Selected reporting period</small></div></section>
    {actions.length > 0 && <div className="dashboard-actions">{actions.map(([,to,label]) => <Link className="btn btn-secondary" key={to} to={to}>{label} <span aria-hidden="true">›</span></Link>)}</div>}
    {can(P.EMPLOYEE_VIEW) && <Section title="Workforce overview" subtitle="Current employee directory · all statuses" query={employees} to="/employees">{rows => <>
      <div className="metric-grid"><Metric label="Total employees" value={rows.length}/><Metric label="Active" value={count(rows,'status','ACTIVE')}/><Metric label="Invited" value={count(rows,'status','INVITED')}/><Metric label="Other statuses" value={rows.filter(row => !['ACTIVE','INVITED'].includes(row.status)).length}/></div>
      <div className="analytics-grid"><div><h3>Employee status</h3><Donut label="Employees" items={series(rows,'status',employeeStatuses)}/></div><div><h3>Employment type</h3><Donut label="Employees" items={['FULL_TIME','PART_TIME','CONTRACT','INTERN'].map((value,index) => ({label:formatEmploymentType(value), value:count(rows,'employmentType',value),color:categoryColors[index]}))}/></div></div>
      {can(P.DEPARTMENT_VIEW) && <div className="dashboard-departments"><h3>Employees by department</h3>{departments.isError ? <ErrorState title="Departments unavailable" description={getErrorMessage(departments.error)} onRetry={() => departments.refetch()}/> : !departments.isSuccess ? <LoadingBlock/> : <Donut label="Employees" items={[...departments.data.map((department,index) => ({label:department.departmentName,value:count(rows,'departmentId',department.departmentId),color:categoryColors[index % categoryColors.length]})),{label:'Unassigned / unavailable',value:rows.filter(row => !departments.data.some(d => d.departmentId === row.departmentId)).length,color:'#8293a5'}]}/>}</div>}
      {rows.length > 0 && <><h3 className="analytics-recent-title">Recent employees</h3><div className="table-wrap"><table className="data-table"><thead><tr><th>Name</th><th>Employee code</th><th>Status</th></tr></thead><tbody>{recent(rows).map(row => <tr key={row.employeeId}><td><Link to={`/employees/${row.employeeId}`}>{fullName(row.firstName,row.lastName)}</Link></td><td>{row.employeeCode}</td><td><EmployeeStatusBadge status={row.status}/></td></tr>)}</tbody></table></div></>}
    </>}</Section>}
    {can(P.PAYROLL_VIEW_ALL) && (selectedMonth < today.slice(0,7) ? <Section title="Monthly payroll overview" subtitle={`${period} · generated payroll records only`} query={payroll} to="/payroll">{rows => <><div className="metric-grid"><Metric label="Records generated" value={rows.length}/><Metric label="Draft" value={count(rows,'status','DRAFT')}/><Metric label="Processed" value={count(rows,'status','PROCESSED')}/><Metric label="Paid" value={count(rows,'status','PAID')}/></div><Donut items={series(rows,'status',['DRAFT','PROCESSED','PAID'])}/><div className="metric-grid payroll-totals"><Metric label="Finalized net payroll" value={totalNet(rows.filter(row => ['PROCESSED','PAID'].includes(row.status)))} note="Processed and paid records"/><Metric label="Net marked paid" value={totalNet(rows.filter(row => row.status === 'PAID'))} note="Recorded payments, not bank verification"/></div></>}</Section> : <section className="panel analytics-panel"><div className="panel-section"><h2 className="section-title">Monthly payroll overview</h2><p className="hint">Choose a completed month to view payroll analytics.</p></div></section>)}
    {personalAvailable && !selfEligible && <section className="panel analytics-panel"><div className="panel-section"><h2 className="section-title">Personal analytics</h2><p className="hint">{profile.isError ? 'Employee profile could not be loaded.' : profile.isSuccess ? `Your profile is ${formatEmployeeStatus(profile.data?.status) || 'unavailable'}.` : 'Loading your employee profile…'}</p>{profile.isError && <button className="btn btn-secondary" onClick={() => profile.refetch()}>Retry</button>}</div></section>}
    <div className="analytics-grid">
      {selfEligible && can(P.TEAM_VIEW) && <Section title="My team" subtitle="Current direct reports" query={team} to="/my-team">{rows => <><div className="metric-grid"><Metric label="Direct reports" value={rows.length}/><Metric label="Active" value={count(rows,'status','ACTIVE')}/></div><Donut label="Employees" items={series(rows,'status',employeeStatuses)}/></>}</Section>}
      {selfEligible && can(P.LEAVE_REVIEW_TEAM) && <Section title="Team leave approvals" subtitle="Pending requests across all dates" query={teamLeave} to="/team-leave">{rows => <Metric label="Awaiting review" value={rows.length}/>}</Section>}
      {selfEligible && can(P.TIMESHEET_REVIEW_TEAM) && <Section title="Team timesheet approvals" subtitle="Pending submissions across all dates" query={teamTimesheets} to="/team-timesheets">{rows => <Metric label="Awaiting review" value={rows.length}/>}</Section>}
      {selfEligible && can(P.ATTENDANCE_VIEW_SELF) && <Section title="My attendance" subtitle={`${period} · recorded attendance only`} query={attendance} to="/my-attendance">{rows => <><div className="metric-grid"><Metric label="Present / late" value={count(rows,'status','PRESENT')+count(rows,'status','LATE')}/><Metric label="Absent" value={count(rows,'status','ABSENT')}/></div><Donut label="Days" items={series(rows,'status',statuses)}/></>}</Section>}
      {selfEligible && can(P.LEAVE_VIEW_SELF) && <Section title="My leave applications" subtitle={`${period} · applications starting in this month`} query={leave} to="/my-leave">{rows => <Donut label="Applications" items={series(monthRows(rows,'startDate'),'status',['APPROVED','PENDING','REJECTED','CANCELED'])}/>}</Section>}
      {selfEligible && can(P.LEAVE_BALANCE_VIEW_SELF) && <Section title="My leave balances" subtitle={`${selectedMonth.slice(0,4)} · current available balances`} query={balances} to="/my-leave">{rows => rows.length ? <div className="analytics-balance-grid">{rows.map(row => <LeaveBalanceChart key={row.balanceId} row={row}/>)}</div> : <p className="hint">No leave balances allocated.</p>}</Section>}
      {selfEligible && can(P.TIMESHEET_VIEW_SELF) && <Section title="My timesheets" subtitle={`${period} · work dates`} query={timesheets} to="/my-timesheets">{rows => <Donut label="Timesheets" items={series(monthRows(rows,'workDate'),'status',['APPROVED','PENDING','REJECTED'])}/>}</Section>}
      {selfEligible && can(P.PAYROLL_VIEW_SELF) && <Section title="My payroll" subtitle={`${period} · finalized payroll only`} query={myPayroll} to="/my-payroll">{rows => { const item = monthRows(rows,'payrollMonth').find(row => ['PROCESSED','PAID'].includes(row.status)); return item ? <Metric label="Net payable" value={money(item.netSalary)} note={pretty(item.status)}/> : <p className="hint">No finalized payroll for this month.</p> }}</Section>}
    </div>
    {!can(P.EMPLOYEE_VIEW) && !can(P.PAYROLL_VIEW_ALL) && !personalAvailable && !can(P.TEAM_VIEW) && !can(P.LEAVE_REVIEW_TEAM) && !can(P.TIMESHEET_REVIEW_TEAM) && <section className="panel"><div className="panel-section"><p className="hint">No analytics modules are available for your current access.</p></div></section>}
  </div>
}
