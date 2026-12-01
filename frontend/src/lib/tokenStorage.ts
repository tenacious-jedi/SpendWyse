// Persistence for JWT access/refresh tokens.
//
// localStorage keeps the user signed in across reloads. The access token is
// short-lived (15 min on the backend); the refresh token (30 days) is used to
// mint new access tokens via POST /auth/refresh.

const ACCESS_KEY = 'spendwyse.access_token'
const REFRESH_KEY = 'spendwyse.refresh_token'

export const tokenStorage = {
  getAccess(): string | null {
    return localStorage.getItem(ACCESS_KEY)
  },

  getRefresh(): string | null {
    return localStorage.getItem(REFRESH_KEY)
  },

  setAccess(token: string): void {
    localStorage.setItem(ACCESS_KEY, token)
  },

  setTokens(access: string, refresh: string): void {
    localStorage.setItem(ACCESS_KEY, access)
    localStorage.setItem(REFRESH_KEY, refresh)
  },

  clear(): void {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
}
