import { useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { Permissions } from '../../types/permission'
import { Button } from '../ui/Button'
import { UserStatusBadge } from '../ui/StatusBadge'
import { UserRoleEditor } from './UserRoleEditor'
import { formatRoleName } from '../../utils/format'

export function EmployeeAccountPanel({ employee }) {
  const { can } = useAuth()
  const [editingRoles, setEditingRoles] = useState(false)

  const canManageRoles = can(Permissions.ROLE_MANAGE)

  if (!canManageRoles) {
    return null
  }

  if (employee.userId == null) {
    return (
      <p className="hint">
        No linked user account.
      </p>
    )
  }

  const roles = employee.roles ?? []
  const isSuperAdmin = roles.includes('SUPER_ADMIN')

  return (
    <div className="stack">
      <dl className="meta-list">
        <dt>User ID</dt>
        <dd>{employee.userId}</dd>

        <dt>Email</dt>
        <dd>{employee.email ?? '—'}</dd>

        <dt>Account status</dt>
        <dd>
          {employee.userStatus ? (
            <UserStatusBadge status={employee.userStatus} />
          ) : (
            '—'
          )}
        </dd>

        <dt>Assigned roles</dt>
        <dd>
          {roles.length > 0 ? (
            <div className="chip-list">
              {roles.map(role => (
                <span
                  key={role}
                  className="badge badge-neutral"
                >
                  {formatRoleName(role)}
                </span>
              ))}
            </div>
          ) : (
            <span className="hint">
              No roles assigned.
            </span>
          )}
        </dd>
      </dl>

      {canManageRoles && !isSuperAdmin && (
        <div className="inline-actions">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setEditingRoles(value => !value)}
          >
            {editingRoles
              ? 'Close role editor'
              : 'Manage roles'}
          </Button>
        </div>
      )}

      {editingRoles && canManageRoles && !isSuperAdmin && (
        <UserRoleEditor
          key={employee.userId}
          userId={employee.userId}
        />
      )}

      {isSuperAdmin && (
        <p className="hint">
          SUPER_ADMIN role assignments are protected.
        </p>
      )}
    </div>
  )
}