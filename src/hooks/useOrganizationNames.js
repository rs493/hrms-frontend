import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthContext'
import { listDepartments, listDesignations, listOfficeLocations } from '../api/organizationApi'
import { Permissions } from '../types/permission'

export function useOrganizationNames() {
  const { can } = useAuth()
  const departments = useQuery({ queryKey: ['departments'], queryFn: listDepartments, enabled: can(Permissions.DEPARTMENT_VIEW) })
  const designations = useQuery({ queryKey: ['designations'], queryFn: listDesignations, enabled: can(Permissions.DESIGNATION_VIEW) })
  const locations = useQuery({ queryKey: ['office-locations'], queryFn: listOfficeLocations, enabled: can(Permissions.LOCATION_VIEW) })
  const label = (query, id, idKey, nameKey) => id == null ? 'Not assigned' : query.data?.find(item => item[idKey] === id)?.[nameKey] ?? `#${id}`
  return {
    department: id => label(departments, id, 'departmentId', 'departmentName'),
    designation: id => label(designations, id, 'designationId', 'designationName'),
    location: id => label(locations, id, 'locationId', 'locationName'),
  }
}
