
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listEmployees, getEmployee } from '../../api/employeeApi'
import { EmployeePicker } from '../../components/employees/EmployeePicker'
import { EmployeeAccountPanel } from '../../components/employees/EmployeeAccountPanel'
import { Permissions } from '../../types/permission'
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import {
  createRole,
  deleteRole,
  listRoles,
  updateRole,
} from '../../api/roleApi'

import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { FormField } from '../../components/ui/FormField'
import { PageHeader } from '../../components/ui/PageHeader'

import {
  EmptyState,
  ErrorState,
  LoadingBlock,
} from '../../components/ui/StateBlock'

import { ALL_ROLE_NAMES } from '../../types/enums'
import { formatDateTime, formatRoleName } from '../../utils/format'
import { useAuth } from '../../auth/AuthContext'
import { getErrorMessage } from '../../utils/errors'

export function RolesPage() {
  const queryClient = useQueryClient()
  const { refreshSession } = useAuth()

  const [roleName, setRoleName] = useState('')
  const [renameId, setRenameId] = useState(null)
  const [renameName, setRenameName] = useState('')
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [pendingDeleteId, setPendingDeleteId] = useState(null)

  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: listRoles,
  })

  const availableNames = ALL_ROLE_NAMES.filter(
    name =>
      name !== 'SUPER_ADMIN' &&
      !(rolesQuery.data ?? []).some(
        role => role.roleName === name
      )
  )

  const selectedName = availableNames.includes(roleName)
    ? roleName
    : (availableNames[0] ?? '')

  const renameMutation = useMutation({
    mutationFn: () =>
      updateRole(renameId, { roleName: renameName }),

    onSuccess: async () => {
      setRenameId(null)
      setSuccess('Role renamed.')
      setError(null)

      await queryClient.invalidateQueries({
        queryKey: ['roles'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['manager-options'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['user-roles'],
      })

      await refreshSession()
    },

    onError: err => {
      setSuccess(null)
      setError(getErrorMessage(err))
    },
  })

  const createMutation = useMutation({
    mutationFn: createRole,

    onSuccess: async () => {
      setSuccess('Role created.')
      setError(null)

      await queryClient.invalidateQueries({
        queryKey: ['roles'],
      })
    },

    onError: err => {
      setSuccess(null)
      setError(getErrorMessage(err))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRole,

    onSuccess: async () => {
      setPendingDeleteId(null)
      setSuccess('Role deleted successfully.')
      setError(null)

      await queryClient.invalidateQueries({
        queryKey: ['roles'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['user-roles'],
      })

      await queryClient.invalidateQueries({
        queryKey: ['manager-options'],
      })

      await refreshSession()
    },

    onError: err => {
      setPendingDeleteId(null)
      setSuccess(null)
      setError(getErrorMessage(err))
    },
  })

  const onCreate = event => {
    event.preventDefault()

    if (rolesQuery.isSuccess && selectedName) {
      createMutation.mutate({
        roleName: selectedName,
      })
    }
  }

  return (
    <div>
      <PageHeader
        title="Role Management"
        subtitle="Manage system roles, employee access and role permissions."
      />

      {error && (
        <Alert variant="error">{error}</Alert>
      )}

      {success && (
        <Alert variant="success">{success}</Alert>
      )}

      {/* Create Role Section */}

      <div
        className="panel"
        style={{ marginBottom: '1.25rem' }}
      >
        {rolesQuery.isSuccess &&
        availableNames.length === 0 ? (
          <div className="panel-section">
            <h2 className="section-title">
              Create role
            </h2>

            <Alert variant="success">
              All supported roles have already been created.
            </Alert>
          </div>
        ) : (
          <form
            className="panel-section"
            onSubmit={onCreate}
          >
            <h2 className="section-title">
              Create role
            </h2>

            <div className="form-grid">
              <FormField
                label="Role name"
                htmlFor="roleName"
                required
              >
                <select
                  id="roleName"
                  className="select"
                  value={selectedName}
                  disabled={!rolesQuery.isSuccess}
                  onChange={event =>
                    setRoleName(event.target.value)
                  }
                >
                  {!selectedName && (
                    <option value="">
                      Select role
                    </option>
                  )}

                  {availableNames.map(name => (
                    <option key={name} value={name}>
                      {formatRoleName(name)}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <div
              className="inline-actions"
              style={{ marginTop: '1rem' }}
            >
              <Button
                type="submit"
                loading={createMutation.isPending}
                disabled={
                  !rolesQuery.isSuccess || !selectedName
                }
              >
                Create role
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Existing Roles Section */}

      <div
        className="panel"
        style={{ marginBottom: '1.25rem' }}
      >
        <div className="panel-section">
          <h2 className="section-title">
            Existing roles
          </h2>

          {rolesQuery.isLoading && <LoadingBlock />}

          {rolesQuery.isError && (
            <ErrorState
              title="Unable to load roles"
              description={getErrorMessage(
                rolesQuery.error
              )}
              onRetry={() => rolesQuery.refetch()}
            />
          )}

          {rolesQuery.isSuccess &&
            rolesQuery.data.length === 0 && (
              <EmptyState title="No roles found" />
            )}

          {rolesQuery.isSuccess &&
            rolesQuery.data.length > 0 && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Created</th>
                      <th>Updated</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {rolesQuery.data.map(role => (
                      <tr key={role.roleId}>
                        <td>
                          {formatRoleName(role.roleName)}
                        </td>

                        <td>
                          {formatDateTime(role.createdAt)}
                        </td>

                        <td>
                          {formatDateTime(role.updatedAt)}
                        </td>

                        <td>
                          <div className="inline-actions">
                            <Link
                              className="btn btn-ghost btn-sm"
                              to={`/roles/${role.roleId}`}
                            >
                              Permissions
                            </Link>

                            {role.roleName !==
                              'SUPER_ADMIN' &&
                              availableNames.length > 0 && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setRenameId(role.roleId)
                                    setRenameName(
                                      availableNames[0]
                                    )
                                  }}
                                >
                                  Rename
                                </Button>
                              )}

                            <Button
                              disabled={
                                role.roleName ===
                                  'SUPER_ADMIN' ||
                                deleteMutation.isPending
                              }
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                setPendingDeleteId(
                                  role.roleId
                                )
                              }
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </div>

      {/* Rename Role Section */}

      {renameId != null && (
        <div
          className="panel"
          style={{ marginBottom: '1.25rem' }}
        >
          <div className="panel-section stack">
            <h2 className="section-title">
              Rename role
            </h2>

            <Alert>
              Renaming changes the role name for all users
              who hold it. Review the affected users first.
            </Alert>

            <FormField
              label="New role name"
              htmlFor="renameName"
              required
            >
              <select
                id="renameName"
                className="select"
                value={renameName}
                onChange={event =>
                  setRenameName(event.target.value)
                }
              >
                {availableNames.map(name => (
                  <option key={name} value={name}>
                    {formatRoleName(name)}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="inline-actions">
              <Button
                loading={renameMutation.isPending}
                disabled={
                  !availableNames.includes(renameName)
                }
                onClick={() => renameMutation.mutate()}
              >
                Rename role
              </Button>

              <Button
                variant="secondary"
                onClick={() => setRenameId(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* User Role Assignment Section */}

      <UserRolesPanel />

      {/* Delete Confirmation */}

      <ConfirmDialog
        open={pendingDeleteId != null}
        title="Delete role"
        message="Delete this role permanently? This may fail if the role is still assigned."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDeleteId != null) {
            deleteMutation.mutate(pendingDeleteId)
          }
        }}
      />
    </div>
  )
}

function UserRolesPanel() {
  const { can } = useAuth()
  const [employeeId, setEmployeeId] = useState('')
  const allowed = can(Permissions.EMPLOYEE_VIEW) && can(Permissions.ROLE_MANAGE)
  const employees = useQuery({
    queryKey: ['employees'],
    queryFn: listEmployees,
    enabled: allowed,
  })
  const employee = useQuery({
    queryKey: ['employee-account', 'role-assignment', Number(employeeId)],
    queryFn: () => getEmployee(Number(employeeId)),
    enabled: allowed && Boolean(employeeId),
  })

  return (
    <div className="panel">
      <div className="panel-section stack">
        <h2 className="section-title">Manage employee access</h2>
        <p className="hint">Search by employee name or employee code. The linked account is resolved automatically.</p>
        {!allowed ? (
          <Alert>Employee viewing and role management permissions are required.</Alert>
        ) : (
          <>
            <FormField label="Employee" htmlFor="role-employee">
              <EmployeePicker id="role-employee" value={employeeId} onChange={setEmployeeId} query={employees} allowed={allowed} />
            </FormField>
            {employeeId && employee.isLoading && <LoadingBlock label="Loading linked account…" />}
            {employeeId && employee.isError && <ErrorState title="Unable to load employee" description={getErrorMessage(employee.error)} onRetry={() => employee.refetch()} />}
            {employeeId && employee.isSuccess && employee.data && (
              <div className="role-account-summary">
                <EmployeeAccountPanel key={employeeId} employee={employee.data} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
