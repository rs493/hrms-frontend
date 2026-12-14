import { apiClient } from './client'

const base = '/api/v1'
async function get(path, signal, params) {
  const { data } = await apiClient.get(base + path, { signal, params })
  return data
}
async function write(method, path, request) {
  const { data } = await apiClient[method](base + path, request)
  return data
}
export const listLeaveTypes = signal => get('/leave-types', signal)
export const listActiveLeaveTypes = signal => get('/leave-types/active', signal)
export const createLeaveType = request => write('post', '/leave-types', request)
export const updateLeaveType = (id, request) => write('put', `/leave-types/${id}`, request)
export const getMyLeaveBalances = (balanceYear, signal) => get('/leave-balances/me', signal, { balanceYear })
export const getEmployeeLeaveBalances = (employeeId, balanceYear, signal) => get(`/employees/${employeeId}/leave-balances`, signal, { balanceYear })
export const createLeaveBalance = request => write('post', '/leave-balances', request)
export const updateLeaveBalance = (id, request) => write('put', `/leave-balances/${id}`, request)
export const getMyLeaveRequests = signal => get('/leave-requests/me', signal)
export const getPendingTeamLeaveRequests = signal => get('/manager/leave-requests/pending', signal)
export const applyLeave = request => write('post', '/leave-requests', request)
export const cancelLeave = id => write('put', `/leave-requests/${id}/cancel`)
export const approveLeave = (id, reviewRemarks) => write('put', `/leave-requests/${id}/approve`, { reviewRemarks })
export const rejectLeave = (id, reviewRemarks) => write('put', `/leave-requests/${id}/reject`, { reviewRemarks })
