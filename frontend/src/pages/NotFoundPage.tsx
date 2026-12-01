import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
      <div className="text-5xl font-semibold text-slate-300">404</div>
      <p className="text-slate-500">This page doesn't exist.</p>
      <Link to="/" className="text-sm font-medium text-emerald-600 hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
