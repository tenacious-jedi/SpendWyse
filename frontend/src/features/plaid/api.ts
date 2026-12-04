import { api } from '@/lib/apiClient'
import type {
  PlaidAccountsResponse,
  PlaidExchangeRequest,
  PlaidItem,
  PlaidItemsResponse,
  PlaidLinkTokenResponse,
  PlaidSyncResponse,
} from '@/types/api'

// Mint a short-lived Link token, which the Plaid Link widget needs to open.
export async function createLinkToken(): Promise<PlaidLinkTokenResponse> {
  const res = await api.post<PlaidLinkTokenResponse>('/plaid/link/token')
  return res.data
}

// Exchange the public_token from a successful Link flow for a stored item.
export async function exchangePublicToken(
  payload: PlaidExchangeRequest,
): Promise<{ plaid_item: PlaidItem }> {
  const res = await api.post<{ plaid_item: PlaidItem }>('/plaid/link/exchange', payload)
  return res.data
}

// List the user's linked banks.
export async function listItems(): Promise<PlaidItemsResponse> {
  const res = await api.get<PlaidItemsResponse>('/plaid/items')
  return res.data
}

// List accounts across all active linked banks.
export async function listAccounts(): Promise<PlaidAccountsResponse> {
  const res = await api.get<PlaidAccountsResponse>('/plaid/accounts')
  return res.data
}

// Pull the latest transactions from every linked bank.
export async function syncAll(): Promise<PlaidSyncResponse> {
  const res = await api.post<PlaidSyncResponse>('/plaid/sync')
  return res.data
}

// Pull the latest transactions from one linked bank.
export async function syncItem(itemId: number): Promise<{ synced: unknown }> {
  const res = await api.post<{ synced: unknown }>(`/plaid/items/${itemId}/sync`)
  return res.data
}

// Unlink a bank.
export async function deleteItem(itemId: number): Promise<{ message: string }> {
  const res = await api.delete<{ message: string }>(`/plaid/items/${itemId}`)
  return res.data
}
