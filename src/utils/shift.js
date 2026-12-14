// LocalTime is a wall-clock value, not a timestamp. Never apply a timezone conversion.
export function shiftTime(value) {
  return typeof value === 'string' && value.length === 5 ? `${value}:00` : value
}
export function shiftTiming(shift) {
  return `${shiftTime(shift.startTime)} – ${shiftTime(shift.endTime)}${shiftTime(shift.endTime) < shiftTime(shift.startTime) ? ' (next day)' : ''}`
}
export function validateShiftForm(values) {
  const errors = {}
  const name = values.shiftName.trim()
  if (!name || name.length > 100) errors.shiftName = 'Enter a shift name of 1–100 characters.'
  const start = shiftTime(values.startTime)
  const end = shiftTime(values.endTime)
  const validTime = time => typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)
  if (!validTime(start)) errors.startTime = 'Enter a valid start time (whole seconds).'
  if (!validTime(end)) errors.endTime = 'Enter a valid end time (whole seconds).'
  const grace = Number(values.graceMinutes)
  const graceValid = String(values.graceMinutes).trim() !== '' && Number.isInteger(grace) && grace >= 0 && grace <= 30
  if (!graceValid) errors.graceMinutes = 'Grace minutes must be an integer from 0 to 30.'
  if (validTime(start) && validTime(end)) {
    const seconds = time => time.split(':').reduce((total, part) => total * 60 + Number(part), 0)
    const duration = (seconds(end) - seconds(start) + 86400) % 86400
    if (!duration) errors.endTime = 'Start and end times must be different.'
    else if (graceValid && grace * 60 >= duration) errors.graceMinutes = 'Grace period must be shorter than the shift duration.'
  }
  return errors
}
export function toShiftRequest(values) {
  return { shiftName: values.shiftName.trim(), startTime: shiftTime(values.startTime), endTime: shiftTime(values.endTime), graceMinutes: Number(values.graceMinutes) }
}
