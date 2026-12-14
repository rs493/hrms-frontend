import { apiClient } from './client'

export async function listShifts() {
  const { data } = await apiClient.get('/api/v1/shifts')
  return data
}
export async function getShiftById(shiftId) {
  const { data } = await apiClient.get(`/api/v1/shifts/${shiftId}`)
  return data
}
export async function createShift(request) {
  const { data } = await apiClient.post('/api/v1/shifts', request)
  return data
}
export async function updateShift(shiftId, request) {
  const { data } = await apiClient.put(`/api/v1/shifts/${shiftId}`, request)
  return data
}
export async function deleteShift(shiftId) {
  await apiClient.delete(`/api/v1/shifts/${shiftId}`)
}
export async function getMyShift() {
  const response = await apiClient.get('/api/v1/employees/me/shift')
  return response.status === 204 ? null : response.data
}
