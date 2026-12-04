import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/useAuth'

// Navigation items for the dashboard shell. Routes beyond the dashboard are
// placeholders for now, to be filled in as features land.
const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/banks', label: 'Banks', end: false },
  { to: '/transactions', label: 'Transactions', end: false },
  { to: '/tags', label: 'Tags', end: false },
  { to: '/reports', label: 'Reports', end: false },
  { to: '/alerts', label: 'Alerts', end: false },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <aside className="flex w-60 flex-col border-r border-slate-200 bg-white">
        <div className="px-6 py-5 text-xl font-semibold tracking-tight">
          Spend<span className="text-emerald-600">Wyse</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-4">
          <div className="mb-2 text-sm">
            <div className="font-medium">
              {user?.first_name} {user?.last_name}
            </div>
            <div className="truncate text-xs text-slate-500">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
