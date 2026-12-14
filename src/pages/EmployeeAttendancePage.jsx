import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getMyTeam, listEmployees } from '../api/employeeApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { AttendanceHistory } from '../components/attendance/AttendanceHistory'
import { fullName } from '../utils/format'
import { getErrorMessage } from '../utils/errors'

export function EmployeeAttendancePage() {
  const { user, can } = useAuth()
  const all = can(Permissions.ATTENDANCE_VIEW_ALL)
  const team = can(Permissions.ATTENDANCE_VIEW_TEAM)
  const canDirectory = all ? can(Permissions.EMPLOYEE_VIEW) : team && can(Permissions.TEAM_VIEW)
  const directory = useQuery({
    queryKey: ['attendance-directory', user.userId, all ? 'all' : 'team'],
    queryFn: all ? listEmployees : getMyTeam,
    enabled: canDirectory,
  })
  const [draft, setDraft] = useState('')
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const employees = directory.data ?? []
  const selectedEmployee = employees.find(employee => employee.employeeId === selected)
  function submit(event) {
    event.preventDefault()
    const id = Number(draft)
    if (!/^\d+$/.test(draft) || !Number.isInteger(id) || id <= 0 || id > 2147483647) {
      setError('Select an employee or enter a valid positive employee ID.'); return
    }
    setError(''); setSelected(id)
  }
  return <div>
    <PageHeader title={all ? 'Employee Attendance' : 'Team Attendance'} subtitle={all ? 'View attendance for any employee.' : 'View attendance for employees reporting directly to you.'} />
    <section className="panel"><div className="panel-section">
      <h2 className="section-title">Select employee</h2>
      {canDirectory && directory.isLoading && <LoadingBlock label="Loading employees…" />}
      {canDirectory && directory.isError && <ErrorState title="Unable to load employee list" description={getErrorMessage(directory.error)} onRetry={() => directory.refetch()} />}
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          {canDirectory && directory.isSuccess ? <FormField label="Employee" htmlFor="attendance-employee" required>
            <select className="select" id="attendance-employee" value={draft} onChange={event => setDraft(event.target.value)}><option value="">Select employee</option>{employees.map(employee => <option key={employee.employeeId} value={employee.employeeId}>{employee.employeeCode} — {fullName(employee.firstName, employee.lastName)} ({employee.status})</option>)}</select>
          </FormField> : <FormField label="Employee ID" htmlFor="attendance-employee-id" required hint="The server verifies whether you may view this employee's attendance."><input className="input" id="attendance-employee-id" inputMode="numeric" value={draft} onChange={event => setDraft(event.target.value)} /></FormField>}
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit">View attendance</Button><Button type="button" variant="secondary" onClick={() => { setDraft(''); setSelected(null); setError('') }}>Clear</Button></div>
      </form>
    </div></section>
    {selected != null && <><h2 className="section-title" style={{ marginTop: '1rem' }}>{selectedEmployee ? `${selectedEmployee.employeeCode} — ${fullName(selectedEmployee.firstName, selectedEmployee.lastName)}` : `Employee #${selected}`}</h2><AttendanceHistory key={selected} employeeId={selected} /></>}
  </div>
}
