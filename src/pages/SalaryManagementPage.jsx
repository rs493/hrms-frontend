import { salariesPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Permissions as P } from '../types/permission'
import { listEmployees } from '../api/employeeApi'
import { createSalary, updateSalary } from '../api/payrollApi'
import { EmployeePicker, employeeLabel } from '../components/employees/EmployeePicker'
import { AmountFields, SalaryDetails } from '../components/payroll/PayrollFields'
import { PageHeader } from '../components/ui/PageHeader'
import { FormField } from '../components/ui/FormField'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Alert'
import { LoadingBlock, ErrorState, EmptyState } from '../components/ui/StateBlock'
import { getErrorMessage } from '../utils/errors'
import { salaryFields, emptyAmounts, readAmounts, money } from '../utils/payroll'

export function SalaryManagementPage() {
  const { user, can } = useAuth()
  const canManage = can(P.SALARY_MANAGE), canRead = can(P.SALARY_VIEW_ALL), canEmployees = can(P.EMPLOYEE_VIEW)
  const qc = useQueryClient()
  const employees = useQuery({ queryKey: ['payroll-employees', user.userId], queryFn: listEmployees, enabled: canEmployees })
  const [form, setForm] = useState(null)
  const [filter, setFilter] = useState('')
  const salaries = usePaginatedQuery({ queryKey: ['employee-salaries', user.userId, filter.trim()], queryFn: ({ page, size, signal }) => salariesPage({ page, size, search: filter.trim() }, signal), enabled: canRead })
  const [message, setMessage] = useState(null)
  const [detail, setDetail] = useState(null)
  const mutation = useMutation({ mutationFn: ({ id, request }) => id == null ? createSalary(request) : updateSalary(id, request), retry: false,
    onSuccess: async result => { setForm(null); setDetail(result); setMessage({ variant: 'success', text: 'Salary structure saved.' }); await qc.invalidateQueries({ queryKey: ['employee-salaries'] }) },
    onError: error => setMessage({ variant: 'error', text: getErrorMessage(error) }),
  })
  const label = id => { const employee = employees.data?.find(e => e.employeeId === id); return employee ? employeeLabel(employee) : `Employee #${id}` }
  const active = id => employees.data?.some(e => String(e.employeeId) === String(id) && e.status === 'ACTIVE')
  const edit = item => { setMessage(null); setForm({ salaryId: item.salaryId, employeeId: String(item.employeeId), ...Object.fromEntries(salaryFields.map(([key]) => [key, String(item[key])])) }) }
  const submit = event => {
    event.preventDefault(); if (!canManage || !form || mutation.isPending) return
    try {
      if (!active(form.employeeId)) throw new Error('Select an active employee.')
      const request = readAmounts(form, salaryFields)
      if (form.salaryId == null) request.employeeId = Number(form.employeeId)
      setMessage(null); mutation.mutate({ id: form.salaryId, request })
    } catch (error) { setMessage({ variant: 'error', text: getErrorMessage(error) }) }
  }
  return <div><PageHeader title="Salary Structures" subtitle="Create and update current employee salary structures." actions={canManage && <Button type="button" disabled={!!form || !canEmployees} onClick={() => { setMessage(null); setForm({ employeeId:'', ...emptyAmounts(salaryFields) }) }}>Create salary structure</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {!canEmployees && <Alert variant="error">Employee directory access is required for name-based salary management.</Alert>}
    {form && <section className="panel" style={{marginBottom:'1rem'}}><div className="panel-section"><h2 className="section-title">{form.salaryId == null ? 'Create salary structure' : `Update salary — ${label(Number(form.employeeId))}`}</h2><form onSubmit={submit} noValidate>
      {form.salaryId == null && <FormField label="Employee" htmlFor="salary-employee" required><EmployeePicker id="salary-employee" value={form.employeeId} onChange={employeeId => setForm(f => ({ ...f, employeeId }))} query={employees} allowed={canEmployees} activeOnly disabled={mutation.isPending} /></FormField>}
      <AmountFields fields={salaryFields} values={form} onChange={(key,value) => setForm(f => ({...f,[key]:value}))} disabled={mutation.isPending} />
      <div className="inline-actions" style={{marginTop:'1rem'}}><Button type="submit" loading={mutation.isPending} disabled={!active(form.employeeId)}>Save salary</Button><Button type="button" variant="secondary" disabled={mutation.isPending} onClick={() => setForm(null)}>Cancel</Button></div>
    </form></div></section>}
    {canRead && <section className="panel"><div className="panel-section"><h2 className="section-title">Employee salary structures</h2><FormField label="Find employee" htmlFor="salary-search"><input id="salary-search" className="input" type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search name or employee code" /></FormField>
      {salaries.isLoading && <LoadingBlock />}{salaries.isError && <ErrorState title="Unable to load salaries" description={getErrorMessage(salaries.error)} onRetry={() => salaries.refetch()} />}
      {salaries.isSuccess && <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Basic</th><th>Allowances</th><th>Fixed gross</th><th>Action</th></tr></thead><tbody>{salaries.data.map(item => <tr key={item.salaryId}><td>{label(item.employeeId)}</td><td>{money(item.basicSalary)}</td><td>{money(item.allowanceAmount)}</td><td>{money(item.fixedGrossSalary)}</td><td><div className="inline-actions"><Button type="button" variant="secondary" size="sm" onClick={() => setDetail(item)}>View</Button>{canManage && <Button type="button" variant="secondary" size="sm" disabled={!!form || !active(item.employeeId)} onClick={() => edit(item)}>Edit</Button>}</div></td></tr>)}</tbody></table>{!salaries.data.length && <EmptyState title="No matching salary structures" />}</div>}
      <PaginationControls query={salaries} disabled={mutation.isPending || !!form} />
      {detail && <section><h3 className="section-title">{label(detail.employeeId)}</h3><SalaryDetails salary={detail}/><Button type="button" variant="secondary" onClick={() => setDetail(null)}>Close details</Button></section>}
    </div></section>}
  </div>
}
