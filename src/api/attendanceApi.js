import { apiClient } from './client'

export async function checkIn() {
  const { data } = await apiClient.post('/api/v1/attendance/check-in')
  return data
}

export async function checkOut() {
  const { data } = await apiClient.post('/api/v1/attendance/check-out')
  return data
}

export async function getMyAttendance(range = {}, signal) {
  const { data } = await apiClient.get('/api/v1/attendance/me', { params: range, signal })
  return data
}

export async function getEmployeeAttendance(employeeId, range = {}, signal) {
  const { data } = await apiClient.get(`/api/v1/employees/${employeeId}/attendance`, { params: range, signal })
  return data
}
