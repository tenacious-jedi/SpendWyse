// Temporary stand-in for feature screens not yet built. Each nav destination
// resolves to this so the shell is navigable while features are added.
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-slate-500">
        This screen is coming soon. The backend API for it is ready to wire up.
      </p>
    </div>
  )
}
