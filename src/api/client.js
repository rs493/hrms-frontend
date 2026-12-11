import axios from 'axios'
import { ApiError } from '../types/api'

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
})

let csrfPromise = null
let sessionVersion = 0
let onAuthFailure = null
let onForbidden = null

export function setAuthFailureHandler(handler) { onAuthFailure = handler }
export function setForbiddenHandler(handler) { onForbidden = handler }
export function clearAuthClientState() {
  sessionVersion += 1
  csrfPromise = null
}

function isStateChangingMethod(method) {
  return !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(String(method ?? 'get').toUpperCase())
}

// Fetch a fresh token for each write (concurrent requests share the in-flight fetch).
// Never automatically repeat a write after a generic 403.
async function fetchCsrf() {
  if (!csrfPromise) {
    const pending = apiClient.get('/api/v1/auth/csrf').then(({ data }) => {
      if (!data?.token) throw new ApiError(0, 'CSRF token could not be loaded.')
      return { token: data.token, headerName: data.headerName || 'X-XSRF-TOKEN' }
    })
    csrfPromise = pending
    pending.finally(() => {
      if (csrfPromise === pending) csrfPromise = null
    }).catch(() => {})
  }
  return csrfPromise
}

export async function ensureCsrfToken() { return (await fetchCsrf()).token }

apiClient.interceptors.request.use(async (config) => {
  const version = sessionVersion
  config.__sessionVersion = version
  if (isStateChangingMethod(config.method)) {
    const { token, headerName } = await fetchCsrf()
    if (version !== sessionVersion) throw new ApiError(0, 'Session changed. Retry after signing in.')
    config.headers[headerName] = token
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => {
    if (response.config.__sessionVersion !== sessionVersion) {
      throw new ApiError(0, 'Response belongs to an earlier session.')
    }
    return response
  },
  (error) => {
    if (error instanceof ApiError) return Promise.reject(error)
    const status = error.response?.status ?? 0
    const payload = error.response?.data
    const url = String(error.config?.url ?? '')
    const bootstrap = ['/api/v1/auth/me', '/api/v1/auth/login', '/api/v1/auth/csrf', '/api/v1/auth/logout', '/api/v1/onboarding/activate'].includes(url)
    if (error.config?.__sessionVersion === sessionVersion && !bootstrap) {
      if (status === 401) onAuthFailure?.()
      if (status === 403) onForbidden?.()
    }
    const fallback = status === 403 ? 'Access denied or CSRF validation failed. Refresh and try again if appropriate.' : status === 401 ? 'Your session is not authenticated.' : error.message || 'Request failed.'
    return Promise.reject(new ApiError(status, typeof payload?.message === 'string' ? payload.message : fallback, Array.isArray(payload?.errors) ? payload.errors : []))
  },
)
