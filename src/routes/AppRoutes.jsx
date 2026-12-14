import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '../auth/ProtectedRoute'
import { canOnboardAnyRole, Permissions } from '../auth/permissions'
import { useAuth } from '../auth/AuthContext'
import { AppLayout } from '../layouts/AppLayout'
import { ActivatePage } from '../pages/ActivatePage'
import { DashboardPage } from '../pages/DashboardPage'
import { EmployeeCreatePage } from '../pages/employees/EmployeeCreatePage'
import { EmployeeDetailPage } from '../pages/employees/EmployeeDetailPage'
import { EmployeeEditPage } from '../pages/employees/EmployeeEditPage'
import { EmployeeListPage } from '../pages/employees/EmployeeListPage'
import { ForbiddenPage } from '../pages/ForbiddenPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { OnboardingPage } from '../pages/OnboardingPage'
import { OrganizationPage } from '../pages/OrganizationPage'
import { MyAttendancePage } from '../pages/MyAttendancePage'
import { EmployeeAttendancePage } from '../pages/EmployeeAttendancePage'
import { MyTimesheetsPage } from '../pages/MyTimesheetsPage'
import { TeamTimesheetsPage } from '../pages/TeamTimesheetsPage'
import { MyLeavePage } from '../pages/MyLeavePage'
import { TeamLeavePage } from '../pages/TeamLeavePage'
import { LeaveTypesPage } from '../pages/LeaveTypesPage'
import { SalaryManagementPage } from '../pages/SalaryManagementPage'
import { PayrollManagementPage } from '../pages/PayrollManagementPage'
import { MySalaryPage, MyPayrollPage } from '../pages/MyPayrollPages'
import { LeaveBalancesPage } from '../pages/LeaveBalancesPage'
import { HolidayManagementPage } from '../pages/HolidayManagementPage'
import { ShiftManagementPage } from '../pages/ShiftManagementPage'
import { PermissionsPage } from '../pages/PermissionsPage'
import { RoleDetailPage } from '../pages/roles/RoleDetailPage'
import { RolesPage } from '../pages/roles/RolesPage'
import { MyProfilePage, EditMyProfilePage, MyTeamPage, MyTeamMemberPage } from '../pages/employees/EmployeeSelfServicePages'

function OnboardingRoute() {
  const { user } = useAuth()
  if (!canOnboardAnyRole(user?.permissions)) {
    return <Navigate to="/forbidden" replace />
  }
  return <OnboardingPage />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/activate" element={<ActivatePage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route element={<ProtectedRoute permission={Permissions.PROFILE_VIEW_SELF} />}>
            <Route path="my-profile" element={<MyProfilePage />} />
          </Route>
          <Route element={<ProtectedRoute permission={Permissions.PROFILE_UPDATE_SELF} />}>
            <Route path="my-profile/edit" element={<EditMyProfilePage />} />
          </Route>
          <Route element={<ProtectedRoute permission={Permissions.TEAM_VIEW} />}>
            <Route path="my-team" element={<MyTeamPage />} />
            <Route path="my-team/:employeeId" element={<MyTeamMemberPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute permission={Permissions.EMPLOYEE_CREATE} />
            }
          >
            <Route path="employees/new" element={<EmployeeCreatePage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute allOf={[Permissions.EMPLOYEE_VIEW, Permissions.EMPLOYEE_UPDATE]} />
            }
          >
            <Route
              path="employees/:employeeId/edit"
              element={<EmployeeEditPage />}
            />
          </Route>

          <Route
            element={<ProtectedRoute permission={Permissions.EMPLOYEE_VIEW} />}
          >
            <Route path="employees" element={<EmployeeListPage />} />
            <Route
              path="employees/:employeeId"
              element={<EmployeeDetailPage />}
            />
          </Route>

          <Route path="onboarding" element={<OnboardingRoute />} />

          <Route element={<ProtectedRoute anyOf={[Permissions.ATTENDANCE_MARK, Permissions.ATTENDANCE_VIEW_SELF]} />}>
            <Route path="my-attendance" element={<MyAttendancePage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.ATTENDANCE_VIEW_ALL, Permissions.ATTENDANCE_VIEW_TEAM]} />}>
            <Route path="employee-attendance" element={<EmployeeAttendancePage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.TIMESHEET_SUBMIT, Permissions.TIMESHEET_VIEW_SELF]} />}>
            <Route path="my-timesheets" element={<MyTimesheetsPage />} />
          </Route>
          <Route element={<ProtectedRoute permission={Permissions.TIMESHEET_REVIEW_TEAM} />}>
            <Route path="team-timesheets" element={<TeamTimesheetsPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.LEAVE_APPLY, Permissions.LEAVE_VIEW_SELF, Permissions.LEAVE_CANCEL_SELF, Permissions.LEAVE_BALANCE_VIEW_SELF]} />}>
            <Route path="my-leave" element={<MyLeavePage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.LEAVE_REVIEW_TEAM]} />}>
            <Route path="team-leave" element={<TeamLeavePage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.LEAVE_TYPE_CREATE, Permissions.LEAVE_TYPE_UPDATE, Permissions.LEAVE_TYPE_VIEW, Permissions.LEAVE_TYPE_VIEW_ALL]} />}>
            <Route path="leave-types" element={<LeaveTypesPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.LEAVE_BALANCE_CREATE, Permissions.LEAVE_BALANCE_UPDATE, Permissions.LEAVE_BALANCE_VIEW_ALL]} />}>
            <Route path="leave-balances" element={<LeaveBalancesPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.SALARY_MANAGE, Permissions.SALARY_VIEW_ALL]} />}>
            <Route path="salary-structures" element={<SalaryManagementPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.PAYROLL_GENERATE, Permissions.PAYROLL_VIEW_ALL]} />}>
            <Route path="payroll" element={<PayrollManagementPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.SALARY_VIEW_SELF]} />}>
            <Route path="my-salary" element={<MySalaryPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.PAYROLL_VIEW_SELF]} />}>
            <Route path="my-payroll" element={<MyPayrollPage />} />
          </Route>
          <Route element={<ProtectedRoute anyOf={[Permissions.HOLIDAY_VIEW, Permissions.HOLIDAY_CREATE, Permissions.HOLIDAY_UPDATE, Permissions.HOLIDAY_DELETE]} />}>
            <Route path="holidays" element={<HolidayManagementPage />} />
          </Route>

          <Route element={<ProtectedRoute anyOf={[Permissions.SHIFT_VIEW, Permissions.SHIFT_CREATE]} />}>
            <Route path="shifts" element={<ShiftManagementPage />} />
          </Route>

          <Route
            element={
              <ProtectedRoute
                anyOf={[
                  Permissions.DEPARTMENT_VIEW,
                  Permissions.DEPARTMENT_CREATE,
                  Permissions.DESIGNATION_VIEW,
                  Permissions.DESIGNATION_CREATE,
                  Permissions.LOCATION_VIEW,
                  Permissions.LOCATION_CREATE,
                ]}
              />
            }
          >
            <Route path="organization" element={<OrganizationPage />} />
          </Route>

          <Route
            element={<ProtectedRoute permission={Permissions.ROLE_MANAGE} />}
          >
            <Route path="roles" element={<RolesPage />} />
            <Route path="roles/:roleId" element={<RoleDetailPage />} />
            <Route path="permissions" element={<PermissionsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
