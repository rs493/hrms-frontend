import { usePaginatedQuery } from '../../hooks/usePaginatedQuery'
import { PaginationControls } from '../../components/ui/PaginationControls'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { getEmployee } from '../../api/employeeApi'
import { employeesPage } from '../../api/paginationApi'
import { useAuth } from '../../auth/AuthContext'
import { canOnboardAnyRole, canResendEmployeeInvite } from '../../auth/permissions'
import { useResendEmployeeInvite } from '../../hooks/useResendEmployeeInvite'
import { Alert } from '../../components/ui/Alert'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmployeeStatusBadge } from '../../components/ui/StatusBadge'
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from '../../components/ui/StateBlock'
import { Button } from '../../components/ui/Button'
import { EMPLOYEE_STATUSES } from '../../types/enums'
import { Permissions } from '../../types/permission'
import {
  formatEmployeeStatus,
  formatEmploymentType,
  fullName,
} from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'

export function EmployeeListPage() {
  const { can, user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const query = usePaginatedQuery({
    queryKey: ['employees', 'table', user.userId, search.trim(), statusFilter],
    queryFn: ({ page, size, signal }) => employeesPage({ page, size, search: search.trim(), status: statusFilter }, signal),
  })
  const filtered = query.data ?? []
  const resendMutation = useResendEmployeeInvite()
  // The paginated list does not include linked account details. Fetch only
  // invited rows on the current page for users permitted to read those details.
  const invitedEmployees = can(Permissions.ROLE_MANAGE) && canOnboardAnyRole(user.permissions)
    ? filtered.filter(employee => employee.status === 'INVITED')
    : []
  const invitedDetails = useQueries({
    queries: invitedEmployees.map(employee => ({
      queryKey: ['employees', employee.employeeId],
      queryFn: () => getEmployee(employee.employeeId),
      retry: false,
    })),
  })
  const inviteDetailsById = new Map(invitedEmployees.map((employee, index) => [
    employee.employeeId, invitedDetails[index],
  ]))
  const managerIds = [...new Set(filtered.map(item => item.managerId).filter(id => id != null))]
  const managers = useQueries({ queries: managerIds.map(id => ({ queryKey: ['employees', id], queryFn: () => getEmployee(id) })) })
  const managerNames = new Map(managers.flatMap(result => result.data ? [[result.data.employeeId, fullName(result.data.firstName, result.data.lastName)]] : []))
  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Employee records managed separately from user accounts."
        actions={
          can(Permissions.EMPLOYEE_CREATE) ? (
            <Link className="btn btn-primary" to="/employees/new">
              Create employee
            </Link>
          ) : null
        }
      />

      {resendMutation.isSuccess && (
        <Alert variant="success" role="status">
          Invitation resent successfully for {resendMutation.variables.employeeCode}.
        </Alert>
      )}
      {resendMutation.isError && (
        <Alert variant="error">
          Unable to resend invitation for {resendMutation.variables.employeeCode}: {getErrorMessage(resendMutation.error)}
        </Alert>
      )}

      <div className="toolbar">
        <input
          className="input"
          style={{ maxWidth: 280 }}
          placeholder="Search code, name, phone…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search employees"
        />
        <select
          className="select"
          style={{ maxWidth: 200 }}
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {EMPLOYEE_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatEmployeeStatus(status)}
            </option>
          ))}
        </select>
        <div className="spacer" />
        <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
          Refresh
        </Button>
      </div>

      <div className="panel">
        {query.isLoading ? <LoadingBlock label="Loading employees…" /> : null}
        {query.isError ? (
          <ErrorState
            title="Unable to load employees"
            description={getErrorMessage(query.error)}
            onRetry={() => query.refetch()}
          />
        ) : null}
        {query.isSuccess && filtered.length === 0 ? (
          <EmptyState
            title="No employees found"
            description={
              search || statusFilter
                ? 'Try adjusting search or status filters.'
                : 'Create an employee record or onboard a user to get started.'
            }
            actionLabel={
              can(Permissions.EMPLOYEE_CREATE) ? 'Create employee' : undefined
            }
            onAction={
              can(Permissions.EMPLOYEE_CREATE)
                ? () => navigate('/employees/new')
                : undefined
            }
          />
        ) : null}
        {query.isSuccess && filtered.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Manager</th>
                  <th>Joining date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((employee) => {
                  const detail = inviteDetailsById.get(employee.employeeId)
                  const canResend = detail?.isSuccess && canResendEmployeeInvite(detail.data, can)
                  return (
                    <tr key={employee.employeeId}>
                      <td>{employee.employeeCode}</td>
                      <td>{fullName(employee.firstName, employee.lastName)}</td>
                      <td>{employee.phone}</td>
                      <td>{formatEmploymentType(employee.employmentType)}</td>
                      <td>
                        <EmployeeStatusBadge status={employee.status} />
                      </td>
                      <td>{employee.managerId == null ? '—' : managerNames.get(employee.managerId) ?? `#${employee.managerId}`}</td>
                      <td>{employee.joiningDate}</td>
                      <td>
                        <div className="inline-actions">
                          <Link
                            className="btn btn-ghost btn-sm"
                            to={`/employees/${employee.employeeId}`}
                          >
                            View
                          </Link>
                          {can(Permissions.EMPLOYEE_UPDATE) ? (
                            <Link
                              className="btn btn-ghost btn-sm"
                              to={`/employees/${employee.employeeId}/edit`}
                            >
                              Edit
                            </Link>
                          ) : null}
                          {canResend && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              loading={resendMutation.isPending && resendMutation.variables?.userId === detail.data.userId}
                              disabled={resendMutation.isPending || detail.isFetching}
                              onClick={() => resendMutation.mutate(detail.data)}
                            >
                              Resend invite
                            </Button>
                          )}
                          {detail?.isError && (
                            <span className="hint">Invite details unavailable; use View or Refresh.</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
        <PaginationControls query={query} />
      </div>
    </div>
  )
}
