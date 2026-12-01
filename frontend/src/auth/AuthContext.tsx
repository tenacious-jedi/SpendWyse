import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { setOnSessionExpired } from '@/lib/apiClient'
import { tokenStorage } from '@/lib/tokenStorage'
import * as authApi from '@/features/auth/api'
import type { LoginRequest, SignupRequest, User } from '@/types/api'

export interface AuthContextValue {
  user: User | null
  // True while we resolve the initial session from a stored token.
  isInitializing: boolean
  isAuthenticated: boolean
  login: (payload: LoginRequest) => Promise<void>
  signup: (payload: SignupRequest) => Promise<void>
  logout: () => Promise<void>
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  // Clears all auth state. Used on logout and on an unrecoverable 401.
  const clearSession = useCallback(() => {
    tokenStorage.clear()
    setUser(null)
  }, [])

  // Let the axios interceptor tear down the session when refresh fails.
  useEffect(() => {
    setOnSessionExpired(clearSession)
  }, [clearSession])

  // On first load, if we have a token, resolve the current user.
  useEffect(() => {
    let cancelled = false

    async function restore() {
      if (!tokenStorage.getAccess()) {
        setIsInitializing(false)
        return
      }
      try {
        const me = await authApi.fetchMe()
        if (!cancelled) {
          setUser(me)
        }
      } catch {
        // Token invalid/expired and unrefreshable; start logged out.
        if (!cancelled) {
          clearSession()
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false)
        }
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [clearSession])

  const login = useCallback(async (payload: LoginRequest) => {
    const res = await authApi.login(payload)
    tokenStorage.setTokens(res.access_token, res.refresh_token)
    setUser(res.user)
  }, [])

  const signup = useCallback(async (payload: SignupRequest) => {
    const res = await authApi.signup(payload)
    tokenStorage.setTokens(res.access_token, res.refresh_token)
    setUser(res.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // Ignore network/blocklist errors; we clear locally regardless.
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isInitializing,
      isAuthenticated: user !== null,
      login,
      signup,
      logout,
    }),
    [user, isInitializing, login, signup, logout],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
