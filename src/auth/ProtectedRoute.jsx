import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { ErrorState, LoadingBlock } from '../components/ui/StateBlock'

export function ProtectedRoute({ permission, anyOf, allOf }) {
  const { isAuthenticated, can, bootstrapping, sessionError, refreshSession, accessVersion } = useAuth()
  const location = useLocation()

  if (bootstrapping) {
    return <LoadingBlock label="Checking session…" />
  }

  if (sessionError) {
    return <ErrorState title="Unable to verify session" description={sessionError} onRetry={refreshSession} />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (permission && !can(permission)) {
    return <Navigate to="/forbidden" replace />
  }

  if (allOf && !allOf.every((item) => can(item))) {
    return <Navigate to="/forbidden" replace />
  }

  if (anyOf && !anyOf.some((item) => can(item))) {
    return <Navigate to="/forbidden" replace />
  }

  return <Outlet key={accessVersion} />
}
