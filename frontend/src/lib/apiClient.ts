import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { RefreshResponse } from '@/types/api'
import { tokenStorage } from './tokenStorage'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5001/api'

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach the current access token to every outgoing request.
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Callback invoked when the session can no longer be refreshed, so the app
// can clear auth state and route to /login. Wired up by the AuthProvider.
let onSessionExpired: (() => void) | null = null

export function setOnSessionExpired(handler: () => void): void {
  onSessionExpired = handler
}

// A separate axios instance for the refresh call. Using the main `api` would
// re-trigger the interceptors below and risk an infinite loop.
const refreshClient = axios.create({ baseURL })

// Single in-flight refresh promise, shared by all requests that 401 at once,
// so we hit /auth/refresh only once per expiry rather than N times.
let refreshPromise: Promise<string> | null = null

function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    const refreshToken = tokenStorage.getRefresh()
    if (!refreshToken) {
      return Promise.reject(new Error('no refresh token'))
    }

    refreshPromise = refreshClient
      .post<RefreshResponse>('/auth/refresh', null, {
        headers: { Authorization: `Bearer ${refreshToken}` },
      })
      .then((res) => {
        const access = res.data.access_token
        tokenStorage.setAccess(access)
        return access
      })
      .finally(() => {
        // Clear so the next expiry starts a fresh refresh.
        refreshPromise = null
      })
  }

  return refreshPromise
}

// Marker so we only retry a given request once after refreshing.
interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined

    const isAuthError = error.response?.status === 401
    const isRefreshable =
      original && !original._retry && !original.url?.includes('/auth/refresh')

    if (isAuthError && isRefreshable) {
      original._retry = true
      try {
        const access = await refreshAccessToken()
        original.headers.Authorization = `Bearer ${access}`
        return api(original)
      } catch {
        // Refresh failed: the session is truly gone.
        tokenStorage.clear()
        onSessionExpired?.()
      }
    }

    return Promise.reject(error)
  },
)

// Pulls a human-readable message out of an API error response.
export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string } | undefined
    if (data?.error) {
      return data.error
    }
    if (error.message) {
      return error.message
    }
  }
  return fallback
}
