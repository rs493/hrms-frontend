
import { apiClient } from './client'

export async function listEmployees() {
  const { data } = await apiClient.get('/api/v1/employees')
  return data
}

export async function getEmployee(employeeId) {
  const { data } = await apiClient.get(
    `/api/v1/employees/${employeeId}`,
  )
  return data
}

export async function createEmployee(request) {
  const { data } = await apiClient.post(
    '/api/v1/employees',
    request,
  )
  return data
}

export async function updateEmployee(employeeId, request) {
  const { data } = await apiClient.put(
    `/api/v1/employees/${employeeId}`,
    request,
  )
  return data
}

export async function deactivateEmployee(employeeId) {
  await apiClient.patch(
    `/api/v1/employees/${employeeId}/deactivate`,
  )
}

export async function activateEmployee(employeeId) {
  await apiClient.patch(
    `/api/v1/employees/${employeeId}/activate`,
  )
}

export async function getEmployeeManager(employeeId) {
  const { data } = await apiClient.get(
    `/api/v1/employees/${employeeId}/manager`,
  )
  return data
}

export async function getEmployeesByManager(managerId) {
  const { data } = await apiClient.get(
    `/api/v1/managers/${managerId}/employees`,
  )
  return data
}

export async function getMyProfile() {
  const { data } = await apiClient.get(
    '/api/v1/employees/me',
  )
  return data
}

export async function updateMyProfile(phone) {
  const { data } = await apiClient.patch(
    '/api/v1/employees/me',
    { phone },
  )
  return data
}

export async function getMyTeam() {
  const { data } = await apiClient.get(
    '/api/v1/employees/me/team',
  )
  return data
}

export async function getMyTeamMember(employeeId) {
  const { data } = await apiClient.get(
    `/api/v1/employees/me/team/${employeeId}`,
  )
  return data
}

export async function listManagerOptions() {
  const { data } = await apiClient.get(
    '/api/v1/employees/manager-options',
  )
  return data
}
