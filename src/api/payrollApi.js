import { apiClient } from './client'

export const listSalaries = async () => (await apiClient.get('/api/v1/employee-salaries')).data
export const createSalary = async request => (await apiClient.post('/api/v1/employee-salaries', request)).data
export const updateSalary = async (id, request) => (await apiClient.put(`/api/v1/employee-salaries/${id}`, request)).data
export const getMySalary = async () => (await apiClient.get('/api/v1/employee-salaries/me')).data
export const listPayroll = async (month, status) => (await apiClient.get('/api/v1/payroll', { params: { payrollMonth: month, ...(status ? { status } : {}) } })).data
export const generatePayroll = async request => (await apiClient.post('/api/v1/payroll/generate', request)).data
export const processPayroll = async id => (await apiClient.put(`/api/v1/payroll/${id}/process`)).data
export const markPayrollPaid = async id => (await apiClient.put(`/api/v1/payroll/${id}/pay`)).data
export const getMyPayroll = async () => (await apiClient.get('/api/v1/payroll/me')).data
export async function downloadPayslip(id) {
  const { data, headers } = await apiClient.get(`/api/v1/payroll/${id}/payslip`, { responseType: 'blob', headers: { Accept: 'application/pdf' } })
  if (!(data instanceof Blob) || !String(headers['content-type']).toLowerCase().includes('application/pdf')) throw new Error('The server did not return a PDF.')
  const url = URL.createObjectURL(data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `Payslip_${id}.pdf`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
