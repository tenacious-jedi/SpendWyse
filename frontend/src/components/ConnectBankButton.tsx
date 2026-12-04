import { useCallback, useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  usePlaidLink,
  type PlaidLinkOnSuccess,
  type PlaidLinkOnSuccessMetadata,
} from 'react-plaid-link'
import { createLinkToken, exchangePublicToken, syncAll } from '@/features/plaid/api'
import { getApiErrorMessage } from '@/lib/apiClient'

// Button that runs the full Plaid Link flow: fetch a link token, open Plaid
// Link, then exchange the returned public_token for a stored bank connection
// and kick off a first sync. On completion it invalidates the `plaid` and
// `transactions` queries so the banks list, accounts, and transaction views
// refresh themselves.
export function ConnectBankButton() {
  const queryClient = useQueryClient()

  // Holds the link token once minted; drives opening the widget via the
  // effect below (we can't call open() until the token is in the hook).
  const [linkToken, setLinkToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refreshPlaidViews = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['plaid'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
  }, [queryClient])

  const exchange = useMutation({
    mutationFn: exchangePublicToken,
    onSuccess: async () => {
      // Pull transactions right away so the new bank isn't empty, then refresh.
      try {
        await syncAll()
      } finally {
        refreshPlaidViews()
      }
    },
    onError: (err) => setError(getApiErrorMessage(err, "Couldn't link that bank.")),
  })

  const onPlaidSuccess = useCallback<PlaidLinkOnSuccess>(
    (publicToken: string | null, metadata: PlaidLinkOnSuccessMetadata) => {
      setLinkToken(null)
      if (!publicToken) {
        return
      }
      exchange.mutate({
        public_token: publicToken,
        institution_id: metadata.institution?.institution_id,
        institution_name: metadata.institution?.name,
      })
    },
    [exchange],
  )

  const { open, ready } = usePlaidLink({
    token: linkToken,
    onSuccess: onPlaidSuccess,
    // User closed the widget without finishing; drop the one-time token.
    onExit: () => setLinkToken(null),
  })

  // Open Plaid Link as soon as the token is minted and the widget is ready.
  useEffect(() => {
    if (linkToken && ready) {
      open()
    }
  }, [linkToken, ready, open])

  const mintToken = useMutation({
    mutationFn: createLinkToken,
    onSuccess: (data) => setLinkToken(data.link_token),
    onError: (err) =>
      setError(getApiErrorMessage(err, "Couldn't start the bank-link flow.")),
  })

  const busy = mintToken.isPending || exchange.isPending || (linkToken !== null && !ready)

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => {
          setError(null)
          mintToken.mutate()
        }}
        disabled={busy}
        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Connecting…' : 'Connect a bank'}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  )
}
