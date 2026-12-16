import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getRolePermissions,
  listPermissions,
  updateRolePermissions,
} from '../../api/permissionApi'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { ErrorState, LoadingBlock } from '../../components/ui/StateBlock'
import { useAuth } from '../../auth/AuthContext'
import { getErrorMessage } from '../../utils/errors'

export function RolePermissionsEditor({ role }) {
  const queryClient = useQueryClient()
  const { refreshSession } = useAuth()
  const protectedRole = role.roleName === "SUPER_ADMIN"
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [draftIds, setDraftIds] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const rolePermissionsQuery = useQuery({
    queryKey: ['roles', role.roleId, 'permissions'],
    queryFn: () => getRolePermissions(role.roleId),
  })

  const allPermissionsQuery = useQuery({
    queryKey: ['permissions'],
    queryFn: listPermissions,
  })

  const selectedIds =
    draftIds ??
    rolePermissionsQuery.data?.map((permission) => permission.permissionId) ??
    []

  const filtered = (allPermissionsQuery.data ?? []).filter(permission => {
    const checked = selectedIds.includes(permission.permissionId)
    return permission.permissionCode.toLowerCase().replaceAll('_',' ').includes(search.trim().toLowerCase().replaceAll('_',' ')) && (filter === 'all' || (filter === 'assigned' ? checked : !checked))
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      updateRolePermissions(role.roleId, { permissionIds: selectedIds }),
    onSuccess: async () => {
      setSuccess('Role permissions updated.')
      setError(null)
      setDraftIds(null)
      await queryClient.invalidateQueries({
        queryKey: ['roles', role.roleId, 'permissions'],
      })
      await refreshSession()
    },
    onError: (err) => {
      setSuccess(null)
      setError(getErrorMessage(err))
    },
  })

  if (rolePermissionsQuery.isLoading || allPermissionsQuery.isLoading) {
    return <LoadingBlock label="Loading role permissions…" />
  }

  if (rolePermissionsQuery.isError || allPermissionsQuery.isError) {
    return (
      <ErrorState
        title="Unable to load role permissions"
        description={getErrorMessage(rolePermissionsQuery.error || allPermissionsQuery.error)}
        onRetry={() => { rolePermissionsQuery.refetch(); allPermissionsQuery.refetch() }}
      />
    )
  }

  return (
    <>
      {error ? <Alert variant="error">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}

      <div className="panel">
        <div className="panel-section">
          <h2 className="section-title">Assigned permissions</h2>
          <p className="hint" style={{ marginBottom: '1rem' }}>
            {protectedRole ? "SUPER_ADMIN permissions are managed by the system." : "Saving replaces the complete permission set for this role."}
          </p>
          <div className="toolbar">
            <input className="input" style={{maxWidth:320}} value={search} onChange={event => setSearch(event.target.value)} placeholder="Search permissions…" aria-label="Search permissions"/>
            <select className="select" style={{maxWidth:200}} value={filter} onChange={event => setFilter(event.target.value)} aria-label="Filter permissions"><option value="all">All permissions</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option></select>
            <span className="hint">{selectedIds.length} selected in total</span>
          </div>
          {filtered.length === 0 ? <p className="hint">No matching permissions.</p> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Grant access</th><th>Permission</th><th>Code</th></tr></thead><tbody>
            {filtered.map(permission => {
              const checked = selectedIds.includes(permission.permissionId)
              return <tr key={permission.permissionId}><td><input type="checkbox" aria-label={`Grant ${permission.permissionCode}`} checked={checked} disabled={protectedRole || saveMutation.isPending} onChange={() => { setSuccess(null); setDraftIds(checked ? selectedIds.filter(id => id !== permission.permissionId) : [...selectedIds, permission.permissionId]) }}/></td><td>{permission.permissionCode.toLowerCase().replaceAll('_',' ').replace(/\b\w/g, c => c.toUpperCase())}</td><td><span className="hint">{permission.permissionCode}</span></td></tr>
            })}
          </tbody></table></div>}
          <div className="inline-actions" style={{marginTop:'1rem'}}>
          <Button
            type="button"
            loading={saveMutation.isPending}
            disabled={protectedRole || draftIds === null || !rolePermissionsQuery.isSuccess || !allPermissionsQuery.isSuccess}
            onClick={() => saveMutation.mutate()}
          >
            Save permissions
          </Button>
          {!protectedRole && <Button type="button" variant="secondary" disabled={draftIds === null || saveMutation.isPending} onClick={() => setDraftIds(null)}>Reset changes</Button>}
          </div>
        </div>
      </div>
    </>
  )
}
