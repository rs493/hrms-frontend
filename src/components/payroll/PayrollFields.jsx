import { FormField } from '../ui/FormField'
import { money, salaryFields, monthLabel } from '../../utils/payroll'
import { formatDateTime } from '../../utils/format'

export function AmountFields({ fields, values, onChange, disabled }) {
  return <div className="form-grid">{fields.map(([key,label]) => <FormField key={key} label={`${label} (INR)`} htmlFor={`amount-${key}`} required><input id={`amount-${key}`} className="input" inputMode="decimal" value={values[key]} onChange={e => onChange(key, e.target.value)} disabled={disabled} /></FormField>)}</div>
}
export function SalaryDetails({ salary }) {
  return <dl className="meta-list">{salaryFields.map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{money(salary[key])}</dd></div>)}<dt>Fixed gross salary</dt><dd>{money(salary.fixedGrossSalary)}</dd></dl>
}
export function PayrollDetails({ payroll: p }) {
  const earnings = [['basicSalary','Basic salary'],['allowanceAmount','Allowances'],['incentiveAmount','Incentive'],['overtimeAmount','Overtime'],['grossSalary','Gross salary']]
  const deductions = [['taxAmount','Tax'],['pfAmount','PF'],['insuranceAmount','Insurance'],['loanAmount','Loan'],['unpaidLeaveAmount','Unpaid leave'],['absenceAmount','Absence'],['halfDayAmount','Half-day'],['totalDeduction','Total deductions']]
  return <div style={{marginTop:'1rem'}}><h3 className="section-title">{monthLabel(p.payrollMonth)} — {p.status}</h3><div className="form-grid">{[['Earnings', earnings], ['Deductions', deductions]].map(([title, fields]) => <div key={title}><h4>{title}</h4><dl className="meta-list">{fields.map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{money(p[key])}</dd></div>)}</dl></div>)}</div><p><strong>Net payable: {money(p.netSalary)}</strong></p>{p.paidAt && <p className="hint">Payment recorded: {formatDateTime(p.paidAt)}</p>}</div>
}
