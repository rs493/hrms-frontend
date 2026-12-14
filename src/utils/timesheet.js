import { validCalendarDate } from './attendance.js'

export function completedAttendance(record) {
  return Boolean(record && record.status !== 'PENDING' && record.status !== 'ON_LEAVE' &&
    record.checkIn && record.checkOut && Number.isInteger(record.workedMinutes) && record.workedMinutes > 0)
}

function wholeMinutes(value) {
  return /^\d+$/.test(String(value)) && Number.isInteger(Number(value)) && Number(value) <= 2147483647
}

export function submissionError(form, today, attendance, existing) {
  if (!validCalendarDate(form.workDate) || form.workDate > today) return 'Select a valid work date on or before today.'
  if (!form.workDescription.trim() || form.workDescription.trim().length > 500) return 'Enter a work description of 1–500 characters.'
  if (!wholeMinutes(form.workedMinutes) || Number(form.workedMinutes) <= 0) return 'Worked minutes must be a positive whole number.'
  if (!wholeMinutes(form.overtimeMinutes)) return 'Overtime minutes must be a non-negative whole number.'
  const worked = Number(form.workedMinutes)
  const overtime = Number(form.overtimeMinutes)
  if (overtime > worked) return 'Overtime is included in worked minutes and cannot exceed them.'
  if (existing && existing.status !== 'REJECTED') return 'A pending or approved timesheet already exists for this date.'
  // undefined = attendance not available to this UI; null = confirmed missing.
  if (attendance !== undefined) {
    if (!completedAttendance(attendance)) return 'Complete check-in and check-out for this date before submitting.'
    if (worked > attendance.workedMinutes) return 'Reported minutes cannot exceed attendance worked minutes.'
    if (overtime > (attendance.overtimeMinutes ?? 0)) return 'Requested overtime cannot exceed attendance overtime.'
  }
  return ''
}

export function reviewError(decision, remarks) {
  if (decision !== 'approve' && decision !== 'reject') return 'Select a review decision.'
  if (decision === 'reject' && !remarks.trim()) return 'A rejection reason is required.'
  if (remarks.trim().length > 500) return 'Review remarks cannot exceed 500 characters.'
  return ''
}
