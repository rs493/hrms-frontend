import { apiClient } from './client'

export async function submitTimesheet(request) {
  const { data } = await apiClient.post('/api/v1/timesheets', request)
  return data
}

export async function getMyTimesheets(signal) {
  const { data } = await apiClient.get('/api/v1/timesheets/me', { signal })
  return data
}

export async function getPendingTeamTimesheets(signal) {
  const { data } = await apiClient.get('/api/v1/manager/timesheets/pending', { signal })
  return data
}

export async function reviewTimesheet(timesheetId, decision, reviewRemarks) {
  if (decision !== 'approve' && decision !== 'reject') throw new Error('Invalid review decision.')
  const { data } = await apiClient.put(`/api/v1/timesheets/${timesheetId}/${decision}`, { reviewRemarks })
  return data
}
