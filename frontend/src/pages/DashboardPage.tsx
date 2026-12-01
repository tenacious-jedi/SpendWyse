import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { getUnreadCount } from '@/features/alerts/api'
import { listTransactions } from '@/features/transactions/api'
import type { Transaction } from '@/types/api'

// Maps the backend subscription_tier enum to a friendly label.
const TIER_LABELS: Record<string, string> = {
  free_trial: 'Free trial',
  free_readonly: 'Free (read-only)',
  individual_monthly: 'Individual (monthly)',
  individual_yearly: 'Individual (yearly)',
  team: 'Team',
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  )
}

function formatAmount(txn: Transaction): string {
  const sign = txn.transaction_type === 'debit' ? '-' : '+'
  return `${sign}${txn.currency} ${txn.amount}`
}

export function DashboardPage() {
  const { user } = useAuth()

  const recentTxns = useQuery({
    queryKey: ['transactions', { page: 1, page_size: 5 }],
    queryFn: () => listTransactions({ page: 1, page_size: 5 }),
  })

  const unread = useQuery({
    queryKey: ['alerts', 'unread-count'],
    queryFn: getUnreadCount,
  })

  const trialEnds = user?.trial_ends_at
    ? new Date(user.trial_ends_at).toLocaleDateString()
    : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Welcome back, {user?.first_name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here's a quick look at your SpendWyse account.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Plan"
          value={user ? (TIER_LABELS[user.subscription_tier] ?? user.subscription_tier) : '—'}
          hint={trialEnds ? `Trial ends ${trialEnds}` : undefined}
        />
        <StatCard
          label="Transactions loaded"
          value={recentTxns.isLoading ? '…' : String(recentTxns.data?.pagination.total ?? 0)}
        />
        <StatCard
          label="Unread alerts"
          value={unread.isLoading ? '…' : String(unread.data ?? 0)}
        />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold">
          Recent transactions
        </div>
        <div className="divide-y divide-slate-100">
          {recentTxns.isLoading && (
            <div className="px-5 py-4 text-sm text-slate-500">Loading…</div>
          )}

          {recentTxns.isError && (
            <div className="px-5 py-4 text-sm text-red-600">
              Couldn't load transactions. Is the API running on port 5001?
            </div>
          )}

          {recentTxns.data?.transactions.length === 0 && (
            <div className="px-5 py-4 text-sm text-slate-500">
              No transactions yet. Link a bank account to get started.
            </div>
          )}

          {recentTxns.data?.transactions.map((txn) => (
            <div key={txn.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <div className="text-sm font-medium">
                  {txn.merchant ?? txn.category ?? 'Transaction'}
                </div>
                <div className="text-xs text-slate-400">{txn.transaction_date}</div>
              </div>
              <div
                className={`text-sm font-medium ${
                  txn.transaction_type === 'debit' ? 'text-slate-900' : 'text-emerald-600'
                }`}
              >
                {formatAmount(txn)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
