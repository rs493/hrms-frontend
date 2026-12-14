// Keep calendar dates separate from UTC timestamps. Same zone as the HRMS deployment.
export const ATTENDANCE_ZONE = 'Asia/Kolkata'

export function localClock(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: ATTENDANCE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(({ type, value }) => [type, value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` }
}

export function previousDate(date) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() - 1)
  return value.toISOString().slice(0, 10)
}

export function validCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1000) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validateRange(from, to) {
  if (!from && !to) return ''
  if (!from || !to) return 'Enter both From and To dates, or clear both.'
  if (!validCalendarDate(from) || !validCalendarDate(to)) return 'Enter valid dates (years 1000–9999).'
  if (from > to) return 'From date must be on or before To date.'
  return ''
}

export function shiftAttendanceDate(shift, now = new Date()) {
  const { date, time } = localClock(now)
  const normalize = value => value?.length === 5 ? `${value}:00` : value
  const start = normalize(shift?.startTime)
  const end = normalize(shift?.endTime)
  return start && end && end < start && time < end ? previousDate(date) : date
}

export function pendingAttendance(records = []) {
  return records.filter(record => record.status === 'PENDING' && record.checkOut == null)
}

export function deadlineExpired(record, now = new Date()) {
  const timestamp = record?.checkOutDeadline ? Date.parse(record.checkOutDeadline) : NaN
  return Number.isFinite(timestamp) && now.getTime() >= timestamp
}

export function formatMinutes(value) {
  if (value == null) return '—'
  return `${Math.floor(value / 60)}h ${value % 60}m`
}
