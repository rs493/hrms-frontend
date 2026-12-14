import { localClock, validCalendarDate } from './attendance'

export const validId = value => /^\d+$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 2147483647
export const validYear = value => /^\d{4}$/.test(String(value)) && Number(value) >= 1900 && Number(value) <= 9999
export const validDays = value => /^\d+$/.test(String(value)) && Number(value) >= 0 && Number(value) <= 366
export const currentYear = () => localClock().date.slice(0, 4)
export function leaveApplicationError(form, today = localClock().date) {
  if (!validId(form.leaveTypeId)) return 'Select or enter a valid leave type ID.'
  if (!validCalendarDate(form.startDate) || !validCalendarDate(form.endDate) || !validYear(form.startDate.slice(0, 4)) || !validYear(form.endDate.slice(0, 4))) return 'Enter valid start and end dates (1900–9999).'
  if (form.startDate < today) return 'Leave cannot be applied for past dates.'
  if (form.startDate > form.endDate) return 'Start date cannot be after end date.'
  if (form.startDate.slice(0, 4) !== form.endDate.slice(0, 4)) return 'Leave must belong to one calendar year.'
  if (!form.reason.trim() || form.reason.trim().length > 500) return 'Enter a leave reason of 1–500 characters.'
  return ''
}
export function leaveTypeError(form) {
  if (!form.leaveName.trim() || form.leaveName.trim().length > 100) return 'Enter a leave name of 1–100 characters.'
  if (!validDays(form.daysPerYear)) return 'Enter whole annual days from 0 to 366.'
  if (!form.paid && Number(form.daysPerYear) !== 0) return 'Unpaid leave must have zero standard annual days.'
  return ''
}
export function reviewError(decision, remarks) {
  if (remarks.trim().length > 500) return 'Review remarks must not exceed 500 characters.'
  if (decision === 'reject' && !remarks.trim()) return 'Rejection reason is required.'
  return ''
}
