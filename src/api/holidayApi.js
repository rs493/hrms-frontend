import { apiClient } from './client'

export async function listHolidays(year, signal) {
  const { data } = await apiClient.get('/api/v1/holidays', { params: year == null ? {} : { year }, signal })
  return data
}

export async function getHolidayById(holidayId) {
  const { data } = await apiClient.get(`/api/v1/holidays/${holidayId}`)
  return data
}

export async function createHoliday(request) {
  const { data } = await apiClient.post('/api/v1/holidays', request)
  return data
}

export async function updateHoliday(holidayId, request) {
  const { data } = await apiClient.put(`/api/v1/holidays/${holidayId}`, request)
  return data
}

export async function deleteHoliday(holidayId) {
  await apiClient.delete(`/api/v1/holidays/${holidayId}`)
}
