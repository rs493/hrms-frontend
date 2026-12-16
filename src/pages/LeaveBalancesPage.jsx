import { employeeLeaveBalancesPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createLeaveBalance, updateLeaveBalance, listActiveLeaveTypes, listLeaveTypes } from '../api/leaveApi'
import { listEmployees } from '../api/employeeApi'
import { useAuth } from '../auth/AuthContext'
import { Permissions } from '../types/permission'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { FormField } from '../components/ui/FormField'
import { PageHeader } from '../components/ui/PageHeader'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'
import { LeaveBalancesTable } from '../components/leave/LeaveTables'
import { EmployeePicker, employeeLabel } from '../components/employees/EmployeePicker'
import { getErrorMessage } from '../utils/errors'
import { currentYear, validDays, validYear } from '../utils/leave'

const emptyForm = (employeeId = '', balanceYear = currentYear()) => ({ employeeId, balanceYear, leaveTypeId: '', allocatedDays: '' })
export function LeaveBalancesPage() {
  const { user, can } = useAuth()
  const canCreate = can(Permissions.LEAVE_BALANCE_CREATE), canUpdate = can(Permissions.LEAVE_BALANCE_UPDATE), canRead = can(Permissions.LEAVE_BALANCE_VIEW_ALL)
  const canTypesAll = can(Permissions.LEAVE_TYPE_VIEW_ALL), canTypesActive = can(Permissions.LEAVE_TYPE_VIEW), canEmployees = can(Permissions.EMPLOYEE_VIEW)
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState({ employeeId: '', balanceYear: currentYear() })
  const [loaded, setLoaded] = useState(null)
  const [form, setForm] = useState(null)
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState(null)
  const employees = useQuery({ queryKey: ['leave-employee-directory', user.userId], queryFn: listEmployees, enabled: canEmployees && (canRead || canCreate) })
  const types = useQuery({ queryKey: ['leave-types', canTypesAll ? 'all' : 'active', user.userId], queryFn: ({ signal }) => canTypesAll ? listLeaveTypes(signal) : listActiveLeaveTypes(signal), enabled: canCreate && (canTypesAll || canTypesActive) })
  const balances = usePaginatedQuery({ queryKey: ['leave-balances', 'employee', user.userId, loaded], queryFn: ({ page, size, signal }) => employeeLeaveBalancesPage(Number(loaded.employeeId), { balanceYear: Number(loaded.balanceYear), page, size }, signal), enabled: canRead && loaded != null })
  const clear = () => { setEditing(null); setForm(null) }
  const mutation = useMutation({ mutationFn: ({ id, request }) => id == null ? createLeaveBalance(request) : updateLeaveBalance(id, request), retry: false,
    onSuccess: async result => { setMessage({ variant: 'success', text: 'Leave balance saved.' }); clear(); if (canRead) { const next = { employeeId: String(result.employeeId), balanceYear: String(result.balanceYear) }; setFilter(next); setLoaded(next) }; await queryClient.invalidateQueries({ queryKey: ['leave-balances'] }) },
    onError: async error => { setMessage({ variant: 'error', text: getErrorMessage(error) }); await queryClient.invalidateQueries({ queryKey: ['leave-balances'] }) },
  })
  const busy = mutation.isPending
  const change = (key, value) => setForm(previous => ({ ...previous, [key]: value }))
  function load(event) { event.preventDefault(); if (!employees.data?.some(e => String(e.employeeId) === filter.employeeId) || !validYear(filter.balanceYear)) { setMessage({ variant: 'error', text: 'Select an employee and enter a valid year (1900–9999).' }); return }; setMessage(null); setLoaded({ ...filter }) }
  function edit(item) { setEditing(item.balanceId); setForm({ allocatedDays: String(item.allocatedDays), employeeId: String(item.employeeId), balanceYear: String(item.balanceYear), leaveName: item.leaveName }); setMessage(null) }
  function submit(event) {
    event.preventDefault(); if (busy || !form || (editing == null ? !canCreate : !canUpdate)) return
    if (!validDays(form.allocatedDays)) { setMessage({ variant: 'error', text: 'Allocated days must be a whole number from 0 to 366.' }); return }
    const request = { allocatedDays: Number(form.allocatedDays) }
    if (editing == null) {
      if (!employees.data?.some(e => String(e.employeeId) === form.employeeId && e.status === 'ACTIVE') || !types.data?.some(t => String(t.leaveTypeId) === form.leaveTypeId && t.paid && t.active) || !validYear(form.balanceYear)) { setMessage({ variant: 'error', text: 'Select an active employee, a valid leave type and year (1900–9999).' }); return }
      Object.assign(request, { employeeId: Number(form.employeeId), leaveTypeId: Number(form.leaveTypeId), balanceYear: Number(form.balanceYear) })
    }
    setMessage(null); mutation.mutate({ id: editing, request })
  }
  function employeeInput(id, value, onChange, activeOnly = false) {
    return <EmployeePicker id={id} value={value} onChange={onChange} query={employees} allowed={canEmployees} activeOnly={activeOnly} disabled={busy} />
  }
  return <div><PageHeader title="Leave Balances" subtitle="Allocate and update annual paid leave balances for employees." actions={canCreate && <Button type="button" disabled={busy || form != null || !canEmployees} onClick={() => { setEditing(null); setForm(emptyForm(employees.data?.some(e => String(e.employeeId) === filter.employeeId && e.status === 'ACTIVE') ? filter.employeeId : '', filter.balanceYear)); setMessage(null) }}>Allocate balance</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {canUpdate && !canRead && <Alert variant="error">Editing by employee name requires LEAVE_BALANCE_VIEW_ALL to load the allocations.</Alert>}
    {!canEmployees && <Alert variant="error">Employee directory access (EMPLOYEE_VIEW) is required for name-based leave balance management.</Alert>}
    {form && <section className="panel" style={{ marginBottom: '1rem' }}><div className="panel-section"><h2 className="section-title">{editing == null ? 'Allocate leave balance' : `Update ${form.leaveName} allocation`}</h2><form onSubmit={submit} noValidate>{editing != null && <p className="hint">{employees.data?.find(e => String(e.employeeId) === form.employeeId) ? employeeLabel(employees.data.find(e => String(e.employeeId) === form.employeeId)) : "Selected employee"} — {form.balanceYear}</p>}<div className="form-grid">
      {editing == null && <><FormField label="Employee" htmlFor="allocate-employee" required hint="Search by name or employee code and select an active employee.">{employeeInput('allocate-employee', form.employeeId, value => change('employeeId', value), true)}</FormField>
      <FormField label="Leave type" htmlFor="allocate-type" required hint="Only active paid leave types can receive a new allocation.">{(canTypesAll || canTypesActive) && types.isSuccess ? <select className="input" id="allocate-type" value={form.leaveTypeId} disabled={busy} onChange={e => change('leaveTypeId', e.target.value)}><option value="">Select paid leave type</option>{types.data.filter(item => item.paid && item.active).map(item => <option key={item.leaveTypeId} value={item.leaveTypeId}>{item.leaveName}</option>)}</select> : <><select className="input" id="allocate-type" disabled><option>{types.isLoading ? "Loading leave types…" : "Leave types unavailable"}</option></select>{types.isError && <Button type="button" size="sm" variant="secondary" onClick={() => types.refetch()}>Retry leave types</Button>}{!canTypesAll && !canTypesActive && <span className="hint">Leave type viewing permission is required.</span>}</>}</FormField>
      <FormField label="Balance year" htmlFor="allocate-year" required><input className="input" id="allocate-year" inputMode="numeric" maxLength={4} value={form.balanceYear} disabled={busy} onChange={e => change('balanceYear', e.target.value)} /></FormField></>}
      <FormField label="Allocated days" htmlFor="allocate-days" required hint="Used days are not editable. Allocation cannot fall below used days."><input className="input" id="allocate-days" type="number" min="0" max="366" step="1" value={form.allocatedDays} disabled={busy} onChange={e => change('allocatedDays', e.target.value)} /></FormField>
    </div><div className="inline-actions" style={{ marginTop: '1rem' }}><Button type="submit" loading={busy} disabled={editing == null && (!employees.isSuccess || !form.employeeId || !types.isSuccess || !form.leaveTypeId)}>Save allocation</Button><Button type="button" variant="secondary" disabled={busy} onClick={clear}>Cancel</Button></div></form></div></section>}
    {canRead && <section className="panel"><div className="panel-section"><h2 className="section-title">Employee leave balances</h2><form onSubmit={load} noValidate><div className="form-grid"><FormField label="Employee" htmlFor="balance-employee" required>{employeeInput('balance-employee', filter.employeeId, value => setFilter(previous => ({ ...previous, employeeId: value })))}</FormField><FormField label="Balance year" htmlFor="balance-year" required><input className="input" id="balance-year" inputMode="numeric" maxLength={4} value={filter.balanceYear} onChange={e => setFilter(previous => ({ ...previous, balanceYear: e.target.value }))} /></FormField></div><div className="inline-actions" style={{ margin: '0.75rem 0' }}><Button type="submit" disabled={busy || !canEmployees || !employees.isSuccess || !filter.employeeId || form != null}>Load balances</Button>{loaded && <Button type="button" variant="secondary" disabled={balances.isFetching || busy} onClick={() => balances.refetch()}>Refresh</Button>}</div></form>
      {loaded && <><p className="hint">Showing {employees.data?.find(e => String(e.employeeId) === loaded.employeeId) ? employeeLabel(employees.data.find(e => String(e.employeeId) === loaded.employeeId)) : 'selected employee'}, year {loaded.balanceYear}.</p>{balances.isLoading && <LoadingBlock label="Loading leave balances…" />}{balances.isError && <ErrorState title="Unable to load balances" description={getErrorMessage(balances.error)} onRetry={() => balances.refetch()} />}{balances.isSuccess && <LeaveBalancesTable records={balances.data} onEdit={canUpdate ? edit : undefined} busy={busy || form != null} />}
      <PaginationControls query={balances} disabled={busy || form != null} /></>}
    </div></section>}
  </div>
}
