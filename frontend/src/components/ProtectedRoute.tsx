import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'

// Guards authenticated routes. While the session is being restored we render
// nothing (a splash) to avoid flashing the login page for signed-in users.
export function ProtectedRoute() {
  const { isAuthenticated, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        Loading…
      </div>
    )
  }

  if (!isAuthenticated) {
    // Remember where the user was headed so we can send them back after login.
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
