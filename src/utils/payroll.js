import { localClock } from './attendance'
export const salaryFields = [['basicSalary', 'Basic salary'], ['allowanceAmount', 'Allowances'], ['pfAmount', 'PF'], ['insuranceAmount', 'Insurance'], ['overtimeRate', 'Overtime rate per hour']]
export const adjustmentFields = [['incentiveAmount', 'Incentive'], ['taxAmount', 'Tax'], ['loanAmount', 'Loan deduction']]
export const money = value => value == null ? '—' : Number(value).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })
export const emptyAmounts = fields => Object.fromEntries(fields.map(([key]) => [key, key === 'basicSalary' ? '' : '0.00']))
export const readAmounts = (source, fields) => {
  const result = {}
  for (const [key, label] of fields) {
    const text = String(source[key] ?? '').trim()
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) throw new Error(`${label} must be non-negative, with at most 10 integer digits and 2 decimal places.`)
    if (key === 'basicSalary' && Number(text) <= 0) throw new Error('Basic salary must be greater than zero.')
    result[key] = Number(text)
  }
  return result
}
export function previousMonth() {
  const [year, month] = localClock().date.split('-').map(Number)
  return `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, '0')}`
}
export const validMonth = month => /^(19\d{2}|[2-9]\d{3})-(0[1-9]|1[0-2])$/.test(month)
export const monthLabel = date => date ? new Date(`${date.slice(0,7)}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—'
