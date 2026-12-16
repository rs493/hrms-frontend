
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  activateEmployee,
  deactivateEmployee,
  getEmployee,
  getEmployeeManager,
} from '../../api/employeeApi'

import { useAuth } from '../../auth/AuthContext'
import { canResendEmployeeInvite } from '../../auth/permissions'
import { useResendEmployeeInvite } from '../../hooks/useResendEmployeeInvite'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmployeeStatusBadge } from '../../components/ui/StatusBadge'

import {
  ErrorState,
  LoadingBlock,
} from '../../components/ui/StateBlock'

import { Permissions } from '../../types/permission'

import {
  formatDate,
  formatDateTime,
  formatEmploymentType,
  fullName,
} from '../../utils/format'

import { getErrorMessage } from '../../utils/errors'
import { useOrganizationNames } from '../../hooks/useOrganizationNames'
import { EmployeeAccountPanel } from '../../components/employees/EmployeeAccountPanel'
import { AssignedShift } from '../../components/shifts/AssignedShift'
import { EmployeeHistoryPanels } from '../../components/employees/EmployeeHistoryPanels'

export function EmployeeDetailPage() {
  const { employeeId } = useParams()
  const id = Number(employeeId)

  const validId = Number.isInteger(id) && id > 0

  const { can, refreshSession } = useAuth()

  const names = useOrganizationNames()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const resendMutation = useResendEmployeeInvite()

  const [pendingAction, setPendingAction] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [actionSuccess, setActionSuccess] = useState(null)

  // Retrieve employee details, linked user and assigned roles

  const employeeQuery = useQuery({
    queryKey: ['employees', id],
    queryFn: () => getEmployee(id),
    enabled: validId,
  })

  // Retrieve reporting manager details

  const managerQuery = useQuery({
    queryKey: ['employees', id, 'manager'],
    queryFn: () => getEmployeeManager(id),
    enabled:
      validId &&
      Boolean(employeeQuery.data?.managerId),
    retry: false,
  })

  // Employee activation and deactivation

  const statusMutation = useMutation({
    mutationFn: action => {
      if (action === 'activate') {
        return activateEmployee(id)
      }

      if (action === 'deactivate') {
        return deactivateEmployee(id)
      }

      throw new Error('Invalid employee status action.')
    },

    onSuccess: async (_data, action) => {
      setPendingAction(null)
      setActionError(null)

      setActionSuccess(
        action === 'activate'
          ? 'Employee activated successfully.'
          : 'Employee deactivated successfully.'
      )

      await queryClient.invalidateQueries({
        queryKey: ['employees'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['manager-options'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['my-team'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['my-profile'],
      })

      await refreshSession()
    },

    onError: error => {
      setPendingAction(null)
      setActionSuccess(null)
      setActionError(getErrorMessage(error))
    },
  })

  // Open the appropriate confirmation dialog

  const openConfirmation = action => {
    setActionError(null)
    setActionSuccess(null)
    setPendingAction(action)
  }

  // Validate employee ID

  if (!validId) {
    return (
      <ErrorState
        title="Invalid employee"
        description="Employee id is missing or invalid."
      />
    )
  }

  // Loading state

  if (employeeQuery.isLoading) {
    return (
      <LoadingBlock label="Loading employee…" />
    )
  }

  // Error state

  if (employeeQuery.isError || !employeeQuery.data) {
    return (
      <ErrorState
        title="Unable to load employee"
        description={getErrorMessage(employeeQuery.error)}
        onRetry={() => employeeQuery.refetch()}
      />
    )
  }

  const employee = employeeQuery.data

  const canUpdateEmployee = can(
    Permissions.EMPLOYEE_UPDATE
  )

  const isActive = employee.status === 'ACTIVE'
  const isInactive = employee.status === 'INACTIVE'
  const canResend = can(Permissions.ROLE_MANAGE) && canResendEmployeeInvite(employee, can)

  return (
    <div>
      <PageHeader
        title={fullName(
          employee.firstName,
          employee.lastName
        )}
        subtitle={`Employee code ${employee.employeeCode}`}
        actions={
          <>
            <Link
              className="btn btn-secondary"
              to="/employees"
            >
              Back to list
            </Link>

            {/* Edit Employee */}

            {canUpdateEmployee && (
              <Button
                variant="secondary"
                onClick={() =>
                  navigate(
                    `/employees/${employee.employeeId}/edit`
                  )
                }
              >
                Edit
              </Button>
            )}

            {canResend && (
              <Button
                type="button"
                variant="secondary"
                loading={resendMutation.isPending}
                disabled={statusMutation.isPending || employeeQuery.isFetching}
                onClick={() => resendMutation.mutate(employee)}
              >
                Resend invite
              </Button>
            )}

            {/* Deactivate Employee */}

            {canUpdateEmployee && isActive && (
              <Button
                variant="danger"
                disabled={statusMutation.isPending}
                onClick={() =>
                  openConfirmation('deactivate')
                }
              >
                Deactivate
              </Button>
            )}

            {/* Activate Employee */}

            {canUpdateEmployee && isInactive && (
              <Button
                disabled={statusMutation.isPending}
                onClick={() =>
                  openConfirmation('activate')
                }
              >
                Activate
              </Button>
            )}
          </>
        }
      />

      {/* Error Message */}

      {actionError && (
        <Alert variant="error">
          {actionError}
        </Alert>
      )}

      {/* Success Message */}

      {actionSuccess && (
        <Alert variant="success">
          {actionSuccess}
        </Alert>
      )}

      {resendMutation.isSuccess && (
        <Alert variant="success" role="status">
          Invitation resent successfully.
        </Alert>
      )}
      {resendMutation.isError && (
        <Alert variant="error">
          Unable to resend invitation: {getErrorMessage(resendMutation.error)}
        </Alert>
      )}

      <div className="panel">

        {/* Employee Information */}

        <div className="panel-section">
          <h2 className="section-title">
            Employee information
          </h2>

          <dl className="meta-list">
            <dt>Status</dt>
            <dd>
              <EmployeeStatusBadge
                status={employee.status}
              />
            </dd>

            <dt>Employee ID</dt>
            <dd>{employee.employeeId}</dd>

            <dt>Employee code</dt>
            <dd>{employee.employeeCode}</dd>

            <dt>First name</dt>
            <dd>{employee.firstName}</dd>

            <dt>Last name</dt>
            <dd>{employee.lastName}</dd>

            <dt>Phone</dt>
            <dd>{employee.phone ?? '—'}</dd>

            <dt>Employment type</dt>
            <dd>
              {formatEmploymentType(
                employee.employmentType
              )}
            </dd>

            <dt>Joining date</dt>
            <dd>
              {formatDate(employee.joiningDate)}
            </dd>
          </dl>
        </div>

        {/* Organization Information */}

        <div className="panel-section">
          <h2 className="section-title">
            Organization
          </h2>

          <dl className="meta-list">
            <dt>Department</dt>
            <dd>
              {names.department(employee.departmentId)}
            </dd>

            <dt>Designation</dt>
            <dd>
              {names.designation(employee.designationId)}
            </dd>

            <dt>Office location</dt>
            <dd>
              {names.location(employee.locationId)}
            </dd>

            <dt>Shift ID</dt>
            <dd>{employee.shiftId ?? '—'}</dd>

            <dt>Manager</dt>
            <dd>
              {employee.managerId == null
                ? '—'
                : managerQuery.isLoading
                  ? 'Loading…'
                  : managerQuery.data
                    ? `${managerQuery.data.employeeCode} — ${fullName(
                        managerQuery.data.firstName,
                        managerQuery.data.lastName
                      )}`
                    : `Manager #${employee.managerId}`}
            </dd>
          </dl>
        </div>

        {/* Linked User Account and Assigned Roles */}

        {can(Permissions.ROLE_MANAGE) && (
          <div className="panel-section">
            <h2 className="section-title">
              Linked user and roles
            </h2>

            <EmployeeAccountPanel
              key={employee.employeeId}
              employee={employee}
            />
          </div>
        )}

        {/* Audit Information */}

        <div className="panel-section">
          <h2 className="section-title">
            Audit
          </h2>

          <dl className="meta-list">
            <dt>Created</dt>
            <dd>
              {formatDateTime(employee.createdAt)}
            </dd>

            <dt>Updated</dt>
            <dd>
              {formatDateTime(employee.updatedAt)}
            </dd>
          </dl>
        </div>
      </div>

      <AssignedShift shiftId={employee.shiftId} />

      <EmployeeHistoryPanels key={employee.employeeId} employeeId={employee.employeeId} />

      {/* Activation and Deactivation Confirmation */}

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction === 'activate'
            ? 'Activate employee'
            : 'Deactivate employee'
        }
        message={
          pendingAction === 'activate'
            ? 'Reactivate this employee and their linked user account? If the employee has previously completed account activation, they will be able to log in using their existing credentials. Previous reporting assignments will not be automatically restored.'
            : 'Deactivate this employee and their linked user account, revoke all sessions, and remove reporting assignments from ACTIVE and INVITED direct reports. Records are retained.'
        }
        confirmLabel={
          pendingAction === 'activate'
            ? 'Activate'
            : 'Deactivate'
        }
        loading={statusMutation.isPending}
        onCancel={() => {
          if (!statusMutation.isPending) {
            setPendingAction(null)
          }
        }}
        onConfirm={() => {
          if (
            pendingAction !== null &&
            !statusMutation.isPending
          ) {
            statusMutation.mutate(pendingAction)
          }
        }}
      />
    </div>
  )
}
