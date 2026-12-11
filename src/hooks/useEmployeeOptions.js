import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { listManagerOptions } from '../api/employeeApi'
import { listDepartments, listDesignations, listOfficeLocations } from '../api/organizationApi'
import { Permissions } from '../types/permission'
import { canOnboardAnyRole } from '../auth/permissions'

export function useEmployeeOptions() {
  const { can, user } = useAuth()
  const canManagers = can(Permissions.EMPLOYEE_VIEW) || can(Permissions.EMPLOYEE_UPDATE) || canOnboardAnyRole(user?.permissions)
  const managersQuery = useQuery({ queryKey: ['manager-options'], queryFn: listManagerOptions, enabled: canManagers })
  const departmentsQuery = useQuery({ queryKey: ['departments'], queryFn: listDepartments, enabled: can(Permissions.DEPARTMENT_VIEW) })
  const designationsQuery = useQuery({ queryKey: ['designations'], queryFn: listDesignations, enabled: can(Permissions.DESIGNATION_VIEW) })
  const officeLocationsQuery = useQuery({ queryKey: ['office-locations'], queryFn: listOfficeLocations, enabled: can(Permissions.LOCATION_VIEW) })
  return { managersQuery, departmentsQuery, designationsQuery, officeLocationsQuery }
}
