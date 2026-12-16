import { monthlyPayrollPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { Permissions as P } from '../types/permission'
import { listEmployees } from '../api/employeeApi'
import { generatePayroll, processPayroll, markPayrollPaid } from '../api/payrollApi'
import { EmployeePicker, employeeLabel } from '../components/employees/EmployeePicker'
import { AmountFields, PayrollDetails } from '../components/payroll/PayrollFields'
import { PageHeader } from '../components/ui/PageHeader'
import { FormField } from '../components/ui/FormField'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Alert'
import { LoadingBlock, ErrorState, EmptyState } from '../components/ui/StateBlock'
import { getErrorMessage } from '../utils/errors'
import { adjustmentFields, emptyAmounts, readAmounts, money, previousMonth, validMonth, monthLabel } from '../utils/payroll'

export function PayrollManagementPage() {
  const { user, can } = useAuth()
  const canRead = can(P.PAYROLL_VIEW_ALL), canGenerate = can(P.PAYROLL_GENERATE), canEmployees = can(P.EMPLOYEE_VIEW)
  const qc = useQueryClient()
  const employees = useQuery({ queryKey: ['payroll-employees', user.userId], queryFn: listEmployees, enabled: canEmployees })
  const [month, setMonth] = useState(previousMonth)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null)
  const [detail, setDetail] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [message, setMessage] = useState(null)
  const payroll = usePaginatedQuery({ queryKey: ['payroll', user.userId, month, status, search.trim()], queryFn: ({ page, size, signal }) => monthlyPayrollPage({ payrollMonth: `${month}-01`, status: status || undefined, search: search.trim(), page, size }, signal), enabled: canRead && validMonth(month) })
  const mutation = useMutation({ mutationFn: ({ action, id, request }) => action === 'generate' ? generatePayroll(request) : action === 'process' ? processPayroll(id) : markPayrollPaid(id), retry:false,
    onSuccess: async (result, variables) => { setForm(null); setConfirm(null); setDetail(result); setMessage({variant:'success',text:`Payroll ${variables.action === 'generate' ? 'draft saved' : variables.action === 'process' ? 'processed' : 'marked as paid'}.`}); setMonth(result.payrollMonth.slice(0,7)); setStatus(''); await qc.invalidateQueries({queryKey:['payroll']}); await qc.invalidateQueries({queryKey:['my-payroll']}) },
    onError: error => { setConfirm(null); setMessage({variant:'error',text:getErrorMessage(error)}) },
  })
  const label = id => { const e = employees.data?.find(item => item.employeeId === id); return e ? employeeLabel(e) : `Employee #${id}` }
  const active = id => employees.data?.some(e => String(e.employeeId) === String(id) && e.status === 'ACTIVE')
  const start = item => { setDetail(null); setMessage(null); setConfirm(null); setForm(item ? {employeeId:String(item.employeeId), payrollMonth:item.payrollMonth.slice(0,7), existing:true, ...Object.fromEntries(adjustmentFields.map(([key])=>[key,String(item[key])]))} : {employeeId:'',payrollMonth:validMonth(month) && month <= previousMonth() ? month : previousMonth(), ...emptyAmounts(adjustmentFields)}) }
  const submit = event => { event.preventDefault(); if (!canGenerate || !form || mutation.isPending) return
    try { if (!active(form.employeeId)) throw new Error('Select an active employee.'); if (!validMonth(form.payrollMonth) || form.payrollMonth > previousMonth()) throw new Error('Select a completed payroll month.'); const request = {employeeId:Number(form.employeeId),payrollMonth:`${form.payrollMonth}-01`,...readAmounts(form,adjustmentFields)}; setMessage(null); mutation.mutate({action:'generate',request}) } catch(error) { setMessage({variant:'error',text:getErrorMessage(error)}) }
  }
  const ask = (action,item) => { setMessage(null); setConfirm({action,item}); setDetail(item) }
  const records = payroll.data ?? []
  return <div><PageHeader title="Monthly Payroll" subtitle="Generate drafts, finalize salary and record confirmed payments." actions={canGenerate && <Button type="button" disabled={!!form || !!confirm || mutation.isPending || !canEmployees} onClick={()=>start(null)}>Generate payroll</Button>} />
    {message && <Alert variant={message.variant}>{message.text}</Alert>}
    {canGenerate && !canEmployees && <Alert variant="error">Employee directory access is required for name-based generation.</Alert>}
    {form && <section className="panel" style={{marginBottom:'1rem'}}><div className="panel-section"><h2 className="section-title">{form.existing ? 'Recalculate draft' : 'Generate draft payroll'}</h2><form onSubmit={submit} noValidate><div className="form-grid"><FormField label="Employee" htmlFor="payroll-employee" required>{form.existing ? <p>{label(Number(form.employeeId))}</p> : <EmployeePicker id="payroll-employee" value={form.employeeId} onChange={employeeId=>setForm(f=>({...f,employeeId}))} query={employees} allowed={canEmployees} activeOnly disabled={mutation.isPending}/>}</FormField><FormField label="Payroll month" htmlFor="generate-month" required><input id="generate-month" className="input" type="month" min="1900-01" max={previousMonth()} value={form.payrollMonth} disabled={form.existing || mutation.isPending} onChange={e=>setForm(f=>({...f,payrollMonth:e.target.value}))}/></FormField></div><AmountFields fields={adjustmentFields} values={form} onChange={(key,value)=>setForm(f=>({...f,[key]:value}))} disabled={mutation.isPending}/><p className="hint">Salary structure, attendance, leave and approved overtime are calculated by the backend. Historical payroll uses the current salary structure.</p><div className="inline-actions"><Button type="submit" loading={mutation.isPending} disabled={!active(form.employeeId)}>Calculate draft</Button><Button type="button" variant="secondary" disabled={mutation.isPending} onClick={()=>setForm(null)}>Cancel</Button></div></form></div></section>}
    {confirm && <section className="panel" style={{marginBottom:'1rem'}}><div className="panel-section"><h2 className="section-title">{confirm.action === 'process' ? 'Finalize payroll?' : 'Confirm payment recorded?'}</h2><p>{label(confirm.item.employeeId)} — {monthLabel(confirm.item.payrollMonth)} — {money(confirm.item.netSalary)}</p><p>{confirm.action === 'process' ? 'Processing freezes salary amounts and makes payroll visible to the employee. Pending approvals or changed calculations will be rejected by the server.' : 'Only confirm after payment has actually been made. This action records confirmation; it does not transfer money.'}</p><div className="inline-actions"><Button type="button" loading={mutation.isPending} disabled={!can(confirm.action==='process'?P.PAYROLL_PROCESS:P.PAYROLL_MARK_PAID)} onClick={()=>mutation.mutate({action:confirm.action,id:confirm.item.payrollId})}>Confirm</Button><Button type="button" variant="secondary" disabled={mutation.isPending} onClick={()=>setConfirm(null)}>Cancel</Button></div></div></section>}
    {canRead && <section className="panel"><div className="panel-section"><div className="form-grid"><FormField label="Month" htmlFor="payroll-filter-month"><input id="payroll-filter-month" className="input" type="month" min="1900-01" value={month} disabled={mutation.isPending || !!confirm || !!form} onChange={e=>{setMonth(e.target.value);setDetail(null)}}/></FormField><FormField label="Status" htmlFor="payroll-status"><select id="payroll-status" className="input" value={status} onChange={e=>{setStatus(e.target.value);setDetail(null)}}><option value="">All statuses</option>{['DRAFT','PROCESSED','PAID'].map(s=><option key={s}>{s}</option>)}</select></FormField><FormField label="Find employee" htmlFor="payroll-search"><input id="payroll-search" type="search" className="input" placeholder="Search name or employee code" value={search} onChange={e=>setSearch(e.target.value)}/></FormField></div>
      {payroll.isLoading && <LoadingBlock/>}{payroll.isError && <ErrorState title="Unable to load payroll" description={getErrorMessage(payroll.error)} onRetry={()=>payroll.refetch()}/>}{payroll.isSuccess && (records.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map(item=><tr key={item.payrollId}><td>{label(item.employeeId)}</td><td>{money(item.grossSalary)}</td><td>{money(item.totalDeduction)}</td><td>{money(item.netSalary)}</td><td>{item.status}</td><td><div className="inline-actions"><Button type="button" variant="secondary" size="sm" onClick={()=>setDetail(item)}>View</Button>{item.status==='DRAFT' && canGenerate && <Button type="button" variant="secondary" size="sm" disabled={!!form || !!confirm || mutation.isPending || !active(item.employeeId)} onClick={()=>start(item)}>Recalculate</Button>}{item.status==='DRAFT' && can(P.PAYROLL_PROCESS) && <Button type="button" size="sm" disabled={!!form || !!confirm || mutation.isPending} onClick={()=>ask('process',item)}>Process</Button>}{item.status==='PROCESSED' && can(P.PAYROLL_MARK_PAID) && <Button type="button" size="sm" disabled={!!form || !!confirm || mutation.isPending} onClick={()=>ask('pay',item)}>Mark paid</Button>}</div></td></tr>)}</tbody></table></div> : <EmptyState title="No matching payroll records"/>)}
      <PaginationControls query={payroll} disabled={mutation.isPending || !!form || !!confirm} />
    </div></section>}
    {detail && <section className="panel" style={{marginTop:'1rem'}}><div className="panel-section"><h2 className="section-title">{label(detail.employeeId)}</h2><PayrollDetails payroll={detail}/><Button type="button" variant="secondary" onClick={()=>setDetail(null)}>Close details</Button></div></section>}
  </div>
}
