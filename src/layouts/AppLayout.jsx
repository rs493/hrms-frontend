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
