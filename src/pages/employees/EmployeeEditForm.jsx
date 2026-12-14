import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateEmployee } from '../../api/employeeApi'
import { useEmployeeOptions } from '../../hooks/useEmployeeOptions'
import { Permissions } from '../../types/permission'
import {
  EmployeeFormFields,
  employeeToFormValues,
} from '../../components/employees/EmployeeFormFields'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import {
  toEmployeeRequest,
  validateEmployeeForm,
} from '../../hooks/useEmployeeFormSubmit'
import { getErrorMessage } from '../../utils/errors'

import { useAuth } from '../../auth/AuthContext'

export function EmployeeEditForm({ employee }) {
  const { can } = useAuth()
  const id = employee.employeeId
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [values, setValues] = useState(() => employeeToFormValues(employee))
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState(null)

  const { managersQuery, departmentsQuery, designationsQuery, officeLocationsQuery } = useEmployeeOptions()

  const mutation = useMutation({
    mutationFn: (request) => updateEmployee(id, request),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['employees'] })
      await queryClient.invalidateQueries({ queryKey: ['manager-options'] })
      await queryClient.invalidateQueries({ queryKey: ['my-profile'] })
      await queryClient.invalidateQueries({ queryKey: ['my-shift'] })
      await queryClient.invalidateQueries({ queryKey: ['my-team'] })
      navigate(`/employees/${updated.employeeId}`)
    },
    onError: (err) => setError(getErrorMessage(err)),
  })

  const onSubmit = (event) => {
    event.preventDefault()
    const errors = validateEmployeeForm(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }
    setError(null)
    try {
      mutation.mutate(toEmployeeRequest(values))
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const managers = (managersQuery.data ?? []).filter(
    (item) => item.employeeId !== id,
  )

  return (
    <div>
      <PageHeader
        title="Edit employee"
        subtitle={`Updating ${employee.employeeCode}`}
        actions={
          <Link className="btn btn-secondary" to={`/employees/${id}`}>
            Cancel
          </Link>
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}

      <form className="panel" onSubmit={onSubmit} noValidate>
        <EmployeeFormFields
          values={values}
          onChange={setValues}
          managers={managers}
          departments={departmentsQuery.data ?? []}
          designations={designationsQuery.data ?? []}
          officeLocations={officeLocationsQuery.data ?? []}
          departmentsLoading={departmentsQuery.isLoading}
          departmentsDisabled={!can(Permissions.DEPARTMENT_VIEW) || departmentsQuery.isError}
          designationsDisabled={!can(Permissions.DESIGNATION_VIEW) || designationsQuery.isError}
          officeLocationsDisabled={!can(Permissions.LOCATION_VIEW) || officeLocationsQuery.isError}
          managersDisabled={managersQuery.isLoading || managersQuery.isError}
          managersError={managersQuery.isError ? getErrorMessage(managersQuery.error) : null}
          designationsLoading={designationsQuery.isLoading}
          officeLocationsLoading={officeLocationsQuery.isLoading}
          departmentsError={
            departmentsQuery.isError
              ? getErrorMessage(
                  departmentsQuery.error,
                  'Could not load departments.',
                )
              : null
          }
          designationsError={
            designationsQuery.isError
              ? getErrorMessage(
                  designationsQuery.error,
                  'Could not load designations.',
                )
              : null
          }
          officeLocationsError={
            officeLocationsQuery.isError
              ? getErrorMessage(
                  officeLocationsQuery.error,
                  'Could not load office locations.',
                )
              : null
          }
          fieldErrors={fieldErrors}
          disabled={mutation.isPending}
        />
        <div className="panel-section">
          <div className="inline-actions">
            <Button type="submit" loading={mutation.isPending}>
              Save changes
            </Button>
            <Link className="btn btn-secondary" to={`/employees/${id}`}>
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  )
}
