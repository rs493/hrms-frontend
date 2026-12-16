import { apiClient } from './client'

async function page(path, pagination, signal) {
  const { data } = await apiClient.get(`/api/v1${path}/paginated`, { params: pagination, signal })
  if (!data || !Array.isArray(data.content) || !Number.isInteger(data.page) ||
      !Number.isInteger(data.size) || !Number.isInteger(data.totalPages) || !Number.isFinite(data.totalElements)) {
    throw new Error('Invalid pagination response from the server.')
  }
  return data
}

export const employeesPage = (params, signal) => page('/employees', params, signal)
export const myTeamPage = (params, signal) => page('/employees/me/team', params, signal)
export const managerTeamPage = (id, params, signal) => page(`/managers/${id}/employees`, params, signal)
export const myAttendancePage = (params, signal) => page('/attendance/me', params, signal)
export const employeeAttendancePage = (id, params, signal) => page(`/employees/${id}/attendance`, params, signal)
export const myTimesheetsPage = (params, signal) => page('/timesheets/me', params, signal)
export const teamTimesheetsPage = (params, signal) => page('/manager/timesheets/pending', params, signal)
export const myLeaveRequestsPage = (params, signal) => page('/leave-requests/me', params, signal)
export const teamLeaveRequestsPage = (params, signal) => page('/manager/leave-requests/pending', params, signal)
export const myLeaveBalancesPage = (params, signal) => page('/leave-balances/me', params, signal)
export const employeeLeaveBalancesPage = (id, params, signal) => page(`/employees/${id}/leave-balances`, params, signal)
export const salariesPage = (params, signal) => page('/employee-salaries', params, signal)
export const monthlyPayrollPage = (params, signal) => page('/payroll', params, signal)
export const employeePayrollPage = (id, params, signal) => page(`/employees/${id}/payroll`, params, signal)
export const myPayrollPage = (params, signal) => page('/payroll/me', params, signal)
