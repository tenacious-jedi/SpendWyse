import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ConnectBankButton } from '@/components/ConnectBankButton'
import { deleteItem, listAccounts, listItems, syncAll } from '@/features/plaid/api'
import { getApiErrorMessage } from '@/lib/apiClient'
import type { PlaidAccount, PlaidItem } from '@/types/api'

// Renders "Last synced" from an ISO timestamp, or a dash if never synced.
function formatSynced(iso: string | null): string {
  if (!iso) {
    return 'Never synced'
  }
  return `Last synced ${new Date(iso).toLocaleString()}`
}

function BankRow({
  item,
  accounts,
  onRemove,
  removing,
}: {
  item: PlaidItem
  accounts: PlaidAccount[]
  onRemove: (id: number) => void
  removing: boolean
}) {
  const itemAccounts = accounts.filter((a) => a.plaid_item_id === item.id)

  return (
    <div className="px-5 py-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-sm font-medium">
            {item.institution_name ?? 'Linked bank'}
            {!item.is_active && (
              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-700">
                Needs attention
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">{formatSynced(item.last_synced_at)}</div>
        </div>
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          disabled={removing}
          className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50"
        >
          {removing ? 'Removing…' : 'Remove'}
        </button>
      </div>

      {itemAccounts.length > 0 && (
        <ul className="mt-3 space-y-1">
          {itemAccounts.map((acct) => (
            <li key={acct.account_id} className="flex items-center justify-between text-sm">
              <span className="text-slate-600">
                {acct.name}
                {acct.mask ? ` ••${acct.mask}` : ''}
              </span>
              <span className="text-xs text-slate-400">
                {acct.subtype ?? acct.type}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function BanksPage() {
  const queryClient = useQueryClient()

  const items = useQuery({
    queryKey: ['plaid', 'items'],
    queryFn: listItems,
  })

  const accounts = useQuery({
    queryKey: ['plaid', 'accounts'],
    queryFn: listAccounts,
    // Only worth fetching accounts once at least one bank is linked.
    enabled: (items.data?.items.length ?? 0) > 0,
  })

  const sync = useMutation({
    mutationFn: syncAll,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plaid'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    },
  })

  const remove = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['plaid'] })
    },
  })

  const linkedItems = items.data?.items ?? []
  const allAccounts = accounts.data?.accounts ?? []
  const accountErrors = accounts.data?.errors ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Banks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Connect your bank accounts to sync transactions automatically.
          </p>
        </div>
        <ConnectBankButton />
      </div>

      {linkedItems.length > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-500">
            {linkedItems.length} bank{linkedItems.length === 1 ? '' : 's'} linked
          </span>
          <button
            type="button"
            onClick={() => sync.mutate()}
            disabled={sync.isPending}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            {sync.isPending ? 'Syncing…' : 'Sync now'}
          </button>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {items.isLoading && (
            <div className="px-5 py-4 text-sm text-slate-500">Loading…</div>
          )}

          {items.isError && (
            <div className="px-5 py-4 text-sm text-red-600">
              {getApiErrorMessage(items.error, 'Is the API running on port 5001?')}
            </div>
          )}

          {!items.isLoading && !items.isError && linkedItems.length === 0 && (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No banks linked yet. Click “Connect a bank” to get started.
            </div>
          )}

          {linkedItems.map((item) => (
            <BankRow
              key={item.id}
              item={item}
              accounts={allAccounts}
              onRemove={(id) => remove.mutate(id)}
              removing={remove.isPending && remove.variables === item.id}
            />
          ))}
        </div>
      </section>

      {accountErrors.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-800">
          {accountErrors.length} bank{accountErrors.length === 1 ? '' : 's'} couldn't be
          reached. Try reconnecting from the list above.
        </div>
      )}
    </div>
  )
}
