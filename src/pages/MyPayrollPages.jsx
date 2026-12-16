import { myPayrollPage } from '../api/paginationApi'
import { usePaginatedQuery } from '../hooks/usePaginatedQuery'
import { PaginationControls } from '../components/ui/PaginationControls'
import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { getMySalary, downloadPayslip } from '../api/payrollApi'
import { SalaryDetails, PayrollDetails } from '../components/payroll/PayrollFields'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Alert } from '../components/ui/Alert'
import { LoadingBlock, ErrorState, EmptyState } from '../components/ui/StateBlock'
import { getErrorMessage } from '../utils/errors'
import { money, monthLabel } from '../utils/payroll'

export function MySalaryPage() {
  const {user} = useAuth()
  const query = usePaginatedQuery({queryKey:['my-salary',user.userId],queryFn:getMySalary,retry:false})
  return <div><PageHeader title="My Salary" subtitle="Your current salary structure."/><section className="panel"><div className="panel-section">{query.isLoading && <LoadingBlock/>}{query.isError && (query.error.status===404 ? <EmptyState title="No salary structure assigned" description="Contact HR for assistance."/> : <ErrorState title="Unable to load salary" description={getErrorMessage(query.error)} onRetry={()=>query.refetch()}/>)}{query.isSuccess && <SalaryDetails salary={query.data}/>}</div></section></div>
}
export function MyPayrollPage() {
  const {user} = useAuth()
  const query = useQuery({queryKey:['my-payroll',user.userId],queryFn:({page,size,signal})=>myPayrollPage({page,size},signal)})
  const [selected,setSelected] = useState(null)
  const download = useMutation({mutationFn:downloadPayslip,retry:false})
  const records = query.data ?? []
  const detail = records.find(p=>p.payrollId===selected)
  return <div><PageHeader title="My Payroll" subtitle="View finalized monthly payroll and download your payslips."/><section className="panel"><div className="panel-section">{query.isLoading && <LoadingBlock/>}{query.isError && <ErrorState title="Unable to load payroll" description={getErrorMessage(query.error)} onRetry={()=>query.refetch()}/>}{download.isError && <Alert variant="error">{getErrorMessage(download.error,'Unable to download payslip.')}</Alert>}{query.isSuccess && (records.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Month</th><th>Net payable</th><th>Status</th><th>Actions</th></tr></thead><tbody>{records.map(item=><tr key={item.payrollId}><td>{monthLabel(item.payrollMonth)}</td><td>{money(item.netSalary)}</td><td>{item.status}</td><td><div className="inline-actions"><Button type="button" size="sm" variant="secondary" onClick={()=>setSelected(item.payrollId)}>View</Button><Button type="button" size="sm" disabled={download.isPending} loading={download.isPending && download.variables===item.payrollId} onClick={()=>download.mutate(item.payrollId)}>Download PDF</Button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No finalized payroll records"/>)}
      <PaginationControls query={query} disabled={download.isPending || !!detail} />{detail && <><PayrollDetails payroll={detail}/><Button type="button" variant="secondary" onClick={()=>setSelected(null)}>Close details</Button></>}</div></section></div>
}
