import { myTeamPage } from '../../api/paginationApi'
import { usePaginatedQuery } from '../../hooks/usePaginatedQuery'
import { PaginationControls } from '../../components/ui/PaginationControls'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyProfile, updateMyProfile, getMyTeamMember } from '../../api/employeeApi'
import { useAuth } from '../../auth/AuthContext'
import { Permissions } from '../../types/permission'
import { useOrganizationNames } from '../../hooks/useOrganizationNames'
import { AssignedShift } from '../../components/shifts/AssignedShift'
import { PageHeader } from '../../components/ui/PageHeader'
import { Button } from '../../components/ui/Button'
import { Alert } from '../../components/ui/Alert'
import { FormField } from '../../components/ui/FormField'
import { EmptyState, ErrorState, LoadingBlock } from '../../components/ui/StateBlock'
import { EmployeeStatusBadge } from '../../components/ui/StatusBadge'
import { fullName, formatDate, formatEmploymentType } from '../../utils/format'
import { getErrorMessage } from '../../utils/errors'

function EmployeeInformation({ employee }) {
  const names = useOrganizationNames()
  return <div className="panel"><div className="panel-section">
    <dl className="meta-list">
      <dt>Employee code</dt><dd>{employee.employeeCode}</dd>
      <dt>Name</dt><dd>{fullName(employee.firstName, employee.lastName)}</dd>
      <dt>Phone</dt><dd>{employee.phone}</dd>
      <dt>Status</dt><dd><EmployeeStatusBadge status={employee.status} /></dd>
      <dt>Department</dt><dd>{names.department(employee.departmentId)}</dd>
      <dt>Designation</dt><dd>{names.designation(employee.designationId)}</dd>
      <dt>Office location</dt><dd>{names.location(employee.locationId)}</dd>
      <dt>Employment type</dt><dd>{formatEmploymentType(employee.employmentType)}</dd>
      <dt>Joining date</dt><dd>{formatDate(employee.joiningDate)}</dd>
      <dt>Reporting manager</dt><dd>{employee.managerId == null ? 'Not assigned' : `#${employee.managerId}`}</dd>
    </dl>
  </div></div>
}

export function MyProfilePage() {
  const { can, user } = useAuth()
  const profile = useQuery({ queryKey: ['my-profile', user.userId], queryFn: getMyProfile })
  return <div>
    <PageHeader title="My Profile" subtitle="Your employee information." actions={can(Permissions.PROFILE_UPDATE_SELF) && <Link className="btn btn-secondary" to="/my-profile/edit">Edit phone</Link>} />
    {profile.isLoading ? <LoadingBlock /> : profile.isError ? <ErrorState title="Unable to load profile" description={getErrorMessage(profile.error)} onRetry={() => profile.refetch()} /> : profile.data && <><EmployeeInformation employee={profile.data} /><AssignedShift self shiftId={profile.data.shiftId} /></>}
  </div>
}

export function EditMyProfilePage() {
  const { can, user } = useAuth()
  const canRead = can(Permissions.PROFILE_VIEW_SELF)
  const profile = useQuery({ queryKey: ['my-profile', user.userId], queryFn: getMyProfile, enabled: canRead })
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const queryClient = useQueryClient()
  const phone = draft ?? (canRead ? profile.data?.phone ?? '' : '')
  const mutation = useMutation({
    mutationFn: () => updateMyProfile(phone.trim()),
    onSuccess: async (employee) => {
      setDraft(employee.phone)
      setSuccess(true)
      if (canRead) queryClient.setQueryData(['my-profile', user.userId], employee)
      await queryClient.invalidateQueries({ queryKey: ['employees'] })
      await queryClient.invalidateQueries({ queryKey: ['my-team'] })
    },
    onError: err => setError(getErrorMessage(err)),
  })
  const submit = event => {
    event.preventDefault()
    setError(null); setSuccess(false)
    if (!phone.trim() || phone.trim().length > 20) { setError('Phone is required and must be at most 20 characters.'); return }
    mutation.mutate()
  }
  return <div>
    <PageHeader title="Edit My Profile" subtitle="Only your phone number can be changed here." actions={<Link className="btn btn-secondary" to={canRead ? '/my-profile' : '/'}>Back</Link>} />
    {error && <Alert variant="error">{error}</Alert>}
    {success && <Alert variant="success">Phone number updated.</Alert>}
    {canRead && profile.isError && <Alert variant="error">{getErrorMessage(profile.error)}</Alert>}
    <form className="panel" onSubmit={submit}>
      <div className="panel-section stack">
        <FormField label="Phone" htmlFor="selfPhone" required><input id="selfPhone" type="tel" className="input" maxLength={20} value={phone} required disabled={mutation.isPending || (canRead && profile.isLoading)} onChange={event => { setDraft(event.target.value); setSuccess(false) }} /></FormField>
        <Button type="submit" loading={mutation.isPending} disabled={canRead && profile.isLoading}>Save phone</Button>
      </div>
    </form>
  </div>
}

export function MyTeamPage() {
  const { user } = useAuth()
  const team = usePaginatedQuery({ queryKey: ['my-team', user.userId], queryFn: ({ page, size, signal }) => myTeamPage({ page, size }, signal) })
  return <div>
    <PageHeader title="My Team" subtitle="Employees reporting directly to you." actions={<Button variant="secondary" onClick={() => team.refetch()}>Refresh</Button>} />
    <div className="panel">
      {team.isLoading ? <LoadingBlock /> : team.isError ? <ErrorState title="Unable to load your team" description={getErrorMessage(team.error)} onRetry={() => team.refetch()} /> : !team.data?.length ? <EmptyState title="No direct reports" /> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee code</th><th>Name</th><th>Status</th><th>Action</th></tr></thead><tbody>{team.data.map(employee => <tr key={employee.employeeId}><td>{employee.employeeCode}</td><td>{fullName(employee.firstName, employee.lastName)}</td><td><EmployeeStatusBadge status={employee.status} /></td><td><Link to={`/my-team/${employee.employeeId}`} className="btn btn-ghost btn-sm">View profile</Link></td></tr>)}</tbody></table></div>}
      <PaginationControls query={team} />
    </div>
  </div>
}

export function MyTeamMemberPage() {
  const { employeeId } = useParams()
  const { user } = useAuth()
  const id = Number(employeeId)
  const valid = Number.isInteger(id) && id > 0
  const member = useQuery({ queryKey: ['my-team', user.userId, id], queryFn: () => getMyTeamMember(id), enabled: valid })
  return <div>
    <PageHeader title="Team member" actions={<Link className="btn btn-secondary" to="/my-team">Back to team</Link>} />
    {!valid ? <ErrorState title="Invalid employee ID" /> : member.isLoading ? <LoadingBlock /> : member.isError ? <ErrorState title="Unable to load team member" description={getErrorMessage(member.error)} onRetry={() => member.refetch()} /> : member.data && <><EmployeeInformation employee={member.data} /><AssignedShift shiftId={member.data.shiftId} /></>}
  </div>
}
