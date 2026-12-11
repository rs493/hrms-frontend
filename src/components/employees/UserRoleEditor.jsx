import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getUserRoles, listRoles, updateUserRoles } from '../../api/roleApi'
import { useAuth } from '../../auth/AuthContext'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { ErrorState, LoadingBlock } from '../ui/StateBlock'
import { getErrorMessage } from '../../utils/errors'
import { formatRoleName } from '../../utils/format'

export function UserRoleEditor({ userId }) {
  const queryClient = useQueryClient()
  const { refreshSession } = useAuth()
  const [draft, setDraft] = useState(null)
  const [message, setMessage] = useState(null)
  const assigned = useQuery({ queryKey: ['user-roles', userId], queryFn: () => getUserRoles(userId) })
  const catalog = useQuery({ queryKey: ['roles'], queryFn: listRoles })
  const selected = draft ?? assigned.data ?? []
  const protectedUser = assigned.data?.includes('SUPER_ADMIN')
  const mutation = useMutation({
    mutationFn: () => updateUserRoles(userId, { roles: selected }),
    onSuccess: async () => {
      setDraft(null)
      setMessage('User roles updated.')
      await queryClient.invalidateQueries({ queryKey: ['user-roles', userId] })
      await queryClient.invalidateQueries({ queryKey: ['manager-options'] })
      await queryClient.invalidateQueries({ queryKey: ['employees'] })
      await refreshSession()
    },
  })
  if (assigned.isLoading || catalog.isLoading) return <LoadingBlock label="Loading user roles…" />
  if (assigned.isError || catalog.isError) return <ErrorState title="Unable to load user roles" description={getErrorMessage(assigned.error || catalog.error)} onRetry={() => { assigned.refetch(); catalog.refetch() }} />
  return <div className="stack">
    {protectedUser && <Alert>SUPER_ADMIN role assignments are protected.</Alert>}
    {mutation.isError && <Alert variant="error">{getErrorMessage(mutation.error)}</Alert>}
    {message && <Alert variant="success">{message}</Alert>}
    <div className="chip-list">
      {(catalog.data ?? []).filter(role => role.roleName !== 'SUPER_ADMIN' || protectedUser).map(({ roleName }) => <label key={roleName} className="badge badge-neutral">
        <input type="checkbox" checked={selected.includes(roleName)} disabled={protectedUser || mutation.isPending || roleName === 'SUPER_ADMIN'} onChange={() => {
          setMessage(null)
          setDraft(selected.includes(roleName) ? selected.filter(item => item !== roleName) : [...selected, roleName])
        }} /> {' '}{formatRoleName(roleName)}
      </label>)}
    </div>
    {!protectedUser && <div className="inline-actions">
      <Button type="button" loading={mutation.isPending} disabled={draft === null || !assigned.isSuccess || !catalog.isSuccess} onClick={() => mutation.mutate()}>Save roles</Button>
      <Button type="button" variant="secondary" disabled={draft === null || mutation.isPending} onClick={() => setDraft(null)}>Reset</Button>
    </div>}
  </div>
}
