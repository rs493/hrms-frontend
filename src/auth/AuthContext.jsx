import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { getCurrentUser, login as loginRequest, logout as logoutRequest } from '../api/authApi'
import { clearAuthClientState, setAuthFailureHandler, setForbiddenHandler } from '../api/client'
import { hasPermission, hasRole } from './permissions'

const AuthContext = createContext(null)
function toAuthUser(response) {
  if (!response?.userId) throw new Error('Unable to load user profile.')
  return {
    userId: response.userId,
    email: response.email,
    roles: [...new Set(response.roles ?? [])].sort(),
    permissions: [...new Set(response.permissions ?? [])].sort(),
    expiresAt: response.expiresAt ?? null,
  }
}
function accessKey(user) {
  return JSON.stringify([user?.userId, user?.roles, user?.permissions])
}

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [bootstrapping, setBootstrapping] = useState(true)
  const [sessionError, setSessionError] = useState(null)
  const [accessVersion, setAccessVersion] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const userRef = useRef(null)
  const generation = useRef(0)
  const busy = useRef(false)
  const refreshRef = useRef(null)

  const resetCache = useCallback(() => {
    clearAuthClientState()
    queryClient.clear()
    setAccessVersion(value => value + 1)
  }, [queryClient])

  const acceptUser = useCallback((next) => {
    if (accessKey(userRef.current) !== accessKey(next)) resetCache()
    userRef.current = next
    setUser(next)
  }, [resetCache])

  const clearSession = useCallback(() => {
    generation.current += 1
    refreshRef.current = null
    resetCache()
    userRef.current = null
    setUser(null)
    setSessionError(null)
  }, [resetCache])

  const refreshSession = useCallback(async () => {
    if (busy.current) return
    if (refreshRef.current) return refreshRef.current
    const version = generation.current
    const pending = (async () => {
      try {
        const next = toAuthUser(await getCurrentUser())
        if (version === generation.current) {
          acceptUser(next)
          setSessionError(null)
        }
      } catch (error) {
        if (version !== generation.current) return
        // /auth/me has no operation-specific permission requirement.
        // Original Spring Security config may return 403 for anonymous requests.
        if (error.status === 401 || error.status === 403) {
          clearSession()
        } else {
          setSessionError(error.message || 'Unable to verify the session.')
        }
      }
    })()
    refreshRef.current = pending
    try { await pending } finally {
      if (refreshRef.current === pending) refreshRef.current = null
    }
  }, [acceptUser, clearSession])

  useEffect(() => {
    setAuthFailureHandler(() => {
      if (busy.current) return
      clearSession()
      navigate('/login', { replace: true })
    })
    setForbiddenHandler(() => { if (userRef.current) void refreshSession() })
    return () => { setAuthFailureHandler(null); setForbiddenHandler(null) }
  }, [clearSession, navigate, refreshSession])

  useEffect(() => {
    let active = true
    refreshSession().finally(() => { if (active) setBootstrapping(false) })
    return () => { active = false }
  }, [refreshSession])

  useEffect(() => {
    if (!user?.userId) return
    const refresh = () => { void refreshSession() }
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer) }
  }, [user?.userId, refreshSession])

  const login = useCallback(async (request) => {
    if (busy.current) throw new Error('Another session operation is running.')
    busy.current = true
    clearSession()
    let loginCompleted = false
    try {
      await loginRequest(request)
      loginCompleted = true
      clearAuthClientState()
      acceptUser(toAuthUser(await getCurrentUser()))
    } catch (error) {
      clearSession()
      if (loginCompleted || !error.status) setSessionError("Sign-in could not be verified. Retry the session check.")
      throw error
    } finally { busy.current = false }
  }, [acceptUser, clearSession])

  const logout = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    generation.current += 1
    refreshRef.current = null
    setLoggingOut(true)
    try {
      await logoutRequest()
      clearSession()
      navigate('/login', { replace: true })
    } finally {
      busy.current = false
      setLoggingOut(false)
    }
  }, [clearSession, navigate])

  const value = useMemo(() => ({
    user, bootstrapping, sessionError, accessVersion, loggingOut,
    isAuthenticated: Boolean(user), login, logout, refreshSession,
    can: permission => hasPermission(user?.permissions, permission),
    isRole: role => hasRole(user?.roles, role),
  }), [user, bootstrapping, sessionError, accessVersion, loggingOut, login, logout, refreshSession])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
