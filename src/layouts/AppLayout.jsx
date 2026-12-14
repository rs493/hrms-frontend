import { useMemo, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { canOnboardAnyRole } from '../auth/permissions'
import { Permissions } from '../types/permission'
import { formatRoleName } from '../utils/format'
import { Alert } from '../components/ui/Alert'
import { getErrorMessage } from '../utils/errors'
import { Button } from '../components/ui/Button'

export function AppLayout() {
  const { user, logout, can, loggingOut } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoutError, setLogoutError] = useState(null)
  const onLogout = async () => {
    setLogoutError(null)
    try { await logout() } catch (error) { setLogoutError(getErrorMessage(error, "Logout failed. Please try again.")) }
  }

  const items = useMemo(
    () => [
      { to: '/', label: 'Dashboard', visible: true },
      { to: '/my-profile', label: 'My Profile', visible: !user?.roles.includes('SUPER_ADMIN') && can(Permissions.PROFILE_VIEW_SELF) },
      { to: '/my-profile/edit', label: 'Edit My Profile', visible: !user?.roles.includes('SUPER_ADMIN') && !can(Permissions.PROFILE_VIEW_SELF) && can(Permissions.PROFILE_UPDATE_SELF) },
      { to: '/my-team', label: 'My Team', visible: !user?.roles.includes('SUPER_ADMIN') && can(Permissions.TEAM_VIEW) },
      {
        to: '/employees',
        label: 'Employees',
        visible: can(Permissions.EMPLOYEE_VIEW),
      },
      {
        to: '/onboarding',
        label: 'Onboarding',
        visible: canOnboardAnyRole(user?.permissions),
      },
      {
        to: '/organization',
        label: 'Organization',
        visible:
          can(Permissions.DEPARTMENT_VIEW) || can(Permissions.DEPARTMENT_CREATE) ||
          can(Permissions.DESIGNATION_VIEW) || can(Permissions.DESIGNATION_CREATE) ||
          can(Permissions.LOCATION_VIEW) || can(Permissions.LOCATION_CREATE),
      },
      { to: '/shifts', label: 'Shifts', visible: can(Permissions.SHIFT_VIEW) || can(Permissions.SHIFT_CREATE) },
      { to: '/my-attendance', label: 'My Attendance', visible: can(Permissions.ATTENDANCE_MARK) || can(Permissions.ATTENDANCE_VIEW_SELF) },
      { to: '/employee-attendance', label: can(Permissions.ATTENDANCE_VIEW_ALL) ? 'Employee Attendance' : 'Team Attendance', visible: can(Permissions.ATTENDANCE_VIEW_ALL) || can(Permissions.ATTENDANCE_VIEW_TEAM) },
      { to: '/my-timesheets', label: 'My Timesheets', visible: can(Permissions.TIMESHEET_SUBMIT) || can(Permissions.TIMESHEET_VIEW_SELF) },
      { to: '/team-timesheets', label: 'Team Timesheets', visible: can(Permissions.TIMESHEET_REVIEW_TEAM) },
      { to: '/my-leave', label: 'My Leave', visible: can(Permissions.LEAVE_APPLY) || can(Permissions.LEAVE_VIEW_SELF) || can(Permissions.LEAVE_CANCEL_SELF) || can(Permissions.LEAVE_BALANCE_VIEW_SELF) },
      { to: '/team-leave', label: 'Team Leave', visible: can(Permissions.LEAVE_REVIEW_TEAM) },
      { to: '/leave-types', label: 'Leave Types', visible: can(Permissions.LEAVE_TYPE_CREATE) || can(Permissions.LEAVE_TYPE_UPDATE) || can(Permissions.LEAVE_TYPE_VIEW) || can(Permissions.LEAVE_TYPE_VIEW_ALL) },
      { to: '/salary-structures', label: 'Salary Structures', visible: can(Permissions.SALARY_MANAGE) || can(Permissions.SALARY_VIEW_ALL) },
      { to: '/payroll', label: 'Monthly Payroll', visible: can(Permissions.PAYROLL_GENERATE) || can(Permissions.PAYROLL_VIEW_ALL) },
      { to: '/my-salary', label: 'My Salary', visible: !user?.roles.includes('SUPER_ADMIN') && can(Permissions.SALARY_VIEW_SELF) },
      { to: '/my-payroll', label: 'My Payroll', visible: !user?.roles.includes('SUPER_ADMIN') && can(Permissions.PAYROLL_VIEW_SELF) },
      { to: '/leave-balances', label: 'Leave Balances', visible: can(Permissions.LEAVE_BALANCE_CREATE) || can(Permissions.LEAVE_BALANCE_UPDATE) || can(Permissions.LEAVE_BALANCE_VIEW_ALL) },
      { to: '/holidays', label: 'Holidays', visible: can(Permissions.HOLIDAY_VIEW) || can(Permissions.HOLIDAY_CREATE) || can(Permissions.HOLIDAY_UPDATE) || can(Permissions.HOLIDAY_DELETE) },
      {
        to: '/roles',
        label: 'Roles',
        visible: can(Permissions.ROLE_MANAGE),
      },
      {
        to: '/permissions',
        label: 'Permissions',
        visible: can(Permissions.ROLE_MANAGE),
      },
    ],
    [can, user?.permissions, user?.roles],
  )

  const closeSidebar = () => setSidebarOpen(false)

  return (
    <div className="app-shell">
      <header className="app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation"
            onClick={() => setSidebarOpen((open) => !open)}
          >
            Menu
          </button>
          <div className="brand">
            <span className="brand-mark">HRMS</span>
            <span className="brand-sub">Workforce administration</span>
          </div>
        </div>
        <div className="user-chip">
          <div className="details">
            <div className="email">{user?.email}</div>
            <div className="roles">
              {user?.roles.map(formatRoleName).join(', ')}
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={onLogout} loading={loggingOut}>
            Logout
          </Button>
        </div>
      </header>

      <aside
        className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}
        aria-label="Main navigation" inert={loggingOut || undefined}
      >
        <div className="nav-section-label">Modules</div>
        <nav>
          {items
            .filter((item) => item.visible)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `nav-link${isActive ? ' active' : ''}`
                }
                onClick={closeSidebar}
              >
                {item.label}
              </NavLink>
            ))}
        </nav>
      </aside>

      <main className="app-main" inert={loggingOut || undefined}>
        <div className="page">
          {logoutError ? <Alert variant="error">{logoutError} Your logout was not confirmed by the server.</Alert> : null}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
