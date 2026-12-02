import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listTransactions } from '@/features/transactions/api'
import type { Transaction } from '@/types/api'

// How many rows to request per page. Kept small so the list stays scannable
// and pagination is exercised even with a modest number of transactions.
const PAGE_SIZE = 20

// Mirrors the formatter on the dashboard: debits show as a negative outflow,
// credits as a positive inflow.
function formatAmount(txn: Transaction): string {
  const sign = txn.transaction_type === 'debit' ? '-' : '+'
  return `${sign}${txn.currency} ${txn.amount}`
}

export function TransactionsPage() {
  const [page, setPage] = useState(1)

  const query = useQuery({
    queryKey: ['transactions', { page, page_size: PAGE_SIZE }],
    queryFn: () => listTransactions({ page, page_size: PAGE_SIZE }),
    // Keep the previous page visible while the next one loads, so the list
    // doesn't flash empty on every page change.
    placeholderData: keepPreviousData,
  })

  const pagination = query.data?.pagination
  const transactions = query.data?.transactions ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <p className="mt-1 text-sm text-slate-500">
          Every transaction synced to your SpendWyse account.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {query.isLoading && (
            <div className="px-5 py-4 text-sm text-slate-500">Loading…</div>
          )}

          {query.isError && (
            <div className="px-5 py-4 text-sm text-red-600">
              Couldn't load transactions. Is the API running on port 5001?
            </div>
          )}

          {!query.isLoading && !query.isError && transactions.length === 0 && (
            <div className="px-5 py-4 text-sm text-slate-500">
              No transactions yet. Link a bank account to get started.
            </div>
          )}

          {transactions.map((txn) => (
            <div key={txn.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <div className="text-sm font-medium">
                  {txn.merchant ?? txn.category ?? 'Transaction'}
                </div>
                <div className="text-xs text-slate-400">
                  {txn.transaction_date}
                  {txn.category ? ` · ${txn.category}` : ''}
                </div>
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

        {pagination && pagination.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.pages} · {pagination.total} total
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => p - 1)}
                disabled={!pagination.has_prev}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => p + 1)}
                disabled={!pagination.has_next}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
